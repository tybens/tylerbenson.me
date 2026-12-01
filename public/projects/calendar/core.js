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

  var ADD_CSS = '' +
    '.qa-backdrop{position:fixed;inset:0;background:var(--scrim);z-index:50;display:flex;align-items:flex-end;justify-content:center}' +
    '.qa{background:var(--card);color:var(--fg);width:100%;max-width:560px;max-height:92vh;overflow:auto;border-radius:16px 16px 0 0;' +
    'padding:20px max(16px,env(safe-area-inset-right,0px)) calc(20px + env(safe-area-inset-bottom,0px)) max(16px,env(safe-area-inset-left,0px));display:grid;gap:14px;box-shadow:0 -8px 30px rgba(0,0,0,.2)}' +
    '@media(min-width:600px){.qa-backdrop{align-items:center}.qa{border-radius:16px}}' +
    '.qa h2{margin:0;font-size:1.15rem}.qa label{display:grid;gap:6px;font-size:.8rem;color:var(--muted);font-weight:600}' +
    '.qa input,.qa textarea{font:inherit;font-size:16px;color:var(--fg);background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:10px 12px;width:100%;box-sizing:border-box}' +
    '.qa textarea{min-height:140px;resize:vertical;font-family:var(--mono,ui-monospace,monospace);font-size:16px;line-height:1.5}' +
    '.qa .qa-tags{display:flex;flex-wrap:wrap;gap:6px}.qa .qa-tag{font:inherit;font-size:.85rem;border:1px solid var(--line);background:transparent;color:var(--fg);border-radius:999px;padding:6px 12px;cursor:pointer}' +
    '.qa .qa-tag[aria-pressed="true"]{background:var(--fg);color:var(--bg);border-color:var(--fg)}' +
    '.qa .qa-row{display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap}.qa .qa-msg{font-size:.85rem;color:var(--muted);min-height:1.2em}' +
    '.qa .qa-msg.err{color:var(--bad)}.qa button.qa-primary,.qa button.qa-ghost{font:inherit;font-weight:600;border-radius:10px;padding:10px 16px;cursor:pointer}' +
    '.qa button.qa-primary{background:var(--accent);color:var(--on-accent);border:0}.qa button.qa-ghost{background:transparent;color:var(--fg);border:1px solid var(--line)}' +
    '.qa button:disabled{opacity:.5;cursor:default}.qa :focus-visible{outline:2px solid var(--accent);outline-offset:2px}' +
    '.qa .qa-hint{font-weight:400;font-size:.78rem}' +
    '.qa .qa-hints{display:grid;gap:4px;margin-top:-6px}.qa .qa-hints:empty{display:none}.qa .qa-hints p{margin:0;font-size:.82rem;color:var(--muted);overflow-wrap:anywhere}' +
    '.qa .qa-hints p::before{content:"↳ "}.qa .qa-hint-v{font-family:var(--mono,ui-monospace,monospace);color:var(--fg)}' +
    '.qa .qa-repeat{display:grid;gap:6px}.qa .qa-repeat>span{font-size:.8rem;color:var(--muted);font-weight:600}' +
    '.qa .qa-reps{display:flex;gap:6px;overflow-x:auto;padding-bottom:2px}.qa .qa-rep{flex:none;font:inherit;font-size:.82rem;font-weight:600;border:1px dashed var(--line);background:transparent;color:var(--fg);border-radius:10px;padding:6px 10px;cursor:pointer;text-align:left}' +
    '.qa .qa-rep small{display:block;font-weight:400;color:var(--muted)}' +
    '.qa .qa-foot{display:flex;gap:10px;justify-content:space-between;align-items:center;flex-wrap:wrap}' +
    '.qa button.qa-del{font:inherit;font-weight:600;background:transparent;border:0;color:var(--bad);padding:10px 0;cursor:pointer}' +
    '.qa button.qa-del.armed{background:var(--bad);color:var(--card);border-radius:10px;padding:10px 14px}';

  function openAdd(api, preset) {
    if (!api.db) return;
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
    var body = h('textarea', { id: 'qa-body', placeholder: 'Paste your notes as you write them:\nleg press\n200 x 10, 210 x 9\nweighted pull ups\n55 x 3, 65 x 3' });
    if (preset && preset.body) body.value = preset.body;
    // "Last time" hints: for each "Exercise:" line, show what was logged for it most recently.
    var hints = h('div', { class: 'qa-hints', 'aria-live': 'polite' });
    function renderHints() {
      hints.textContent = '';
      if (typeof api.lastFor !== 'function') return;
      var seen = {}, shown = 0, names = parseLines(body.value).items.map(function (it) { return it.name; });
      // Also hint for a lone exercise name still waiting for its sets (the line being typed).
      var lastLine = body.value.split(/\r?\n/).pop().trim();
      if (lastLine && !/\d|:/.test(lastLine)) names.push(lastLine);
      names.forEach(function (name) {
        if (shown >= 4 || !/[A-Za-z]{3}/.test(name)) return;
        var last = api.lastFor(name, dateIn.value);
        if (!last || seen[last.label]) return;
        seen[last.label] = 1; shown++;
        hints.appendChild(h('p', null, h('span', { class: 'qa-hint-k', text: last.label + ' · ' + fmt(last.date) + ': ' }), h('span', { class: 'qa-hint-v', text: last.text })));
      });
    }
    var hintTimer;
    body.addEventListener('input', function () { clearTimeout(hintTimer); hintTimer = setTimeout(renderHints, 200); });
    var winIn = h('input', { type: 'text', id: 'qa-win', placeholder: 'Optional: a send or PR', maxlength: '200' });
    if (preset.win) winIn.value = preset.win;
    var msg = h('p', { class: 'qa-msg', role: 'status' });
    var save = h('button', { class: 'qa-primary', type: 'submit', text: 'Save' });
    var tagWrap = h('div', { class: 'qa-tags', role: 'group', 'aria-label': 'Type' });
    ['boulder', 'board', 'rope', 'crack', 'outdoor', 'strength', 'core', 'fingers', 'cardio', 'rest', 'sick', 'other'].forEach(function (t) {
      var b = h('button', { type: 'button', class: 'qa-tag', 'aria-pressed': 'false', text: TAG_LABEL[t], onclick: function () {
        picked[t] = !picked[t]; b.setAttribute('aria-pressed', picked[t] ? 'true' : 'false');
      } });
      tagWrap.appendChild(b);
    });
    function close() { document.removeEventListener('keydown', onKey); back.remove(); if (preset.returnFocus && document.contains(preset.returnFocus)) preset.returnFocus.focus(); }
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
        api.db.collection('days').doc(edit.id).delete().then(function () { msg.textContent = 'Deleted.'; setTimeout(close, 300); }, function () {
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
            renderHints(); body.focus(); body.setSelectionRange(body.value.length, body.value.length);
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
        job.then(function () { msg.textContent = 'Saved.'; setTimeout(close, 300); }, function (e) {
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
      }).then(function () { msg.textContent = 'Saved.'; setTimeout(close, 400); })
        .catch(function (e) {
          save.disabled = false; msg.className = 'qa-msg err';
          msg.textContent = e && e.code === 'quota_exceeded' ? 'The journal is full. Remove old entries before adding more.'
            : e && e.code === 'invalid_argument' ? 'Couldn\u2019t save. You may only have view access, or the entry is too long.'
            : 'Couldn\u2019t save. Check your connection and try again.';
        });
    } },
      h('h2', { id: 'qa-h', text: edit ? 'Edit ' + fmt(edit.id, { dow: true }) : 'Log a session' }),
      h('label', null, 'Date', dateIn),
      repeatRow,
      h('div', { style: 'display:grid;gap:6px' }, h('span', { style: 'font-size:.8rem;color:var(--muted);font-weight:600', text: 'Type' }), tagWrap),
      h('label', null, 'Title', titleIn),
      h('label', null, h('span', null, 'What you did ', h('span', { class: 'qa-hint', text: '(paste your notes, or "Exercise: sets" per line)' })), body),
      hints,
      h('label', null, 'Highlight', winIn),
      msg,
      h('div', { class: 'qa-foot' }, delBtn || h('span'), h('div', { class: 'qa-row' }, h('button', { type: 'button', class: 'qa-ghost', text: 'Cancel', onclick: close }), save))
    );
    var back = h('div', { class: 'qa-backdrop', onclick: function (e) { if (e.target === back) close(); } }, form);
    (preset.tags || []).forEach(function (t) { setTag(t, true); });
    if (preset.title) titleIn.value = preset.title;
    document.body.appendChild(back);
    document.addEventListener('keydown', onKey);
    renderHints();
    if (preset.body && !edit) { body.focus(); body.setSelectionRange(body.value.length, body.value.length); } else dateIn.focus();
  }

  // ---------- connect ----------
  function start(onData, onState) {
    var api = { db: null, loaded: false, capped: false };
    var done = false;
    var timer = setTimeout(function () { if (!done) onState(api.loaded ? 'stale' : 'slow'); }, 10000);
    if (!window.claude || typeof window.claude.use !== 'function') { clearTimeout(timer); onState('nodb'); return api; }
    window.claude.use('db').then(function (db) {
      if (!db) { done = true; clearTimeout(timer); onState('nodb'); return; }
      api.db = db;
      onState('ready');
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
    nodb: 'Sign in to see your sessions.',
    'revoked-stale': 'Access ended. Showing the last loaded copy.',
    error: 'Stopped updating. Reload the page to reconnect.',
    'error-empty': 'Couldn\u2019t load your sessions. Reload the page to try again.'
  };
  window.Journal = {
    start: start, openAdd: openAdd, h: h, clean: clean, parseLines: parseLines, toText: toText, STATE_TEXT: STATE_TEXT,
    fmt: fmt, fmtRange: fmtRange, parse: parse, iso: iso, today: today, addDays: addDays, diffDays: diffDays, weekStart: weekStart,
    byDate: byDate, climbStreaks: climbStreaks, summary: summary, e1rm: e1rm, isClimb: isClimb,
    groupOf: groupOf, groupsOf: groupsOf, GROUPS: GROUPS, TAG_LABEL: TAG_LABEL, MON: MON, DOW: DOW, BODYWEIGHT: BODYWEIGHT
  };
})();
