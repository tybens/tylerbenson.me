/* Shared logic for every version of the training journal.
   Data lives in Firestore (via fb.js), collection "days", one document per date (id = YYYY-MM-DD).
   Document shape:
     { date, end?, tags: [..], title, items?: [{name, detail}], notes?: [..], win?, pullup?: {added, reps} } */
(function () {
  'use strict';

  var BODYWEIGHT = 175;
  var TAG_LABEL = {
    boulder: 'Boulder', board: 'Board', rope: 'Ropes', crack: 'Crack', outdoor: 'Outdoor', climb: 'Climb',
    strength: 'Strength', core: 'Core', fingers: 'Fingers', cardio: 'Cardio', rest: 'Rest', sick: 'Sick', other: 'Other'
  };
  function hasTag(t) { return typeof t === 'string' && Object.prototype.hasOwnProperty.call(TAG_LABEL, t); }
  var CLIMB_TAGS = ['boulder', 'board', 'rope', 'crack', 'outdoor', 'climb'];
  // Five groups drive colour. Order matters: first match wins for the day's main colour.
  var GROUPS = [
    { key: 'climb', label: 'Climbing', tags: CLIMB_TAGS },
    { key: 'strength', label: 'Strength', tags: ['strength', 'core'] },
    { key: 'fingers', label: 'Fingers', tags: ['fingers'] },
    { key: 'cardio', label: 'Cardio', tags: ['cardio', 'other'] },
    { key: 'rest', label: 'Rest', tags: ['rest', 'sick'] }
  ];

  // ---------- dates (all local, no time zones involved) ----------
  function parse(iso) { var p = String(iso).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function iso(d) {
    var m = d.getMonth() + 1, day = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
  }
  function today() { return iso(new Date()); }
  function addDays(isoStr, n) { var d = parse(isoStr); d.setDate(d.getDate() + n); return iso(d); }
  function diffDays(a, b) { return Math.round((parse(a) - parse(b)) / 86400000); }
  function weekStart(isoStr) { var d = parse(isoStr); var wd = (d.getDay() + 6) % 7; d.setDate(d.getDate() - wd); return iso(d); }
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  function fmt(isoStr, opts) {
    var d = parse(isoStr); opts = opts || {};
    var s = MON[d.getMonth()] + ' ' + d.getDate();
    if (opts.dow) s = DOW[d.getDay()] + ', ' + s;
    if (opts.year || d.getFullYear() !== new Date().getFullYear()) s += ', ' + d.getFullYear();
    return s;
  }
  function fmtRange(day) {
    if (!day.end || day.end === day.date) return fmt(day.date);
    var a = parse(day.date), b = parse(day.end);
    if (a.getMonth() === b.getMonth()) return MON[a.getMonth()] + ' ' + a.getDate() + '–' + b.getDate();
    return fmt(day.date) + ' – ' + fmt(day.end);
  }

  // ---------- normalising untrusted rows ----------
  var ISO_RE = /^\d{4}-\d{2}-\d{2}$/;
  // Round-trip check: rejects 2026-13-45, 2026-02-30 and the like, which Date would silently roll over.
  function validIso(v) { return typeof v === 'string' && ISO_RE.test(v) && iso(parse(v)) === v && v >= '2000-01-01'; }
  function str(v, max) { return typeof v === 'string' ? v.slice(0, max || 500) : ''; }
  function clean(raw, id) {
    if (!raw || typeof raw !== 'object') return null;
    var date = validIso(raw.date) ? raw.date : (validIso(id) ? id : null);
    if (!date) return null;
    var rawTags = typeof raw.tags === 'string' ? [raw.tags] : raw.tags;
    var tags = Array.isArray(rawTags) ? rawTags.filter(hasTag).filter(function (t, i, a) { return a.indexOf(t) === i; }) : [];
    if (!tags.length) tags = ['other'];
    var end = validIso(raw.end) && raw.end > date && diffDays(raw.end, date) <= 31 ? raw.end : null;
    var items = Array.isArray(raw.items) ? raw.items.map(function (it) {
      if (typeof it === 'string') return { name: str(it, 200), detail: '' };
      if (!it || typeof it !== 'object') return null;
      return { name: str(it.name, 200), detail: str(it.detail, 500) };
    }).filter(function (it) { return it && (it.name || it.detail); }).slice(0, 60) : [];
    var rawNotes = typeof raw.notes === 'string' ? [raw.notes] : raw.notes;
    var notes = Array.isArray(rawNotes) ? rawNotes.map(function (n) { return str(n, 500); }).filter(Boolean).slice(0, 20) : [];
    var pull = null;
    if (raw.pullup && typeof raw.pullup === 'object') {
      var w = Number(raw.pullup.added), r = Number(raw.pullup.reps);
      if (isFinite(w) && w >= 0 && w <= 200 && isFinite(r) && r >= 1 && r <= 20) pull = { added: w, reps: Math.round(r) };
    }
    return {
      id: id, date: date, end: end, tags: tags,
      title: str(raw.title, 120) || TAG_LABEL[tags[0]],
      items: items, notes: notes, win: str(raw.win, 200), pullup: pull
    };
  }

  function groupOf(tags) {
    for (var i = 0; i < GROUPS.length; i++) {
      for (var j = 0; j < tags.length; j++) if (GROUPS[i].tags.indexOf(tags[j]) >= 0) return GROUPS[i].key;
    }
    return 'cardio';
  }
  function groupsOf(tags) {
    return GROUPS.filter(function (g) { return tags.some(function (t) { return g.tags.indexOf(t) >= 0; }); }).map(function (g) { return g.key; });
  }
  function isClimb(day) { return day.tags.some(function (t) { return CLIMB_TAGS.indexOf(t) >= 0; }); }

  // Expand multi-day entries into one record per calendar date.
  function byDate(days) {
    var map = {};
    days.forEach(function (d) {
      var cur = d.date, last = d.end || d.date, guard = 0;
      while (cur <= last && guard++ < 32) {
        (map[cur] = map[cur] || []).push(d);
        cur = addDays(cur, 1);
      }
    });
    return map;
  }

  // Runs of 3+ consecutive climbing days (the "never more than two in a row" rule).
  function climbStreaks(map) {
    var dates = Object.keys(map).filter(function (k) { return map[k].some(isClimb); }).sort();
    var runs = [], run = [];
    dates.forEach(function (dt) {
      if (run.length && diffDays(dt, run[run.length - 1]) === 1) run.push(dt);
      else { if (run.length >= 3) runs.push(run); run = [dt]; }
    });
    if (run.length >= 3) runs.push(run);
    return runs;
  }

  function e1rm(p) {
    if (!p) return null;
    if (p.reps <= 1) return p.added;
    return Math.round((BODYWEIGHT + p.added) * (1 + p.reps / 30) - BODYWEIGHT);
  }

  function summary(days, map, ref) {
    ref = ref || today();
    var last7 = [];
    for (var i = 0; i < 7; i++) last7.push(addDays(ref, -i));
    var climb = 0, rest = 0, strength = 0, logged = 0;
    last7.forEach(function (dt) {
      var ds = map[dt] || [];
      if (ds.length) logged++;
      if (ds.some(isClimb)) climb++;
      if (ds.some(function (d) { return d.tags.indexOf('rest') >= 0 || d.tags.indexOf('sick') >= 0; })) rest++;
      if (ds.some(function (d) { return d.tags.indexOf('strength') >= 0; })) strength++;
    });
    var lastStrength = null;
    for (var k = 0; k < days.length; k++) {
      if (days[k].date <= ref && days[k].tags.indexOf('strength') >= 0) { lastStrength = days[k].date; break; }
    }
    // current climbing run ending today or yesterday
    var run = 0, cur = map[ref] && map[ref].some(isClimb) ? ref : addDays(ref, -1);
    while (map[cur] && map[cur].some(isClimb) && run < 60) { run++; cur = addDays(cur, -1); }
    return { climb: climb, rest: rest, strength: strength, logged: logged, lastStrength: lastStrength,
      sinceStrength: lastStrength ? diffDays(ref, lastStrength) : null, climbRun: run };
  }

  // ---------- tiny DOM helper: never uses innerHTML for data ----------
  function h(tag, attrs) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v == null || v === false) return;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    });
    for (var i = 2; i < arguments.length; i++) {
      var c = arguments[i];
      if (c == null || c === false) continue;
      if (Array.isArray(c)) c.forEach(function (x) { if (x != null && x !== false) el.appendChild(typeof x === 'string' ? document.createTextNode(x) : x); });
      else el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    }
    return el;
  }

  // ---------- log text parsing ----------
  // Accepts both "Leg press: 200×10, 210×9" and the two-line notes style:
  //   leg press
  //   200 x 10, 210 x 9
  // A line with no digits starts an exercise; following lines that look like sets belong to it.
  function looksLikeSets(line) { return /^[+(\d]|^bw\b/i.test(line) || /\d\s*(s\b|×|x\s*\d|,)/i.test(line); }
  function normDetail(name, d) {
    d = d.replace(/(\d(?:\.\d+)?s?)\s*[x×]\s*(\d)/gi, '$1×$2').replace(/\bx\s*(\d)/gi, '×$1');
    // "Weighted pull ups: 55 x 3" means 55 lb added.
    if (/weight(ed)?\s*pull/i.test(name) && !/\+/.test(d)) {
      d = d.replace(/(^|[,;]\s*)(\d+(?:\.\d+)?)×/g, function (_, pre, w) { return pre + (+w === 0 ? 'BW' : '+' + w) + '×'; });
    }
    return d;
  }
  function cap(x) { return x.charAt(0).toUpperCase() + x.slice(1); }
  function parseLines(text) {
    var items = [], notes = [], header = null, used = false;
    function flush() { if (header && !used) notes.push(header); header = null; used = false; }
    String(text || '').split(/\r?\n/).forEach(function (line) {
      line = line.trim();
      if (!line) { flush(); return; }
      var i = line.indexOf(':');
      var name = i > 0 ? line.slice(0, i).trim() : '';
      if (i > 0 && i < 80 && line.slice(i, i + 3) !== '://' && /[A-Za-z]/.test(name)) {
        flush(); items.push({ name: cap(name), detail: normDetail(name, line.slice(i + 1).trim()) }); return;
      }
      if (!/\d/.test(line) && /[A-Za-z]/.test(line) && line.length <= 60) { flush(); header = line; return; }
      if (header && looksLikeSets(line)) { items.push({ name: cap(header), detail: normDetail(header, line) }); used = true; return; }
      flush(); notes.push(line);
    });
    flush();
    return { items: items, notes: notes, pullup: pullupFrom(items) };
  }
  // Finds the strongest weighted pull-up set (e.g. "+55×3") among parsed lines.
  function pullupFrom(items) {
    var best = null;
    items.forEach(function (it) {
      if (!/pull-?\s?ups?/i.test(it.name) || /explosive|band/i.test(it.name)) return;
      var re = /\+\s*(\d+(?:\.\d+)?)\s*(?:lb)?\s*×\s*(\d+)/g, m;
      while ((m = re.exec(it.detail))) {
        var p = { added: +m[1], reps: +m[2] };
        if (p.added > 0 && p.added <= 200 && p.reps >= 1 && p.reps <= 20 && (!best || e1rm(p) > e1rm(best))) best = p;
      }
    });
    return best;
  }
  function toText(items, notes) {
    return (items || []).map(function (it) { return it.name + (it.detail ? ': ' + it.detail : ':'); }).concat(notes || []).join('\n');
  }

  // The log form: an iOS-style sheet (Cancel · title · Save bar, scrolling body) that springs up, and can be dragged down to dismiss.
  var ADD_CSS = '' +
    '.qa-backdrop{position:fixed;inset:0;z-index:50;display:flex;align-items:flex-end;justify-content:center;background:var(--scrim);animation:qaFade .32s ease both}' +
    '.qa-backdrop.closing{animation:qaFadeOut .3s ease both;pointer-events:none}' +
    '@keyframes qaFade{from{background-color:transparent}}@keyframes qaFadeOut{to{background-color:transparent}}' +
    '@keyframes qaUp{from{transform:translate3d(0,100%,0)}}@keyframes qaDown{to{transform:translate3d(0,100%,0)}}' +
    '@keyframes qaPop{from{opacity:0;transform:scale(.94)}}@keyframes qaPopOut{to{opacity:0;transform:scale(.96)}}' +
    '.qa{position:relative;display:flex;flex-direction:column;width:100%;max-width:560px;height:calc(100% - env(safe-area-inset-top,0px) - 10px);box-sizing:border-box;overflow:hidden;outline:none;' +
    'color:var(--fg);background:var(--sheet-bg,var(--card));-webkit-backdrop-filter:blur(30px) saturate(190%);backdrop-filter:blur(30px) saturate(190%);' +
    'border-radius:38px 38px 0 0;box-shadow:inset 0 1px 0 var(--glass-hi,transparent),0 -8px 40px rgba(0,0,0,.2);animation:qaUp .52s cubic-bezier(.32,.72,0,1) both}' +
    '.qa-backdrop.closing .qa{animation:qaDown .32s cubic-bezier(.4,0,.9,.6) both}' +
    '@media(min-width:701px){.qa-backdrop{align-items:center}.qa{height:auto;max-height:88vh;border-radius:28px;animation-name:qaPop;animation-duration:.32s}.qa-backdrop.closing .qa{animation-name:qaPopOut;animation-duration:.2s}}' +
    '.qa-bar{flex:none;position:relative;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:8px;padding:20px max(14px,env(safe-area-inset-right,0px)) 10px max(14px,env(safe-area-inset-left,0px));touch-action:none;cursor:grab}' +
    '.qa-bar::before{content:"";position:absolute;top:7px;left:50%;width:38px;height:5px;margin-left:-19px;border-radius:3px;background:color-mix(in srgb,var(--muted) 45%,transparent)}' +
    '@media(min-width:701px){.qa-bar{cursor:auto}.qa-bar::before{display:none}}' +
    '.qa h2{margin:0;font-size:1.05rem;font-weight:700;letter-spacing:-.01em;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.qa-bar .qa-ghost{justify-self:start}.qa-bar .qa-primary{justify-self:end}' +
    '.qa-body{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;display:grid;gap:18px;align-content:start;' +
    'padding:8px max(18px,env(safe-area-inset-right,0px)) calc(28px + env(safe-area-inset-bottom,0px)) max(18px,env(safe-area-inset-left,0px))}' +
    '.qa label{display:grid;gap:7px;font-size:.82rem;color:var(--muted);font-weight:600}.qa .qa-lbl{font-size:.82rem;color:var(--muted);font-weight:600}' +
    '.qa input,.qa textarea{font:inherit;font-size:16px;color:var(--fg);background:var(--field,var(--card));border:0;border-radius:14px;padding:12px 14px;width:100%;box-sizing:border-box;-webkit-appearance:none;appearance:none;min-height:46px}' +
    '.qa input::-webkit-date-and-time-value{text-align:left}' +
    '.qa input:focus,.qa textarea:focus{outline:none;box-shadow:0 0 0 2px color-mix(in srgb,var(--accent) 60%,transparent)}' +
    '.qa textarea{min-height:150px;resize:none;overflow:hidden;font-family:var(--mono,ui-monospace,monospace);font-size:16px;line-height:1.5}' +
    '.qa .qa-tags{display:flex;flex-wrap:wrap;gap:8px}' +
    '.qa .qa-tag{font:inherit;font-size:.9rem;font-weight:600;border:0;background:var(--field,var(--card));color:var(--fg);border-radius:999px;height:36px;padding:0 15px;cursor:pointer;transition:background-color .2s,color .2s,transform .15s}' +
    '.qa .qa-tag[aria-pressed="true"]{background:var(--accent);color:#fff}' +
    '.qa .qa-msg{font-size:.85rem;color:var(--muted);margin:0}.qa .qa-msg:empty{display:none}.qa .qa-msg.err{color:var(--bad)}' +
    '.qa button.qa-primary,.qa button.qa-ghost{font:inherit;font-size:.95rem;font-weight:600;border:0;border-radius:999px;padding:8px 16px;cursor:pointer;transition:transform .15s,opacity .2s}' +
    '.qa button.qa-primary{background:var(--accent);color:#fff;font-weight:700;padding:8px 20px}' +
    '.qa button.qa-ghost{background:color-mix(in srgb,var(--muted) 18%,transparent);color:var(--fg)}' +
    '.qa button:active:not(:disabled){transform:scale(.94)}' +
    '.qa button:disabled{opacity:.45;cursor:default}.qa :focus-visible{outline:2px solid var(--accent);outline-offset:2px}' +
    '.qa .qa-hint{font-weight:400;font-size:.78rem}' +
    '.qa .qa-hints{display:grid;gap:4px;margin-top:-8px}.qa .qa-hints:empty{display:none}.qa .qa-hints p{margin:0;font-size:.82rem;color:var(--muted);overflow-wrap:anywhere}' +
    '.qa .qa-hints p::before{content:"↳ "}.qa .qa-hint-v{font-variant-numeric:tabular-nums;color:var(--fg)}' +
    '.qa .qa-repeat{display:grid;gap:7px}.qa .qa-repeat>span{font-size:.82rem;color:var(--muted);font-weight:600}' +
    '.qa .qa-reps{display:flex;gap:8px;overflow-x:auto;margin:0 -18px;padding:0 18px 2px;scrollbar-width:none}.qa .qa-reps::-webkit-scrollbar{display:none}' +
    '.qa .qa-rep{flex:none;font:inherit;font-size:.88rem;font-weight:600;border:0;background:var(--field,var(--card));color:var(--fg);border-radius:16px;padding:9px 14px;cursor:pointer;text-align:left;transition:transform .15s}' +
    '.qa .qa-rep small{display:block;font-weight:400;color:var(--muted);font-size:.78rem;margin-top:1px}' +
    '.qa .qa-foot{display:flex;justify-content:center;padding-top:4px}' +
    '.qa button.qa-del{font:inherit;font-weight:600;background:transparent;border:0;color:var(--bad);padding:10px 16px;border-radius:999px;cursor:pointer;transition:background-color .2s,color .2s}' +
    '.qa button.qa-del.armed{background:var(--bad);color:#fff}' +
    '.qa .qa-sub{display:block;font-size:.72rem;font-weight:500;color:var(--muted);text-align:center;margin-top:1px;min-height:1em}' +
    '.qa .qa-draft{display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:.84rem;color:var(--fg);background:color-mix(in srgb,var(--accent) 14%,transparent);border-radius:14px;padding:10px 12px 10px 14px}' +
    '.qa .qa-draft button{font:inherit;font-size:.84rem;font-weight:600;border:0;background:transparent;color:var(--accent);padding:4px 6px;cursor:pointer;flex:none}' +
    '.qa .qa-sugs{display:flex;gap:8px;overflow-x:auto;margin:-10px -18px 0;padding:0 18px 2px;scrollbar-width:none}.qa .qa-sugs::-webkit-scrollbar{display:none}.qa .qa-sugs:empty{display:none}' +
    '.qa .qa-sug{flex:none;font:inherit;font-size:.86rem;font-weight:600;border:0;background:var(--field,var(--card));color:var(--fg);border-radius:999px;height:34px;padding:0 13px;cursor:pointer}' +
    '.qa .qa-sug::before{content:"+ ";color:var(--accent)}' +
    '.qa .qa-read{display:grid;gap:6px;margin-top:-6px}.qa .qa-read:empty{display:none}' +
    '.qa .qa-read h3{margin:0;font-size:.82rem;color:var(--muted);font-weight:600}' +
    '.qa .qa-row{display:grid;grid-template-columns:18px 1fr;gap:2px 6px;font-size:.84rem;line-height:1.35}' +
    '.qa .qa-row i{font-style:normal;font-weight:700;text-align:center}.qa .qa-row.ok i{color:var(--accent)}.qa .qa-row.partial i{color:var(--bad)}.qa .qa-row.skip i,.qa .qa-row.note i{color:var(--muted)}' +
    '.qa .qa-row b{font-weight:600}.qa .qa-row span{color:var(--muted);overflow-wrap:anywhere}.qa .qa-row.partial span{color:var(--bad)}' +
    '.qa .qa-row .qa-v{font-family:var(--mono,ui-monospace,monospace);font-size:.8rem;color:var(--fg)}.qa .qa-row small{grid-column:2;color:var(--muted);font-size:.76rem}' +
    '@media(prefers-reduced-motion:reduce){.qa,.qa-backdrop{animation:none!important}}';

  // Drag a sheet down by its handle area; far or fast enough closes it, otherwise it springs back.
  function dragToDismiss(sheet, handle, onClose) {
    var y0 = 0, t0 = 0, dy = 0, id = null;
    handle.addEventListener('pointerdown', function (e) {
      if (e.button || e.target.closest('button')) return;
      id = e.pointerId; y0 = e.clientY; t0 = e.timeStamp; dy = 0;
      try { handle.setPointerCapture(id); } catch (x) {}
    });
    handle.addEventListener('pointermove', function (e) {
      if (e.pointerId !== id) return;
      dy = e.clientY - y0; var d = dy > 0 ? dy : -Math.sqrt(-dy) * 2;
      sheet.style.animation = 'none'; sheet.style.transform = 'translate3d(0,' + d + 'px,0)';
    });
    function end(e) {
      if (e.pointerId !== id) return; id = null;
      var v = dy / Math.max(1, e.timeStamp - t0);
      if (dy > 120 || (dy > 30 && v > 0.6)) { sheet.style.animation = ''; onClose(); return; }
      var from = sheet.style.transform; sheet.style.transform = ''; sheet.style.animation = 'none';
      if (from && sheet.animate) sheet.animate([{ transform: from }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.32,.72,0,1)' });
    }
    handle.addEventListener('pointerup', end); handle.addEventListener('pointercancel', end);
  }

  // ---------- drafts: what's typed in the log form is kept on this device until it's saved ----------
  // iOS can kill a home-screen app as soon as you switch away; the draft (and whether the form was open)
  // survives that, and the form comes back on the next launch.
  var DRAFT = 'cal-draft:', DRAFT_DAYS = 7;
  function draftKey(edit) { return DRAFT + (edit ? 'edit:' + edit.id : 'new'); }
  function readDraft(key) {
    try {
      var d = JSON.parse(localStorage.getItem(key) || 'null');
      if (!d || typeof d !== 'object' || Date.now() - (+d.at || 0) > DRAFT_DAYS * 864e5) { localStorage.removeItem(key); return null; }
      return d;
    } catch (e) { return null; }
  }
  function writeDraft(key, d) { try { localStorage.setItem(key, JSON.stringify(d)); } catch (e) {} }
  function dropDraft(key) { try { localStorage.removeItem(key); } catch (e) {} }
  function draftKeys() {
    var out = [];
    try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && k.indexOf(DRAFT) === 0) out.push(k); } } catch (e) {}
    return out;
  }
  function hasDraft() { return draftKeys().some(function (k) { return !!readDraft(k); }); }
  // Reopen a form that was open when the app went away. findRaw(id) gives an existing day's stored document.
  function resumeDraft(api, findRaw) {
    if (!api.db || document.querySelector('.qa-backdrop')) return false;
    var best = null;
    draftKeys().forEach(function (k) { var d = readDraft(k); if (d && d.open && (!best || d.at > best.d.at)) best = { k: k, d: d }; });
    if (!best) return false;
    if (best.k === DRAFT + 'new') { openAdd(api, {}); return true; }
    var id = best.k.slice((DRAFT + 'edit:').length), raw = findRaw(id);
    if (raw) { openAdd(api, { edit: { id: id, raw: raw } }); return true; }
    // The day is gone (deleted elsewhere): keep the words as a new entry rather than lose them.
    if (!readDraft(DRAFT + 'new')) { writeDraft(DRAFT + 'new', best.d); dropDraft(best.k); openAdd(api, {}); return true; }
    return false;
  }

  function openAdd(api, preset) {
    if (!api.db || document.querySelector('.qa-backdrop')) return;
    if (!document.getElementById('qa-css')) document.head.appendChild(h('style', { id: 'qa-css', text: ADD_CSS }));
    var picked = {};
    preset = preset || {};
    // Edit mode: preset.edit = { id, raw } for an existing day; saving replaces it instead of appending.
    var edit = preset.edit && preset.edit.raw ? preset.edit : null;
    var editRaw = edit ? edit.raw : null;
    if (edit) {
      var er = editRaw;
      preset.date = edit.id;
      preset.tags = Array.isArray(er.tags) ? er.tags : (typeof er.tags === 'string' ? [er.tags] : []);
      preset.title = typeof er.title === 'string' ? er.title : '';
      preset.win = typeof er.win === 'string' ? er.win : '';
      preset.body = toText((Array.isArray(er.items) ? er.items : []).filter(function (it) { return it && typeof it === 'object'; })
        .map(function (it) { return { name: String(it.name || ''), detail: String(it.detail || '') }; }),
        (Array.isArray(er.notes) ? er.notes : (typeof er.notes === 'string' ? [er.notes] : [])).map(String));
    }
    var origBody = preset.body || '';
    var dateIn = h('input', { type: 'date', id: 'qa-date', value: preset.date || today(), max: addDays(today(), 7) });
    var titleIn = h('input', { type: 'text', id: 'qa-title', placeholder: 'e.g. Bouldering at Dogpatch', maxlength: '120' });
    var body = h('textarea', { id: 'qa-body', autocapitalize: 'sentences', placeholder: 'Write it as you go, one exercise per line:\nWarmup: 5 min bike, band pull-aparts\nFront lever: 10s @ one leg out x4, 8s full\nPull-ups: +65x3, +70x3\nHollow body: 25s, 25s, 25s\n11a, 11c send, 12a one fall' });
    if (preset && preset.body) body.value = preset.body;
    // "How this reads": each line as the app understood it, with what was logged last time for that exercise.
    var hints = h('div', { class: 'qa-read', 'aria-live': 'polite' });
    function pickedTags() { return Object.keys(picked).filter(function (k) { return picked[k]; }); }
    function renderHints() {
      hints.textContent = '';
      var L = window.Lifts; if (!L || !L.describe || !body.value.trim()) return;
      var tags = pickedTags(), rows = [], seen = {};
      body.value.split(/\r?\n/).forEach(function (line) {
        var one = parseLines(line);
        if (one.items.length) one.items.forEach(function (it) { rows.push(L.describe(it, tags)); });
        else one.notes.forEach(function (n) { rows.push(L.describeNote(n, tags)); });
      });
      // A lone name followed by its sets on the next line ("leg press" / "200 x 10") reads as one item.
      var whole = parseLines(body.value), joined = whole.items.length + whole.notes.length;
      if (joined < rows.length) rows = whole.items.map(function (it) { return L.describe(it, tags); }).concat(whole.notes.map(function (n) { return L.describeNote(n, tags); }));
      if (!rows.length) return;
      hints.appendChild(h('h3', { text: 'How this reads' }));
      var ICON = { ok: '\u2713', partial: '!', skip: '\u2013', note: '\u2013' };
      rows.slice(0, 14).forEach(function (r) {
        var last = null;
        if (r.key && !seen[r.key] && typeof api.lastFor === 'function') { seen[r.key] = 1; last = api.lastFor(r.label.replace(/ \((timed hold|reps)\)$/, ''), dateIn.value); }
        hints.appendChild(h('div', { class: 'qa-row ' + r.status }, h('i', { 'aria-hidden': 'true', text: ICON[r.status] }),
          h('span', null, h('b', { text: r.label }), ' ', h('span', { class: r.status === 'ok' ? 'qa-v' : '', text: r.text })),
          last ? h('small', { text: 'Last time, ' + fmt(last.date) + ': ' + last.text }) : null));
      });
      if (rows.length > 14) hints.appendChild(h('small', { class: 'qa-msg', text: '+' + (rows.length - 14) + ' more lines' }));
    }
    // Names you've used before, for the line being typed: tap one so the same exercise lines up with its history.
    var sugs = h('div', { class: 'qa-sugs', role: 'group', 'aria-label': 'Exercises you have logged' });
    function currentLine() {
      var v = body.value, at = body.selectionStart == null ? v.length : body.selectionStart;
      var a = v.lastIndexOf('\n', at - 1) + 1, b = v.indexOf('\n', at); if (b < 0) b = v.length;
      return { a: a, b: b, text: v.slice(a, b) };
    }
    function renderSugs() {
      sugs.textContent = '';
      if (typeof api.suggestNames !== 'function' || document.activeElement !== body) return;
      var cur = currentLine(), q = cur.text.trim();
      if (q.length < 2 || /[:\d]/.test(q) || !/[a-z]/i.test(q)) return;
      api.suggestNames(q).filter(function (n) { return n.toLowerCase() !== q.toLowerCase(); }).slice(0, 5).forEach(function (n) {
        sugs.appendChild(h('button', { type: 'button', class: 'qa-sug', text: n, onpointerdown: function (e) { e.preventDefault(); }, onclick: function () {
          var c = currentLine(), ins = n + ': ';
          body.value = body.value.slice(0, c.a) + ins + body.value.slice(c.b);
          var at = c.a + ins.length; body.focus(); body.setSelectionRange(at, at);
          sugs.textContent = ''; renderHints(); saveDraftSoon();
        } }));
      });
    }
    // The box grows with what's written, so a whole session stays readable while you add to it.
    function grow() { body.style.height = 'auto'; body.style.height = Math.max(150, body.scrollHeight + 2) + 'px'; }
    var hintTimer;
    body.addEventListener('input', function () { grow(); clearTimeout(hintTimer); hintTimer = setTimeout(renderHints, 200); renderSugs(); });
    body.addEventListener('keyup', function (e) { if (/^Arrow|Home|End/.test(e.key)) renderSugs(); });
    body.addEventListener('click', renderSugs);
    body.addEventListener('blur', function () { setTimeout(function () { if (document.activeElement !== body) sugs.textContent = ''; }, 150); });
    var winIn = h('input', { type: 'text', id: 'qa-win', placeholder: 'Optional: a send or PR', maxlength: '200' });
    if (preset.win) winIn.value = preset.win;
    var msg = h('p', { class: 'qa-msg', role: 'status' });
    var save = h('button', { class: 'qa-primary', type: 'submit', text: 'Save' });
    var tagWrap = h('div', { class: 'qa-tags', role: 'group', 'aria-label': 'Type' });
    ['boulder', 'board', 'rope', 'crack', 'outdoor', 'strength', 'core', 'fingers', 'cardio', 'rest', 'sick', 'other'].forEach(function (t) {
      var b = h('button', { type: 'button', class: 'qa-tag', 'aria-pressed': 'false', text: TAG_LABEL[t], onclick: function () {
        picked[t] = !picked[t]; b.setAttribute('aria-pressed', picked[t] ? 'true' : 'false');
        renderHints(); saveDraftSoon();
      } });
      tagWrap.appendChild(b);
    });
    var closing = false;
    function close() {
      if (closing) return; closing = true;
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', flushDraft); window.removeEventListener('pagehide', flushDraft);
      clearTimeout(draftTimer);
      // Closing keeps what's typed (it comes back next time you open the form); saving or Discard clears it.
      if (!saved && changed()) { var d = snapshot(); d.open = false; writeDraft(dKey, d); } else dropDraft(dKey);
      if (typeof api.onDraft === 'function') api.onDraft();
      if (preset.returnFocus && document.contains(preset.returnFocus)) preset.returnFocus.focus({ preventScroll: true });
      var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduce) { back.remove(); return; }
      back.classList.add('closing');
      var gone = function () { back.remove(); };
      form.addEventListener('animationend', gone); setTimeout(gone, 450);
    }
    // Delete (edit mode only): two taps, confirmed inside the form.
    var delBtn = null, delTimer;
    if (edit) {
      delBtn = h('button', { type: 'button', class: 'qa-del', text: 'Delete this day', onclick: function () {
        if (!delBtn.classList.contains('armed')) {
          delBtn.classList.add('armed'); delBtn.textContent = 'Tap again to delete ' + fmt(edit.id);
          delTimer = setTimeout(function () { delBtn.classList.remove('armed'); delBtn.textContent = 'Delete this day'; }, 4000);
          return;
        }
        clearTimeout(delTimer); delBtn.disabled = true; save.disabled = true; msg.className = 'qa-msg'; msg.textContent = 'Deleting…';
        api.db.collection('days').doc(edit.id).delete().then(function () { saved = true; msg.textContent = 'Deleted.'; setTimeout(close, 300); }, function () {
          delBtn.disabled = false; save.disabled = false; msg.className = 'qa-msg err'; msg.textContent = 'Couldn\u2019t delete. Check your connection and try again.';
        });
      } });
    }
    // Repeat a past session (new entries only): fills in last time's lines to edit.
    var repeatRow = null;
    var recents = !edit && typeof api.recentSessions === 'function' ? api.recentSessions() : [];
    if (recents.length) {
      repeatRow = h('div', { class: 'qa-repeat' }, h('span', { text: 'Repeat a past session' }),
        h('div', { class: 'qa-reps' }, recents.map(function (r) {
          return h('button', { type: 'button', class: 'qa-rep', onclick: function () {
            body.value = (body.value.trim() ? body.value.replace(/\s*$/, '\n') : '') + r.text;
            r.tags.forEach(function (t) { setTag(t, true); });
            if (!titleIn.value.trim()) titleIn.value = r.title;
            renderHints(); saveDraftSoon(); body.focus(); body.setSelectionRange(body.value.length, body.value.length);
          } }, r.title, h('small', { text: fmt(r.date) + ' · ' + r.count + (r.count === 1 ? ' exercise' : ' exercises') }));
        })));
    }
    function setTag(t, on) {
      if (!hasTag(t)) return; picked[t] = on;
      tagWrap.querySelectorAll('.qa-tag').forEach(function (b) { if (b.textContent === TAG_LABEL[t]) b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    }
    function onKey(e) {
      if (e.key === 'Escape') { close(); return; }
      if (e.key !== 'Tab') return;
      var f = form.querySelectorAll('button:not([disabled]), input, textarea');
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      else if (!form.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    }
    // ---- draft state
    var dKey = draftKey(edit), saved = false, draftTimer = null, sub = h('span', { class: 'qa-sub', 'aria-live': 'polite' }), banner = null;
    function snapshot() { return { v: 1, at: Date.now(), open: true, date: dateIn.value, tags: pickedTags(), title: titleIn.value, body: body.value, win: winIn.value }; }
    var initial = null;
    function sig(d) { return [d.date, d.tags.slice().sort().join(','), d.title, d.body, d.win].join('\u0001'); }
    function changed() { return initial != null && sig(snapshot()) !== initial; }
    function saveDraft() {
      clearTimeout(draftTimer); if (saved || closing) return;
      if (!changed() && !readDraft(dKey)) return;
      writeDraft(dKey, snapshot()); sub.textContent = 'Draft kept on this device';
    }
    function saveDraftSoon() { clearTimeout(draftTimer); draftTimer = setTimeout(saveDraft, 300); }
    function flushDraft() { if (document.visibilityState !== 'visible' || (arguments[0] && arguments[0].type === 'pagehide')) saveDraft(); }
    var form = h('form', { class: 'qa', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'qa-h', onsubmit: function (e) {
      e.preventDefault();
      var date = dateIn.value;
      var tags = Object.keys(picked).filter(function (k) { return picked[k]; });
      if (!ISO_RE.test(date)) { msg.className = 'qa-msg err'; msg.textContent = 'Pick a date.'; return; }
      if (!tags.length) { msg.className = 'qa-msg err'; msg.textContent = 'Pick at least one type.'; return; }
      var parsed = parseLines(body.value);
      save.disabled = true; msg.className = 'qa-msg'; msg.textContent = 'Saving…';
      var col = api.db.collection('days'), ref = col.doc(date);
      if (edit) {
        var doc = {};
        Object.keys(editRaw).forEach(function (k) { doc[k] = editRaw[k]; }); // keep fields this form doesn't show
        doc.date = date; doc.tags = tags; doc.title = titleIn.value.trim() || TAG_LABEL[tags[0]];
        doc.items = parsed.items; doc.notes = parsed.notes;
        if (winIn.value.trim()) doc.win = winIn.value.trim(); else delete doc.win;
        if (parsed.pullup) doc.pullup = parsed.pullup;
        else if (body.value !== origBody) delete doc.pullup;
        if (typeof doc.end === 'string' && date !== edit.id) doc.end = addDays(doc.end, diffDays(date, edit.id));
        var job = date === edit.id ? ref.set(doc) : ref.get().then(function (snap) {
          if (snap.exists) { var err = new Error('exists'); err.code = 'exists'; throw err; }
          return ref.set(doc).then(function () { return col.doc(edit.id).delete(); });
        });
        job.then(function () { saved = true; dropDraft(dKey); msg.textContent = 'Saved.'; setTimeout(close, 300); }, function (e) {
          save.disabled = false; msg.className = 'qa-msg err';
          msg.textContent = e && e.code === 'exists' ? 'There\u2019s already an entry on ' + fmt(date) + '. Edit that day instead, or pick another date.'
            : e && e.code === 'invalid_argument' ? 'Couldn\u2019t save. You may only have view access, or the entry is too long.'
            : 'Couldn\u2019t save. Check your connection and try again.';
        });
        return;
      }
      ref.get().then(function (snap) {
        if (snap.exists) {
          var raw = snap.data() || {};
          var oldTags = Array.isArray(raw.tags) ? raw.tags : (typeof raw.tags === 'string' ? [raw.tags] : []);
          var oldNotes = Array.isArray(raw.notes) ? raw.notes : (typeof raw.notes === 'string' ? [raw.notes] : []);
          var merged = {
            tags: oldTags.concat(tags.filter(function (t) { return oldTags.indexOf(t) < 0; })),
            items: (Array.isArray(raw.items) ? raw.items : []).concat(parsed.items),
            notes: oldNotes.concat(parsed.notes)
          };
          var oldTitle = typeof raw.title === 'string' ? raw.title : '';
          var oldWin = typeof raw.win === 'string' ? raw.win : '';
          if (titleIn.value.trim()) merged.title = oldTitle ? oldTitle + ' + ' + titleIn.value.trim() : titleIn.value.trim();
          if (winIn.value.trim()) merged.win = oldWin ? oldWin + '; ' + winIn.value.trim() : winIn.value.trim();
          if (parsed.pullup) {
            var oldP = clean({ date: date, pullup: raw.pullup }, date);
            if (!oldP || !oldP.pullup || e1rm(parsed.pullup) > e1rm(oldP.pullup)) merged.pullup = parsed.pullup;
          }
          return ref.update(merged);
        }
        var doc = { date: date, tags: tags, title: titleIn.value.trim() || TAG_LABEL[tags[0]], items: parsed.items, notes: parsed.notes };
        if (winIn.value.trim()) doc.win = winIn.value.trim();
        if (parsed.pullup) doc.pullup = parsed.pullup;
        return ref.set(doc);
      }).then(function () { saved = true; dropDraft(dKey); msg.textContent = 'Saved.'; setTimeout(close, 400); })
        .catch(function (e) {
          save.disabled = false; msg.className = 'qa-msg err';
          msg.textContent = e && e.code === 'quota_exceeded' ? 'The journal is full. Remove old entries before adding more.'
            : e && e.code === 'invalid_argument' ? 'Couldn\u2019t save. You may only have view access, or the entry is too long.'
            : 'Couldn\u2019t save. Check your connection and try again.';
        });
    } },
      h('div', { class: 'qa-bar' }, h('button', { type: 'button', class: 'qa-ghost', text: 'Close', onclick: close }),
        h('div', { style: 'min-width:0' }, h('h2', { id: 'qa-h', text: edit ? 'Edit ' + fmt(edit.id, { dow: true }) : 'Log a session' }), sub), save),
      h('div', { class: 'qa-body' },
        banner,
        h('label', null, 'Date', dateIn),
        repeatRow,
        h('div', { style: 'display:grid;gap:8px' }, h('span', { class: 'qa-lbl', text: 'Type' }), tagWrap),
        h('label', null, 'Title', titleIn),
        h('label', null, h('span', null, 'What you did ', h('span', { class: 'qa-hint', text: '(one exercise per line, "Name: sets")' })), body),
        sugs,
        hints,
        h('label', null, 'Highlight', winIn),
        msg,
        delBtn ? h('div', { class: 'qa-foot' }, delBtn) : null)
    );
    var back = h('div', { class: 'qa-backdrop', onclick: function (e) { if (e.target === back) close(); } }, form);
    (preset.tags || []).forEach(function (t) { setTag(t, true); });
    if (preset.title) titleIn.value = preset.title;
    initial = sig(snapshot());
    var draft = readDraft(dKey), restored = false;
    if (draft && sig({ date: draft.date || '', tags: draft.tags || [], title: draft.title || '', body: draft.body || '', win: draft.win || '' }) !== initial) {
      var fresh = { body: body.value, tags: pickedTags(), date: dateIn.value, title: titleIn.value, win: winIn.value };
      if (validIso(draft.date)) dateIn.value = draft.date;
      Object.keys(picked).forEach(function (t) { setTag(t, false); });
      (Array.isArray(draft.tags) ? draft.tags : []).forEach(function (t) { setTag(t, true); });
      titleIn.value = str(draft.title, 120); winIn.value = str(draft.win, 200);
      body.value = str(draft.body, 20000);
      // Opened from "Log this exercise" or "Record a test": add that line under the draft.
      if (!edit && preset.body && body.value.indexOf(preset.body.trim()) < 0) body.value = body.value.replace(/\s*$/, '\n') + preset.body;
      if (!edit && preset.tags) preset.tags.forEach(function (t) { setTag(t, true); });
      restored = true;
      banner = h('div', { class: 'qa-draft', role: 'status' },
        h('span', { text: 'Picked up where you left off' + (draft.date && draft.date !== fresh.date && !edit ? ' (' + fmt(draft.date) + ')' : '') + '.' }),
        h('button', { type: 'button', text: 'Discard', onclick: function () {
          dropDraft(dKey); body.value = fresh.body; dateIn.value = fresh.date; titleIn.value = fresh.title; winIn.value = fresh.win;
          Object.keys(picked).forEach(function (t) { setTag(t, false); }); fresh.tags.forEach(function (t) { setTag(t, true); });
          banner.remove(); sub.textContent = ''; renderHints(); body.focus();
        } }));
      form.querySelector('.qa-body').insertBefore(banner, form.querySelector('.qa-body').firstChild);
      writeDraft(dKey, snapshot()); sub.textContent = 'Draft kept on this device';
    }
    form.addEventListener('input', saveDraftSoon);
    form.addEventListener('change', saveDraftSoon);
    document.addEventListener('visibilitychange', flushDraft);
    window.addEventListener('pagehide', flushDraft);
    form.tabIndex = -1;
    dragToDismiss(form, form.querySelector('.qa-bar'), close);
    document.body.appendChild(back);
    document.addEventListener('keydown', onKey);
    renderHints(); requestAnimationFrame(grow);
    // On touch screens don't focus a field: it would pop the keyboard or date wheel over the sheet as it opens.
    var touch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    if (touch) form.focus({ preventScroll: true });
    else if ((preset.body && !edit) || restored) { body.focus(); body.setSelectionRange(body.value.length, body.value.length); } else dateIn.focus();
  }

  // ---------- connect ----------
  function start(onData, onState) {
    var api = { db: null, loaded: false, capped: false };
    var done = false;
    var timer = setTimeout(function () { if (!done) onState(api.loaded ? 'stale' : 'slow'); }, 10000);
    if (!window.claude || typeof window.claude.use !== 'function') { clearTimeout(timer); onState('nodb'); return api; }
    window.claude.use('db').then(function (db) {
      if (!db) { done = true; clearTimeout(timer); onState('nodb'); return; }
      // A read-only db (viewing without signing in) still feeds the calendar, but nothing offers to edit.
      api.db = db.readOnly ? null : db;
      onState(db.readOnly ? 'readonly' : 'ready');
      try {
        db.collection('days').orderBy('date', 'desc').limit(1000).onSnapshot(function (snap) {
          var meta = snap.metadata || { fromCache: false };
          // An empty cached copy says nothing yet; wait for the store's answer.
          if (meta.fromCache && !snap.docs.length) return;
          var days = [];
          snap.docs.forEach(function (d) { var raw = d.data(), c = clean(raw, d.id); if (c) { c.raw = raw; days.push(c); } });
          days.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
          api.loaded = true;
          api.capped = snap.docs.length >= 1000;
          if (!meta.fromCache) { done = true; clearTimeout(timer); }
          onData(days, meta);
        }, function (e) {
          done = true; clearTimeout(timer);
          if (e && e.code === 'revoked') { api.db = null; onState(api.loaded ? 'revoked-stale' : 'nodb'); }
          else onState(api.loaded ? 'error' : 'error-empty');
        });
      } catch (e) { done = true; clearTimeout(timer); onState('error-empty'); }
    }, function () { clearTimeout(timer); onState('nodb'); });
    return api;
  }

  var STATE_TEXT = {
    slow: 'Still loading. Your log may be out of reach right now.',
    stale: 'Showing a saved copy. Couldn\u2019t reach the latest yet.',
    nodb: 'Couldn\u2019t load the log. Reload the page to try again.',
    'revoked-stale': 'Access ended. Showing the last loaded copy.',
    error: 'Stopped updating. Reload the page to reconnect.',
    'error-empty': 'Couldn\u2019t load your sessions. Reload the page to try again.'
  };
  window.Journal = {
    start: start, openAdd: openAdd, resumeDraft: resumeDraft, hasDraft: hasDraft, h: h, clean: clean, parseLines: parseLines, toText: toText, STATE_TEXT: STATE_TEXT,
    fmt: fmt, fmtRange: fmtRange, parse: parse, iso: iso, today: today, addDays: addDays, diffDays: diffDays, weekStart: weekStart,
    byDate: byDate, climbStreaks: climbStreaks, summary: summary, e1rm: e1rm, isClimb: isClimb,
    groupOf: groupOf, groupsOf: groupsOf, GROUPS: GROUPS, TAG_LABEL: TAG_LABEL, MON: MON, DOW: DOW, BODYWEIGHT: BODYWEIGHT
  };
})();
