/* Exercise parsing and progression for the Training Calendar.
   Turns free-text lines like "Leg press: 200×10, 210×9" into structured sets, groups name variants,
   and derives benchmarks. Read-only over the day documents; never writes. */
(function () {
  'use strict';
  const BW = 175;
  const MAP = {"pull-ups":{"key":"pull-up","label":"Pull-ups (weighted)","kind":"bw"},"weighted pull-ups":{"key":"pull-up","label":"Pull-ups (weighted)","kind":"bw"},"weight pull ups":{"key":"pull-up","label":"Pull-ups (weighted)","kind":"bw"},"pull-ups (chin-up / parallel grip)":{"key":"chin-up","label":"Chin-ups / parallel grip","kind":"bw"},"wide pull-ups":{"key":"wide-pull-up","label":"Wide pull-ups","kind":"bw"},"typewriter pull-ups":{"key":"typewriter-pull-up","label":"Typewriter pull-ups","kind":"bw"},"explosive pull-ups":{"key":"explosive-pull-up","label":"Explosive pull-ups","kind":"bw"},"explosive pull-up bounces":{"key":"explosive-pull-up","label":"Explosive pull-ups","kind":"bw"},"face pulls":{"key":"face-pull","label":"Face pulls","kind":"load"},"face pull":{"key":"face-pull","label":"Face pulls","kind":"load"},"band pull-aparts":{"key":"band-pull-apart","label":"Band pull-aparts","kind":"misc"},"seated row":{"key":"seated-row","label":"Seated row","kind":"load"},"seated rows":{"key":"seated-row","label":"Seated row","kind":"load"},"rows":{"key":"seated-row","label":"Seated row","kind":"load"},"row":{"key":"seated-row","label":"Seated row","kind":"load"},"cable rows":{"key":"seated-row","label":"Seated row","kind":"load"},"seated low row":{"key":"seated-row","label":"Seated row","kind":"load"},"pulldown":{"key":"lat-pulldown","label":"Lat pulldown","kind":"load"},"lat pulldown":{"key":"lat-pulldown","label":"Lat pulldown","kind":"load"},"cable pulldowns":{"key":"lat-pulldown","label":"Lat pulldown","kind":"load"},"diverging lat pulldown":{"key":"diverging-lat-pulldown","label":"Diverging lat pulldown (plate machine)","kind":"load"},"bench":{"key":"bench-press","label":"Bench press (barbell)","kind":"load"},"bench press":{"key":"bench-press","label":"Bench press (barbell)","kind":"load"},"smith bench":{"key":"smith-bench","label":"Smith bench","kind":"load"},"smith incline bench":{"key":"smith-incline-bench","label":"Smith incline bench","kind":"load"},"smith incline bench (3rd notch)":{"key":"smith-incline-bench","label":"Smith incline bench","kind":"load"},"incline bench":{"key":"incline-db-bench","label":"Incline bench (DB?)","kind":"load"},"db bench press":{"key":"db-bench","label":"DB bench press","kind":"load"},"chest press machine":{"key":"chest-press-machine","label":"Chest press machine","kind":"load"},"machine chest press":{"key":"chest-press-machine","label":"Chest press machine","kind":"load"},"seated chest press":{"key":"chest-press-machine","label":"Chest press machine","kind":"load"},"bench machine":{"key":"chest-press-machine","label":"Chest press machine","kind":"load"},"converging chest press":{"key":"converging-chest-press","label":"Converging chest press","kind":"load"},"cable chest press":{"key":"cable-chest-press","label":"Cable chest press","kind":"load"},"cable press machine":{"key":"cable-chest-press","label":"Cable chest press","kind":"load"},"chest cables":{"key":"cable-chest-press","label":"Cable chest press","kind":"load"},"incline press":{"key":"incline-press-machine","label":"Incline press machine","kind":"load"},"pec fly":{"key":"pec-fly","label":"Pec fly","kind":"load"},"flies":{"key":"pec-fly","label":"Pec fly","kind":"load"},"shoulder press machine":{"key":"shoulder-press-machine","label":"Shoulder press machine","kind":"load"},"shoulder press":{"key":"shoulder-press","label":"Shoulder press (DB/free)","kind":"load"},"converging shoulder press":{"key":"converging-shoulder-press","label":"Converging shoulder press","kind":"load"},"incline shoulder press":{"key":"incline-shoulder-press","label":"Incline shoulder press","kind":"load"},"lateral raise":{"key":"lateral-raise","label":"Lateral raise (DB)","kind":"load"},"lateral raises":{"key":"lateral-raise","label":"Lateral raise (DB)","kind":"load"},"lateral raise flys":{"key":"lateral-raise","label":"Lateral raise (DB)","kind":"load"},"cable lateral raise":{"key":"cable-lateral-raise","label":"Cable lateral raise","kind":"load"},"cable lateral raises":{"key":"cable-lateral-raise","label":"Cable lateral raise","kind":"load"},"cable lateral raise (pin 13 → 10)":{"key":"cable-lateral-raise","label":"Cable lateral raise","kind":"load"},"triceps pushdown":{"key":"triceps-pushdown","label":"Triceps pushdown","kind":"load"},"pushdown":{"key":"triceps-pushdown","label":"Triceps pushdown","kind":"load"},"pushdowns":{"key":"triceps-pushdown","label":"Triceps pushdown","kind":"load"},"bicep curls":{"key":"bicep-curl","label":"Bicep curls","kind":"load"},"hammer curls":{"key":"hammer-curl","label":"Hammer curls","kind":"load"},"reverse wrist curl":{"key":"wrist-extension","label":"Wrist extension / reverse curl","kind":"load"},"wrist extension":{"key":"wrist-extension","label":"Wrist extension / reverse curl","kind":"load"},"wrist extensors (nordic stick)":{"key":"nordic-stick","label":"Wrist extensors (Nordic stick)","kind":"misc"},"rotator cuff external rotation":{"key":"rotator-cuff-er","label":"Rotator cuff, external (out)","kind":"load"},"rotator cuff out":{"key":"rotator-cuff-er","label":"Rotator cuff, external (out)","kind":"load"},"rotator cuff, outer":{"key":"rotator-cuff-er","label":"Rotator cuff, external (out)","kind":"load"},"rotator cuff in":{"key":"rotator-cuff-ir","label":"Rotator cuff, internal (in)","kind":"load"},"rotator cuff, inner":{"key":"rotator-cuff-ir","label":"Rotator cuff, internal (in)","kind":"load"},"rotator cuff out and in":{"key":"rotator-cuff-mixed","label":"Rotator cuff (in+out, unsplit)","kind":"load"},"rotator cuff out | in":{"key":"rotator-cuff-mixed","label":"Rotator cuff (in+out, unsplit)","kind":"load"},"rotator cuff in + out":{"key":"rotator-cuff-mixed","label":"Rotator cuff (in+out, unsplit)","kind":"load"},"rotator cuff (in / out)":{"key":"rotator-cuff-mixed","label":"Rotator cuff (in+out, unsplit)","kind":"load"},"rotator cuff":{"key":"rotator-cuff-mixed","label":"Rotator cuff (in+out, unsplit)","kind":"load"},"leg press":{"key":"leg-press","label":"Leg press","kind":"load"},"leg curl":{"key":"leg-curl","label":"Leg curl","kind":"load"},"leg extension":{"key":"leg-extension","label":"Leg extension","kind":"load"},"rdl":{"key":"rdl","label":"Romanian deadlift","kind":"load"},"single-leg deadlift":{"key":"single-leg-rdl","label":"Single-leg deadlift","kind":"load"},"single-leg":{"key":"rfe-split-squat","label":"Rear-foot-elevated split squat","kind":"load"},"rear-foot-elevated single-leg":{"key":"rfe-split-squat","label":"Rear-foot-elevated split squat","kind":"load"},"single-leg squats":{"key":"rfe-split-squat","label":"Rear-foot-elevated split squat","kind":"load"},"calf raises":{"key":"calf-raise","label":"Calf raises","kind":"load"},"inner thigh machine (in)":{"key":"hip-adduction","label":"Hip adduction","kind":"load"},"outer thigh machine (out)":{"key":"hip-abduction","label":"Hip abduction","kind":"load"},"ab crunch machine":{"key":"ab-crunch-machine","label":"Ab crunch (machine/cable)","kind":"load"},"banded crunch machine":{"key":"ab-crunch-machine","label":"Ab crunch (machine/cable)","kind":"load"},"core crunch":{"key":"ab-crunch-machine","label":"Ab crunch (machine/cable)","kind":"load"},"core crunch (one strap each side)":{"key":"ab-crunch-machine","label":"Ab crunch (machine/cable)","kind":"load"},"torso rotation":{"key":"torso-rotation","label":"Torso rotation machine","kind":"load"},"cable core rotation":{"key":"cable-core-rotation","label":"Cable core rotation","kind":"load"},"one-side core (leg curl machine)":{"key":"one-side-core","label":"One-side core (leg curl machine)","kind":"load"},"decline sit-ups":{"key":"decline-sit-up","label":"Decline sit-ups","kind":"bw"},"decline abs":{"key":"decline-sit-up","label":"Decline sit-ups","kind":"bw"},"decline sit-up bench":{"key":"decline-side-sit-up","label":"Decline side sit-ups","kind":"bw"},"incline side sit-ups":{"key":"decline-side-sit-up","label":"Decline side sit-ups","kind":"bw"},"sit-ups":{"key":"sit-up","label":"Sit-ups","kind":"bw"},"hanging leg raises":{"key":"hanging-leg-raise","label":"Hanging leg raises","kind":"bw"},"hanging knees to chest":{"key":"hanging-knee-raise","label":"Hanging knee raises","kind":"bw"},"ab rollers":{"key":"ab-rollout","label":"Ab rollout","kind":"bw"},"roll-out crunches":{"key":"ab-rollout","label":"Ab rollout","kind":"bw"},"trx core":{"key":"trx-core","label":"TRX core","kind":"bw"},"trx crunch":{"key":"trx-core","label":"TRX core","kind":"bw"},"trx crunch plank":{"key":"trx-core","label":"TRX core","kind":"bw"},"trx band crunches":{"key":"trx-core","label":"TRX core","kind":"bw"},"trx banded core":{"key":"trx-core","label":"TRX core","kind":"bw"},"trx banded-feet core planks":{"key":"trx-core","label":"TRX core","kind":"bw"},"trx plank crunch to arm extension":{"key":"trx-core","label":"TRX core","kind":"bw"},"wind flags":{"key":"windshield-wiper","label":"Wind flags","kind":"bw"},"front lever":{"key":"front-lever","label":"Front lever","kind":"stage","stage":null},"front lever (rough)":{"key":"front-lever","label":"Front lever","kind":"stage","stage":null},"front lever, bent legs":{"key":"front-lever","label":"Front lever","kind":"stage","stage":"adv-tuck"},"front lever, one leg out":{"key":"front-lever","label":"Front lever","kind":"stage","stage":"one-leg"},"front lever, one leg out one leg in":{"key":"front-lever","label":"Front lever","kind":"stage","stage":"one-leg-half"},"one-arm lock-off":{"key":"one-arm-lock-off","label":"One-arm lock-off","kind":"hold"},"one-arm lock-offs":{"key":"one-arm-lock-off","label":"One-arm lock-off","kind":"hold"},"one-arm lock-off (2-finger support)":{"key":"one-arm-lock-off","label":"One-arm lock-off","kind":"hold","assist":"2-finger"},"one-arm lock-off (3-finger open-hand support)":{"key":"one-arm-lock-off","label":"One-arm lock-off","kind":"hold","assist":"3-finger"},"one-arm lock-off (blue band, knee)":{"key":"one-arm-lock-off","label":"One-arm lock-off","kind":"hold","assist":"blue-band"},"one-arm hang (+1 finger)":{"key":"one-arm-hang","label":"One-arm hang","kind":"hold","assist":"1-finger"},"max hangs, 20mm, 7s, 2.5 min rest":{"key":"max-hang-20mm","label":"Max hangs (20mm)","kind":"hold","secs":7},"max hangs":{"key":"max-hang-20mm","label":"Max hangs (20mm)","kind":"hold"},"max hang":{"key":"max-hang-20mm","label":"Max hangs (20mm)","kind":"hold"},"max hangs 20mm":{"key":"max-hang-20mm","label":"Max hangs (20mm)","kind":"hold"},"hollow body hold":{"key":"hollow-body","label":"Hollow body hold","kind":"hold"},"hollow body":{"key":"hollow-body","label":"Hollow body hold","kind":"hold"},"copenhagen plank":{"key":"copenhagen-plank","label":"Copenhagen plank","kind":"hold"},"plank":{"key":"plank","label":"Plank","kind":"hold"},"dead bugs":{"key":"dead-bug","label":"Dead bugs","kind":"bw"},"dead bug":{"key":"dead-bug","label":"Dead bugs","kind":"bw"},"l-sit":{"key":"l-sit","label":"L-sit","kind":"hold"},"tendeq critical force, right hand":{"key":"critical-force","label":"Critical force (Tendeq)","kind":"misc","side":"R"},"tendeq critical force, left hand":{"key":"critical-force","label":"Critical force (Tendeq)","kind":"misc","side":"L"},"abrahangs":{"key":"abrahang","label":"Abrahangs","kind":"cardio"},"abrahangs + light fingerboard":{"key":"abrahang","label":"Abrahangs","kind":"cardio"},"light hangboard":{"key":"light-hangboard","label":"Light hangboard","kind":"cardio"},"very light hangboard, mostly open hand":{"key":"light-hangboard","label":"Light hangboard","kind":"cardio"},"stationary bike":{"key":"bike","label":"Bike","kind":"cardio"},"bike":{"key":"bike","label":"Bike","kind":"cardio"},"bike (hard)":{"key":"bike","label":"Bike","kind":"cardio"},"bike warmup":{"key":"bike-warmup","label":"Bike warmup","kind":"cardio"},"stairmaster":{"key":"stairmaster","label":"Stairmaster","kind":"cardio"},"run":{"key":"run","label":"Run","kind":"cardio"},"cycling":{"key":"bike","label":"Bike","kind":"cardio"},"ride":{"key":"bike","label":"Bike","kind":"cardio"},"routes":{"key":"routes","label":"Routes","kind":"climb"},"problems":{"key":"boulders","label":"Boulders","kind":"climb"},"gym":{"key":"boulders","label":"Boulders","kind":"climb"},"evening bouldering":{"key":"boulders","label":"Boulders","kind":"climb"},"tension board 1":{"key":"board","label":"Board","kind":"climb","board":"TB1"},"power endurance":{"key":"power-endurance","label":"Power endurance","kind":"climb"},"hueco slap (v4)":{"key":"boulders","label":"Boulders","kind":"climb"},"tree problem (v4+)":{"key":"boulders","label":"Boulders","kind":"climb"}};

const NUM = '\\d+(?:\\.\\d+)?';

function slug(s) { return s.toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }

// Warm-ups, cool-downs and stretching are part of the day, not exercises to track.
const WARMUP_RE = /^(warm[\s-]?ups?|cool[\s-]?downs?|stretch(ing|es)?|mobility|activation)\b/i;

function normalize(name, map) {
  const k = String(name || '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (map[k]) return Object.assign({}, map[k]);
  if (WARMUP_RE.test(k)) return { key: 'warmup', label: 'Warm-up', kind: 'warmup' };
  // fuzzy fallback: singularize, drop "weighted"
  const k2 = k.replace(/\bweight(ed)?\b\s*/, '').replace(/pull ?ups?/, 'pull-ups').replace(/s\b/g, '');
  for (const key of Object.keys(map)) if (key.replace(/\bweight(ed)?\b\s*/, '').replace(/s\b/g, '') === k2) return Object.assign({}, map[key]);
  // "Front lever (rough)" or "Max hangs, 18mm": try the name without its qualifier.
  const k3 = k.replace(/\(.*?\)/g, '').split(',')[0].trim();
  if (k3 && k3 !== k && map[k3]) return Object.assign({}, map[k3]);
  return { key: slug(name), label: name, kind: 'unknown' };
}

// ---- climbing: "V6 flash", "V7 in 4 tries", "5.12b (1 fall)", "11c", "V5 (3 goes)", "11d one fall", "10- onsight", "11b/c"
// Bare YDS numbers ("10 onsight", "9") only count as grades where the day is roped (opts.roped).
const GRADE_RE = /(?:^|[\s(])(V\d{1,2}\+?|5\.\d{1,2}(?:[a-d](?:\/[a-d])?)?[+-]?|1[0-5][a-d](?:\/[a-d])?[+-]?)(?=$|[\s),.;!?])/i;
// A bare number is a grade only when nothing follows it or a climbing word does: "9 onsight", "10- fall at crux", not "6 sets".
const BARE_YDS_RE = /^(?:another\s+|the\s+|a\s+)?([5-9]|1[0-5])([+-])?(?=$|\s+(?:on-?sight|flash|sen[dt]|fell|falls?|slip|burns?|tr\b|top-?rope|lead|led|pitch|clean|redpoint|attempt|hung|hang|take|took|no send))/i;
function styleOf(t) {
  if (/flash/i.test(t)) return 'flash';
  if (/on-?sight/i.test(t)) return 'onsight';
  if (/no send|didn.t (top|send)|attempt|\b1 try\b|project|working/i.test(t)) return 'attempt';
  if (/\bsen[dt]\b|redpoint|clean/i.test(t)) return 'send';
  if (/fall|fell|slip|pulled through|hang|cheat|took|rest(ed)? on/i.test(t)) return 'tr-or-fall';
  if (/\bburns?\b/i.test(t)) return 'attempt';
  return 'send';
}
function gradeIn(t, opts) {
  const m = GRADE_RE.exec(t);
  if (m) {
    let g = m[1]; if (/^1\d[a-d]/i.test(g)) g = '5.' + g;
    return g.replace(/^v/, 'V').toLowerCase().replace(/^v/, 'V');
  }
  if (opts && opts.roped) { const b = BARE_YDS_RE.exec(t.trim()); if (b) return '5.' + b[1] + (b[2] || ''); }
  return null;
}
function ascentFrom(t, grade) {
  const tm = t.match(/(\d+)\s*(?:tries|goes|burns|attempts)/i) || t.match(/(\d+)(?:st|nd|rd|th)\s*(?:try|go|burn)/i);
  const rep = t.match(/×\s*(\d+)/); const pitches = t.match(/(\d+)\s*pitch/);
  return { grade, style: styleOf(t), tries: tm ? +tm[1] : null, n: rep ? +rep[1] : 1, pitches: pitches ? +pitches[1] : null };
}
function parseAscents(detail, name, opts) {
  const out = [];
  const nameGrade = gradeIn(name, null);
  if (nameGrade && !gradeIn(detail, opts)) { // "Hueco Slap (V4): sent", "Save the heart 5.12a: 2 burns"
    out.push(ascentFrom(detail || 'send', nameGrade));
    return out;
  }
  detail.split(/[,;]/).forEach((t) => {
    t = t.trim();
    const grade = gradeIn(t, opts);
    if (grade) out.push(ascentFrom(t, grade));
  });
  return out;
}
// A free-text line ("11a, 11c, 11d one fall, 12a send") holding several climbs. Each piece must lead with its grade,
// so "10pm session on 5.12a's" or "3 goes on the 12b" stay plain notes.
function ascentsInLine(line, opts) {
  const out = [];
  line.split(/[,;]/).forEach((t) => {
    t = t.trim(); if (!t) return;
    const head = t.split(/\s+/).slice(0, 2).join(' ');
    const grade = gradeIn(head, opts);
    if (grade) out.push(ascentFrom(t, grade));
  });
  return out;
}

const STAGE_RANK = { tuck: 1, 'adv-tuck': 2, 'one-leg-half': 3, 'one-leg': 3, straddle: 4, full: 5 };
const STAGES = [['full', /\bfull\b|both legs (out|straight)|legs (out|straight)\b|straight legs/i], ['straddle', /straddle/i], ['one-leg-half', /(one|1) leg out,? (one|1) leg in/i], ['one-leg', /(one|1|single)[\s-]leg/i], ['adv-tuck', /bent legs|legs bent|adv(anced)? tuck/i], ['tuck', /\btuck\b/i]];

function parseSets(detail, norm) {
  const kind = norm.kind;
  const sets = []; const unparsed = [];
  let curW = null; let curAdded = null; let curSecs = null; let pending = []; // pending: weights awaiting reps ("20, 22.5×8")
  const push = (s, mult) => { for (let i = 0; i < (mult || 1); i++) sets.push(Object.assign({}, s)); };
  const toks = String(detail || '').split(/[,;|]/).map((t) => t.trim()).filter(Boolean);
  for (let raw of toks) {
    let t = raw;
    let mult = 1; let m;
    if ((m = t.match(/\((\d+)\s*sets?\)/i))) { mult = +m[1]; t = t.replace(m[0], ''); }
    let extra = null;
    if ((m = t.match(/\(\+\s*BW\s*×\s*(\d+)\)/i))) { extra = +m[1]; t = t.replace(m[0], ''); }
    if ((m = t.match(new RegExp('^(' + NUM + ')\\s*\\(\\+\\s*(' + NUM + ')\\)')))) t = t.replace(m[0], String(+m[1] + +m[2]));  // 75 (+5)×10
    if ((m = t.match(new RegExp('^(' + NUM + ')\\s*\\((?:' + NUM + '/side|' + NUM + '\\s*\\+\\s*' + NUM + ')\\)')))) t = t.replace(m[0], m[1]); // 180 (90/side)
    t = t.replace(/\([^)]*\)/g, '').replace(/\b(warmup|working|each side|each arm|per side|each leg|each|explosive|easy)\b/gi, '').replace(/~/g, '').replace(new RegExp('(' + NUM + ')\\s*(?:lbs?|#)(?=\\s*(?:×|$))', 'gi'), '$1').trim();
    if ((m = t.match(new RegExp('^(' + NUM + ')\\s*/\\s*side$', 'i')))) { push({ weight: 2 * m[1], reps: null, perSide: true }, mult); continue; }

    // holds / stages
    if (kind === 'hold' || kind === 'stage') {
      const stage = kind === 'stage' ? ((STAGES.find(([, re]) => re.test(raw)) || [norm.stage])[0] || norm.stage || null) : undefined;
      // "10s @ 1 leg out ×3", "both legs out 7s×1", "3×10s", "10s @ 3 min rest x BW, 15, 20" (added load per hang)
      const h = t.replace(new RegExp('@?\\s*' + NUM + '\\s*(?:-\\s*' + NUM + '\\s*)?(?:min(?:ute)?s?|m)\\s*rest', 'gi'), ' ').replace(/\bx\s*(?=bw\b)/i, ' ');
      let secs = null, n = 1, added = null;
      if ((m = h.match(new RegExp('^(\\d+)\\s*×\\s*(' + NUM + ')\\s*s(?:ec(?:ond)?s?)?\\b')))) { n = +m[1]; secs = +m[2]; }
      else if ((m = h.match(new RegExp('(' + NUM + ')\\s*s(?:ec(?:ond)?s?)?\\b')))) {
        secs = +m[1];
        const r = h.slice(m.index + m[0].length).match(/×\s*(\d+)/) || h.slice(0, m.index).match(/×\s*(\d+)\s*$/);
        if (r) n = +r[1];
      }
      if ((m = h.match(new RegExp('(?:^|\\s)(BW|\\+\\s*' + NUM + ')\\s*(?:lbs?)?\\s*$', 'i')))) added = /bw/i.test(m[1]) ? 0 : +m[1].replace(/[+\s]/g, '');
      else if (kind === 'hold' && secs == null && (m = h.match(new RegExp('^(' + NUM + ')\\s*(?:lbs?)?$', 'i')))) added = +m[1]; // ladder "BW, 15, 20"
      if (added != null && secs == null) secs = curSecs != null ? curSecs : (norm.secs || null);
      if (secs == null && added == null) { unparsed.push(raw); continue; }
      curSecs = secs;
      const s = { weight: null, reps: null, secs };
      if (added != null) s.added = added;
      if (stage) s.stage = stage;
      if (norm.assist) s.assist = norm.assist;
      push(s, n * mult); continue;
    }

    // weight×reps (incl. BW×, +X×, Xs×, ?×, "15 / 7×8")
    const W = '(BW|\\?|\\+\\s*' + NUM + '|' + NUM + 's?)(?:\\s*/\\s*' + NUM + ')?';
    if ((m = t.match(new RegExp('^' + W + '\\s*×\\s*(' + NUM + '|\\?)$', 'i')))) {
      const w = m[1]; const reps = m[2] === '?' ? null : +m[2];
      if (kind === 'bw' && /^\d/.test(w) && !/s$/.test(w)) { // "4×3" on BW exercise = sets×reps
        push({ weight: 0, added: 0, reps }, +w * mult); curAdded = 0; continue;
      }
      let set;
      if (/^bw$/i.test(w)) set = kind === 'bw' ? { weight: 0, added: 0, reps } : { weight: null, reps, note: 'BW/stack-only' };
      else if (w.startsWith('+')) set = { weight: 0, added: +w.replace(/[+\s]/g, ''), reps };
      else if (w === '?') set = { weight: null, reps };
      else if (/s$/.test(w)) set = { weight: +w.slice(0, -1), reps, perHand: true };
      else set = { weight: +w, reps };
      if (/\//.test(m[0])) set.note = 'split weights';
      pending.forEach((pw) => push({ weight: pw, reps }));
      pending = [];
      curW = set.weight; curAdded = set.added != null ? set.added : null;
      push(set, mult);
      if (extra != null) push({ weight: 0, added: 0, reps: extra, note: 'BW back-off' });
      continue;
    }
    if ((m = t.match(new RegExp('^(BW|\\+\\s*' + NUM + ')$', 'i')))) { // ladder "+45" (reps unknown)
      const added = /bw/i.test(m[1]) ? 0 : +m[1].replace(/[+\s]/g, '');
      push({ weight: 0, added, reps: null }, mult); curW = 0; curAdded = added; continue;
    }
    if ((m = t.match(new RegExp('^(' + NUM + ')$')))) { // bare number
      const n = +m[1];
      if (curW == null && curAdded == null) {
        if (kind === 'load' && toks.some((x) => /×/.test(x))) { pending.push(n); continue; }
        if (kind === 'load') { push({ weight: n, reps: null }, mult); continue; } // "15, 20": weights, reps unknown
        if (kind === 'load') { push({ weight: n, reps: null }, mult); curW = n; continue; } // "50", "15, 20"
        push({ weight: 0, added: 0, reps: n }, mult); curW = 0; curAdded = 0; continue; // BW reps
      }
      if (kind === 'load' && n >= 25 && n > curW) { push({ weight: n, reps: null }, mult); curW = n; continue; } // "20×8, 8, 25"
      const s = { weight: curW, reps: n }; if (curAdded != null) s.added = curAdded;
      push(s, mult); continue;
    }
    if ((m = t.match(/^(\d+(?:\.\d+)?)\s*(k)?\s*(mins?|minutes?|hrs?|hours?|mi|miles?|km|ft|feet)\b/i))) {
      const v = +m[1] * (m[2] ? 1000 : 1), u = m[3].toLowerCase();
      sets.push(/^h/.test(u) ? { mins: v * 60 } : /^mi(n|nute)/.test(u) ? { mins: v } : /^mi/.test(u) ? { miles: v } : u === 'km' ? { miles: +(v * 0.6214).toFixed(2) } : { feet: v });
      continue;
    }
    if ((m = t.match(/^×\s*(\d+)$/))) { continue; } // "×3" sets only, nothing to record
    unparsed.push(raw);
  }
  pending.forEach((pw) => push({ weight: pw, reps: null }));
  return { sets, unparsed };
}

// A new exercise has no entry in MAP: guess its kind from how its sets are written.
// "25s, 25s" or "20s×3" is a hold (on known machines "50s×8" still means 50 lb dumbbells: those are in MAP); "8, 8, 8" (small numbers, no weights) is reps; anything else is weight×reps.
function inferKind(detail) {
  const d = String(detail || '').replace(/\([^)]*\)/g, '');
  if (!/\d/.test(d)) return 'unknown';
  // Only when every piece reads like a set ("25s", "8", "BW×5", "+10"); "leg crunches 12, plank 30s" is a circuit note.
  if (!d.split(/[,;|]/).every(function (t) { return !t.trim() || /^\s*(\d|bw\b|\+|×)/i.test(t); })) return 'unknown';
  if (/\d\s*s(ec(ond)?s?)?\b/i.test(d)) return 'hold';
  if (/×|\+\s*\d|\d\s*(lbs?|kg|#)/i.test(d)) return 'unknown';
  const nums = (d.match(/\d+(\.\d+)?/g) || []).map(Number);
  if (nums.length && nums.every((n) => n <= 30 && n === Math.floor(n))) return 'bw';
  return 'unknown';
}

function parseItem(item, map, opts) {
  const norm = normalize(item.name, map);
  if (norm.kind === 'unknown') { const k = inferKind(item.detail); if (k !== 'unknown') { norm.kind = k; norm.inferred = true; } }
  const out = { exercise: norm.key, label: norm.label, kind: norm.kind, raw: item.detail, inferred: !!norm.inferred };
  if (norm.kind === 'warmup') { out.sets = []; out.unparsed = []; return out; }
  if (norm.kind === 'climb' || /\bV\d|5\.\d/.test(item.name)) { out.kind = 'climb'; out.ascents = parseAscents(item.detail || '', item.name, opts); out.sets = []; return out; }
  if (norm.kind === 'misc' && norm.key === 'critical-force') {
    const m = /(\d+(?:\.\d+)?)\s*lb/.exec(item.detail || '');
    out.sets = m ? [{ cf: +m[1], side: norm.side }] : []; out.unparsed = m ? [] : [item.detail]; return out;
  }
  const r = parseSets(item.detail, norm.kind === 'unknown' ? { kind: 'load' } : norm);
  out.sets = r.sets; out.unparsed = r.unparsed;
  return out;
}

function e1rm(set, kind) {
  if (!set || set.reps == null || set.reps < 1) return null;
  const r = Math.floor(set.reps); // partial reps (2.5) don't count
  if (kind === 'bw') { if (!set.added) return null; const tot = BW + set.added; return tot * (1 + (r > 1 ? r / 30 : 0)) - BW; }
  if (!set.weight) return null;
  return set.weight * (1 + (r > 1 ? r / 30 : 0));
}


  // ---------- browser API ----------
  const UNIT_KIND = { load: 1, bw: 1, hold: 1, stage: 1, unknown: 1 };
  const ROPED = ['rope', 'crack', 'outdoor'];
  function ctx(tags) { return { roped: (tags || []).some(function (t) { return ROPED.indexOf(t) >= 0; }) }; }
  // tags (optional): the day's tags, so "10 onsight" on a rope day reads as 5.10.
  function parse(item, tags) {
    const opts = ctx(tags);
    const p = parseItem(item, MAP, opts);
    // Lines named loosely ("Evening bouldering", "Routes w Sam") but holding grades count as climbing.
    if ((p.kind === 'unknown' || p.kind === 'bw') && p.inferred !== false && (/\bV\d|\b5\.\d|\b1[0-5][a-d]\b/i.test(item.detail || ''))) {
      const asc = ascentsInLine(item.detail || '', opts);
      if (asc.length) { p.kind = 'climb'; p.ascents = asc; p.sets = []; p.unparsed = []; }
    }
    return p;
  }

  // ---------- how a log line reads, for the live preview in the log form ----------
  function groupSets(sets, kind) {
    const out = [];
    sets.forEach(function (x) {
      let t;
      if (x.mins != null) t = x.mins + ' min'; else if (x.miles != null) t = x.miles + ' mi'; else if (x.feet != null) t = x.feet + ' ft';
      else if (kind === 'hold') t = (x.secs ? x.secs + 's' : 'hang') + (x.added ? ' +' + x.added : x.added === 0 ? ' BW' : '');
      else if (kind === 'stage') t = (x.stage ? STAGE_LABEL[x.stage] + ' ' : '') + (x.secs ? x.secs + 's' : '');
      else if (kind === 'bw' && !x.added && x.reps != null) t = x.reps + ' reps';
      else t = fmtSet(x, kind === 'unknown' ? 'load' : kind);
      const last = out[out.length - 1];
      if (last && last.t === t) last.n++; else out.push({ t: t, n: 1 });
    });
    return out.map(function (g) { return g.n > 1 ? g.n + ' × ' + g.t : g.t; }).join(', ');
  }
  const STYLE_WORD = { flash: 'flash', onsight: 'onsight', send: 'sent', attempt: 'not sent', 'tr-or-fall': 'fell' };
  function fmtAscents(list) {
    return list.map(function (a) { return a.grade + ' ' + STYLE_WORD[a.style] + (a.tries ? ' (' + a.tries + ')' : '') + (a.pitches ? ' · ' + a.pitches + 'p' : ''); }).join(', ');
  }
  // One row per log line: { status: 'ok' | 'partial' | 'skip' | 'note', label, text, key }
  function describe(item, tags) {
    const p = parse(item, tags);
    if (p.kind === 'warmup') return { status: 'skip', label: 'Warm-up', text: 'kept with the day, not tracked as an exercise' };
    if (p.kind === 'climb') {
      return p.ascents && p.ascents.length ? { status: 'ok', label: p.ascents.length + (p.ascents.length === 1 ? ' climb' : ' climbs'), text: fmtAscents(p.ascents), climb: true }
        : { status: 'partial', label: p.label, text: 'no grades found. Write them like “11c send”, “V5 flash”, “12a one fall”' };
    }
    const sets = p.sets || [], bad = (p.unparsed || []).filter(Boolean);
    if (p.kind === 'cardio' || p.kind === 'misc') {
      return { status: sets.length || !item.detail ? 'ok' : 'partial', label: p.label, text: sets.length ? groupSets(sets, p.kind) : (item.detail ? 'kept as written' : 'logged') };
    }
    if (!sets.length && !bad.length) return { status: 'note', label: p.label, text: 'no sets yet', key: p.exercise };
    if (!sets.length) return { status: 'partial', label: p.label, text: 'couldn\u2019t read “' + bad.join(', ') + '”', key: p.exercise };
    const kindNote = p.inferred ? (p.kind === 'hold' ? ' (timed hold)' : p.kind === 'bw' ? ' (reps)' : '') : '';
    return { status: bad.length ? 'partial' : 'ok', label: p.label + kindNote, key: p.exercise,
      text: groupSets(sets, p.kind) + (bad.length ? ' · skipped “' + bad.join(', ') + '”' : '') };
  }
  // A note line that is really a list of climbs ("11a, 11c send, 12a one fall").
  function describeNote(line, tags) {
    const asc = ascentsInLine(line, ctx(tags));
    if (asc.length) return { status: 'ok', label: asc.length + (asc.length === 1 ? ' climb' : ' climbs'), text: fmtAscents(asc), climb: true };
    return { status: 'note', label: 'Note', text: line.length > 60 ? line.slice(0, 57) + '…' : line };
  }
  function rank(s, kind) {
    if (kind === 'stage') return (STAGE_RANK[s.stage] || 0) * 1000 + (s.secs || 0);
    if (kind === 'hold') return (s.added || 0) * 100 + (s.secs || 0);
    const v = e1rm(s, kind === 'unknown' ? 'load' : kind);
    if (v != null) return v;
    if (kind === 'bw' && s.reps) return s.reps / 1000;
    if (s.weight) return s.weight / 1000;
    return null;
  }
  const STAGE_LABEL = { tuck: 'tuck', 'adv-tuck': 'advanced tuck', 'one-leg-half': 'one leg out', 'one-leg': 'one leg out', straddle: 'straddle', full: 'full' };
  function fmtSet(s, kind) {
    if (!s) return '';
    if (kind === 'stage') return (STAGE_LABEL[s.stage] || 'hold') + (s.secs ? ' ' + s.secs + 's' : '');
    if (kind === 'hold') return (s.added ? '+' + s.added + ' ' : '') + (s.secs ? s.secs + 's' : '');
    const w = s.added ? '+' + s.added : (s.weight ? s.weight + (s.perHand ? 's' : '') : (kind === 'bw' ? 'BW' : '?'));
    return w + (s.reps != null ? '×' + s.reps : '');
  }

  // index: key -> {key, label, kind, names:Set, sessions:[{date, detail, sets, top, value, win}] newest first}
  function buildIndex(days) {
    const idx = {};
    days.forEach(function (d) {
      (d.items || []).forEach(function (it) {
        const p = parse(it, d.tags);
        if (!UNIT_KIND[p.kind]) return;
        const e = idx[p.exercise] || (idx[p.exercise] = { key: p.exercise, label: p.label, kind: p.kind === 'unknown' ? 'load' : p.kind, names: {}, sessions: [] });
        e.names[it.name.toLowerCase()] = (e.names[it.name.toLowerCase()] || 0) + 1;
        let ses = e.sessions.find(function (x) { return x.date === d.date; });
        if (!ses) { ses = { date: d.date, details: [], sets: [], win: d.win || '' }; e.sessions.push(ses); }
        ses.details.push(it.detail || '');
        Array.prototype.push.apply(ses.sets, p.sets || []);
      });
    });
    Object.keys(idx).forEach(function (k) {
      const e = idx[k];
      // The name to type next time: the one used most, shortest on ties, as long as it still maps here.
      e.name = Object.keys(e.names).filter(function (n) { return n.length <= 40 && normalize(n, MAP).key === k; })
        .sort(function (a, b) { return e.names[b] - e.names[a] || a.length - b.length; })[0] || e.label.replace(/\s*\(.*?\)/g, '');
      e.name = e.name.charAt(0).toUpperCase() + e.name.slice(1);
      e.sessions.sort(function (a, b) { return a.date < b.date ? 1 : -1; });
      e.sessions.forEach(function (s) {
        let best = -1; s.top = null;
        s.sets.forEach(function (x) { const v = rank(x, e.kind); if (v != null && v > best) { best = v; s.top = x; } });
        s.value = s.top && e.kind !== 'stage' && e.kind !== 'hold' ? e1rm(s.top, e.kind === 'unknown' ? 'load' : e.kind) : null;
        if (s.value != null) s.value = Math.round(s.value);
      });
    });
    return idx;
  }

  function lookup(idx, name) {
    const n = normalize(name, MAP);
    return idx[n.key] || null;
  }

  // Search: every word must start a word in the label or any logged name.
  function search(idx, q) {
    const words = String(q || '').toLowerCase().split(/[\s,]+/).filter(Boolean);
    const list = Object.keys(idx).map(function (k) { return idx[k]; });
    const hit = !words.length ? list : list.filter(function (e) {
      const hay = (e.label + ' ' + Object.keys(e.names).join(' ')).toLowerCase().replace(/[^a-z0-9+ ]+/g, ' ');
      return words.every(function (w) { return new RegExp('(^|\\s)' + w.replace(/[^a-z0-9]/g, '\\$&')).test(hay); });
    });
    return hit.sort(function (a, b) {
      if (!words.length) return a.sessions[0].date < b.sessions[0].date ? 1 : -1;
      return b.sessions.length - a.sessions.length;
    });
  }

  function round(w) { const step = w >= 50 ? 5 : 2.5; return Math.max(step, Math.round(w / step) * step); }
  // "Pick up where you left off": based on the last session and how long ago it was.
  function suggest(e, todayIso, diffDays) {
    const last = e.sessions[0]; if (!last) return null;
    const gap = diffDays(todayIso, last.date);
    // Working load = heaviest set of 3+ reps; a max-test single isn't something to train at.
    let t = null, best = -1;
    last.sets.forEach(function (x) { if (x.reps != null && Math.floor(x.reps) >= 3) { const v = rank(x, e.kind); if (v != null && v > best) { best = v; t = x; } } });
    if (!t) t = last.top;
    if (!t) return { gap: gap, text: 'Repeat what you did last time.' };
    if (e.kind === 'stage') return { gap: gap, text: gap > 21 ? 'Rebuild at ' + fmtSet(t, 'stage') + ' before progressing.' : 'Once 5 holds of 10s feel solid, try the next stage.' };
    if (e.kind === 'hold') return { gap: gap, text: gap > 28 ? 'Start a step lighter than ' + fmtSet(t, 'hold') + ' and build back.' : 'Same as last time; add 2.5 lb only if every hang felt solid.' };
    const reps = t.reps ? Math.floor(t.reps) : 8;
    if (e.kind === 'bw' && !t.added) return { gap: gap, text: gap > 21 ? 'Start around ' + Math.max(1, reps - 2) + ' reps per set.' : 'Aim for ' + (reps + 1) + ' reps, or add a little weight.' };
    const base = t.added != null && e.kind === 'bw' ? t.added : t.weight;
    if (!base) return { gap: gap, text: 'Repeat what you did last time.' };
    const pre = e.kind === 'bw' ? '+' : '';
    if (gap > 21) return { gap: gap, text: 'It has been ' + Math.round(gap / 7) + ' weeks. Start around ' + pre + round(base * 0.9) + '×' + reps + ' and build back up.' };
    return { gap: gap, text: 'Pick up at ' + pre + base + '×' + reps + '. If it moves well, try ' + pre + round(base + (base >= 50 ? 5 : 2.5)) + '.' };
  }

  // Grades: V0..V17 and 5.6..5.15d to one comparable number.
  function gradeRank(g) {
    let m = /^V(\d+)(\+)?/i.exec(g); if (m) return +m[1] * 10 + (m[2] ? 5 : 0);
    m = /^5\.(\d+)([a-d])?([+-])?/i.exec(g); if (m) return +m[1] * 10 + (m[2] ? ' abcd'.indexOf(m[2].toLowerCase()) * 2 : 3);
    return -1;
  }
  function ascents(days) {
    const out = [];
    days.forEach(function (d) {
      const lines = (d.items || []).map(function (it) { const p = parse(it, d.tags); return p.kind === 'climb' ? { name: it.name, list: p.ascents || [] } : null; })
        .concat((d.notes || []).map(function (n) { return { name: '', list: ascentsInLine(n, ctx(d.tags)) }; }));
      lines.forEach(function (it) {
        if (!it || !it.list.length) return;
        const board = /board|TB\d|kilter|tension/i.test(it.name) || (d.tags.indexOf('board') >= 0 && d.tags.indexOf('boulder') < 0 && d.tags.indexOf('outdoor') < 0);
        it.list.forEach(function (a) {
          const rope = /^5\./.test(a.grade);
          const where = d.tags.indexOf('outdoor') >= 0 ? 'outdoor' : 'gym';
          const cat = rope ? 'route-' + where : (board ? 'board' : 'boulder-' + where);
          out.push({ date: d.date, grade: a.grade, style: a.style, tries: a.tries, cat: cat, rank: gradeRank(a.grade), title: d.title });
        });
      });
    });
    return out;
  }

  window.Lifts = { parse: parse, describe: describe, describeNote: describeNote, buildIndex: buildIndex, lookup: lookup, search: search, suggest: suggest, fmtSet: fmtSet,
    e1rm: e1rm, ascents: ascents, gradeRank: gradeRank, STAGE_RANK: STAGE_RANK, STAGE_LABEL: STAGE_LABEL, normalize: function (n) { return normalize(n, MAP); } };
})();
