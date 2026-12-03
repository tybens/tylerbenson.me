// The back of the business card: projects. Five ways to turn the card over.
//   dogear – ride into the folded corner and the card rolls over
//   link   – a "projects ↻" link on the card; the card hops and turns like a tossed coin
//   bifold – the card is a folded card; stop to read and it opens like a book
//   around – ride around to the far side and the card tumbles over to face you
//   drag   – grab the card (mouse or finger): a rigid body you can lift, swing, flip and toss
import { THREE, CARD, CARD_TINT, makeCardTexture, paperCanvas } from './common.js';

export const PROJECTS = [
  { label: 'calendar', name: 'Training calendar', blurb: 'my training plan, live', url: '/sandbox/calendar/' },
  { label: 'sartorial', name: 'Habitat Sartorial', blurb: 'a shop for a clothing nonprofit', url: 'https://www.habitatsartorial.org' },
  { label: 'spacetiger', name: 'SpaceTiger', blurb: 'yelp for unofficial campus spaces', url: 'https://github.com/tybens/SpaceTiger' },
  { label: 'chandler', name: "Chandler's favorite album", blurb: 'chandler bing holds your album', url: 'https://www.chandlersfavoritealbum.com' },
  { label: 'raids', name: 'Lonely raids', blurb: 'raid lonely twitch streamers', url: 'https://github.com/tybens/lonelyraids-react' },
  { label: 'lamp', name: 'Teagan lamp', blurb: "turn off my friend's desk lamp", url: 'https://teaganlamp.com' },
];
export const MODES = {
  dogear: { name: 'Dog-ear', blurb: 'One corner of the card is folded over. Ride into it and the card rolls over onto its back. Ride into the corner again to roll it back.' },
  link: { name: 'Coin toss', blurb: 'A small "projects ↻" link sits on the card. Click or tap it and the card hops up and turns over like a tossed coin.' },
  bifold: { name: 'Folded card', blurb: 'The business card is the cover of a folded card. Stop to read it and it opens like a book onto a two-page spread. Ride away and it closes.' },
  around: { name: 'Ride around', blurb: 'The card shows whichever side you are on. Ride around to the lamp side and it tumbles over to face you with your projects.' },
  drag: { name: 'Turn by hand', blurb: 'The card is a real rigid body. Grab any point with the mouse or a finger and it lifts from there, swings and turns like a card would. Pull an edge over to flip it, or let go mid-swing to toss it.' },
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const INK = '#262522', SOFT = '#6f6b63', MID = '#57544d';

function spacer(g) {
  return (txt, font, sp, x, y, color, align = 'left') => {
    g.font = font; g.fillStyle = color;
    if ('letterSpacing' in g) g.letterSpacing = sp + 'px';
    g.textAlign = align; g.textBaseline = 'alphabetic';
    g.save(); g.globalAlpha = 0.5; g.fillStyle = '#ffffff'; g.fillText(txt, x, y + 2); g.restore();
    g.fillText(txt, x, y);
    const m = g.measureText(txt).width;
    if ('letterSpacing' in g) g.letterSpacing = '0px';
    return m;
  };
}

// a folded-over corner: the corner is missing and the flap lies on the card
function dogEar(g, w, h, corner, s = 150) {
  const X = (x) => (corner === 'br' ? x : w - x);
  g.save();
  g.fillStyle = '#e4e0d8';
  g.beginPath(); g.moveTo(X(w - s), h); g.lineTo(X(w), h); g.lineTo(X(w), h - s); g.closePath(); g.fill();
  g.shadowColor = 'rgba(40,35,25,.28)'; g.shadowBlur = 22; g.shadowOffsetX = corner === 'br' ? -6 : 6; g.shadowOffsetY = -6;
  const gr = g.createLinearGradient(X(w - s / 2), h - s / 2, X(w - s), h - s);
  gr.addColorStop(0, '#f2efe8'); gr.addColorStop(1, '#fdfcf9');
  g.fillStyle = gr;
  g.beginPath(); g.moveTo(X(w - s), h); g.lineTo(X(w), h - s); g.lineTo(X(w - s), h - s); g.closePath(); g.fill();
  g.restore();
  g.strokeStyle = 'rgba(40,35,25,.12)'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(X(w - s), h); g.lineTo(X(w), h - s); g.stroke();
}

async function backTexture({ w = 1750, h = 1000, header = 'SELECTED WORK', action = null, dog = null, page = 'list' } = {}) {
  const c = paperCanvas({ size: 1024, base: [251, 250, 247], noise: 6, fibers: 160, blotch: 8 });
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d'); g.drawImage(c, 0, 0, w, h);
  const sp = spacer(g), links = [], L = 150;
  if (page === 'intro') {
    // left page of the folded card
    sp('Selected work', '500 92px "Cormorant Garamond", Georgia, serif', 3, L, 400, INK);
    g.fillStyle = SOFT; g.fillRect(L + 2, 450, 90, 2);
    sp('A few things I have built,', 'italic 400 54px "Cormorant Garamond", Georgia, serif', 1, L, 560, MID);
    sp('mostly for friends.', 'italic 400 54px "Cormorant Garamond", Georgia, serif', 1, L, 630, MID);
  } else {
    sp(header, '400 26px "Inter", Helvetica, sans-serif', 6, L, 170, SOFT);
    if (action) {
      const aw = sp(action.text, '400 26px "Inter", Helvetica, sans-serif', 6, w - L, 170, SOFT, 'right');
      links.push({ action: action.fn, x0: w - L - aw - 14, x1: w - L + 14, y0: 125, y1: 192 });
    }
    PROJECTS.forEach((p, i) => {
      const x = i % 2 ? 950 : L, y = 330 + Math.floor(i / 2) * 210;
      const a = sp(p.name, '500 56px "Cormorant Garamond", Georgia, serif', 1, x, y, INK);
      const b = sp(p.blurb, 'italic 400 38px "Cormorant Garamond", Georgia, serif', 0.5, x, y + 54, MID);
      links.push({ url: p.url, x0: x - 12, x1: x + Math.max(a, b) + 12, y0: y - 56, y1: y + 74 });
    });
  }
  if (dog) dogEar(g, w, h, dog);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 16;
  return { tex, links, w, h };
}

function face(geo, tex) {
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 1, color: CARD_TINT }));
  m.rotation.set(-Math.PI / 2, 0, Math.PI); m.receiveShadow = true; return m;
}

// ------------------------------------------------------------------ the card
export async function buildFlipCard({ width = 2.45, mode = 'link' } = {}) {
  const t = 0.025, ctl = { flip: () => {} };
  const frontDeco = ({ g, w, h, links, spaced, L, soft }) => {
    if (mode === 'link') {
      const aw = spaced('PROJECTS ↻', '400 26px "Inter", Helvetica, sans-serif', 6, L, 170, soft);
      links.push({ action: () => ctl.flip(), x0: L - 14, x1: L + aw + 14, y0: 125, y1: 192 });
    }
    if (mode === 'dogear') dogEar(g, w, h, 'br');
    // a quiet pencil-weight nudge in the corner: the card can be turned over by hand
    if (mode === 'drag') {
      g.save(); g.globalAlpha = 0.55; const fw = spaced('flip me ↷', 'italic 400 36px "Cormorant Garamond", Georgia, serif', 1, w - L, h - 62, soft, 'right'); g.restore();
      links.push({ action: () => ctl.flip(), x0: w - L - fw - 20, x1: w - L + 20, y0: h - 110, y1: h - 40 });
    }
  };
  const front = await makeCardTexture({ decorate: frontDeco });
  const height = width * (front.h / front.w);
  const geo = new THREE.PlaneGeometry(width, height);
  const edge = new THREE.MeshStandardMaterial({ color: 0xf3f1ec, roughness: 1 });
  const group = new THREE.Group(), pivot = new THREE.Group(); pivot.rotation.order = 'YXZ'; group.add(pivot);
  const surfaces = [], solids = [];
  let cover = null;

  if (mode === 'bifold') {
    const tb = t * 0.55, tc = t * 0.45;
    const base = new THREE.Mesh(new THREE.BoxGeometry(width, tb, height), edge); base.position.y = tb / 2 + 0.002; base.castShadow = base.receiveShadow = true;
    const right = await backTexture({});
    const inner = face(geo, right.tex); inner.position.y = tb + 0.003;
    group.add(base, inner);
    cover = new THREE.Group(); cover.position.set(width / 2, tb + 0.002, 0); group.add(cover);
    const cb = new THREE.Mesh(new THREE.BoxGeometry(width, tc, height), edge); cb.position.set(-width / 2, tc / 2, 0); cb.castShadow = cb.receiveShadow = true;
    const cf = face(geo, front.tex); cf.position.set(-width / 2, tc + 0.001, 0);
    const left = await backTexture({ page: 'intro' });
    const holder = new THREE.Group(); holder.rotation.z = Math.PI;
    const under = face(geo, left.tex); under.position.set(width / 2, 0.001, 0); holder.add(under);
    cover.add(cb, cf, holder);
    surfaces.push({ mesh: cf, links: front.links, w: front.w, h: front.h, side: 0 }, { mesh: inner, links: right.links, w: right.w, h: right.h, side: 1 });
    solids.push(base, cb);
  } else {
    pivot.position.y = t / 2 + 0.002;
    const body = new THREE.Mesh(new THREE.BoxGeometry(width, t, height), edge); body.castShadow = body.receiveShadow = true;
    const f = face(geo, front.tex); f.position.y = t / 2 + 0.001;
    const back = await backTexture({
      dog: mode === 'dogear' ? 'bl' : null,
      action: mode === 'link' ? { text: '↺ CARD', fn: () => ctl.flip() } : mode === 'drag' ? { text: 'FLIP ME ↷', fn: () => ctl.flip() } : null,
    });
    const holder = new THREE.Group();
    if (mode === 'link' || mode === 'around' || mode === 'drag') holder.rotation.x = Math.PI; else holder.rotation.z = Math.PI;
    const b = face(geo, back.tex); b.position.y = t / 2 + 0.001; holder.add(b);
    pivot.add(body, f, holder);
    surfaces.push({ mesh: f, links: front.links, w: front.w, h: front.h, side: 0 }, { mesh: b, links: back.links, w: back.w, h: back.h, side: 1 });
    solids.push(body);
  }
  group.userData = { width, height, t, mode, pivot, cover, surfaces, solids, ctl, faceMesh: surfaces[0].mesh, links: front.links, w: front.w, h: front.h };
  return group;
}

// ------------------------------------------------------------------ turn by hand: a real rigid body
// The card is a thin box with mass. Grabbing it attaches a spring to the exact point you touched,
// so it lifts from there, hangs and swings under gravity, and turns the way a real card would when
// you pull a corner. Its eight corners collide with the ground (bounce + friction). Let go mid-swing
// and it flies, tumbles and lands; once it settles it slides back into its spot.
function cardBody({ pivot, W, D, t, flipped }) {
  const V = () => new THREE.Vector3();
  const rest = t / 2 + 0.002, home = new THREE.Vector3(0, rest, 0);
  const qFront = new THREE.Quaternion(), qBack = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI);
  const b = { pos: home.clone(), v: V(), q: (flipped ? qBack : qFront).clone(), w: V(), phase: 'rest', still: 0, freeT: 0, grab: null, homeA: null };
  const I = [(t * t + D * D) / 12, (W * W + D * D) / 12, (W * W + t * t) / 12];
  const corners = [];
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) corners.push(new THREE.Vector3((x * W) / 2, (y * t) / 2, (z * D) / 2));
  const G = 7, m3 = new THREE.Matrix3(), R = new THREE.Matrix4(), tmp = V(), r = V(), vp = V(), n = new THREE.Vector3(0, 1, 0);
  const iw = (vec) => { // world inverse inertia × vec
    R.makeRotationFromQuaternion(b.q); m3.setFromMatrix4(R);
    vec.applyMatrix3(m3.clone().transpose()); vec.set(vec.x / I[0], vec.y / I[1], vec.z / I[2]); return vec.applyMatrix3(m3);
  };
  const pointVel = (rr, out) => out.copy(b.w).cross(rr).add(b.v);
  const impulse = (rr, J) => { b.v.add(J); b.w.add(iw(tmp.copy(rr).cross(J))); };
  const effMass = (rr, dir) => { const a = iw(tmp.copy(rr).cross(dir)).cross(rr); return 1 / (1 + dir.dot(a)); };
  const up = () => new THREE.Vector3(0, 1, 0).applyQuaternion(b.q);

  const step = (h) => {
    b.v.y -= G * h;
    if (b.grab) { // spring from the grabbed point to the pointer
      const g = b.grab; r.copy(g.local).applyQuaternion(b.q);
      const p = tmp.copy(r).add(b.pos); const F = V().subVectors(g.target, p).multiplyScalar(140);
      pointVel(r, vp); F.addScaledVector(vp, -11);
      const J = F.multiplyScalar(h); if (J.length() > 45 * h) J.setLength(45 * h);
      impulse(r, J);
    }
    b.v.multiplyScalar(Math.exp(-h * 0.7)); b.w.multiplyScalar(Math.exp(-h * 1.4)); // air drag on paper
    // ground contacts at the corners: a few relaxation passes of normal + friction impulses
    let deepest = 0, touching = false;
    for (let it = 0; it < 3; it++) for (const c of corners) {
      r.copy(c).applyQuaternion(b.q); const py = b.pos.y + r.y; if (py > 0.002) continue;
      touching = true; deepest = Math.max(deepest, -py);
      pointVel(r, vp); if (vp.y >= 0) continue;
      const e = vp.y < -0.6 ? 0.28 : 0;
      const jn = -(1 + e) * vp.y * effMass(r, n) * 0.5;
      impulse(r, V().set(0, jn, 0));
      pointVel(r, vp); const vt = V().set(vp.x, 0, vp.z), sp = vt.length();
      if (sp > 1e-5) { const dir = vt.divideScalar(sp), jt = Math.min(sp * effMass(r, dir) * 0.5, 0.7 * jn); impulse(r, dir.multiplyScalar(-jt)); }
    }
    b.pos.y += deepest * 0.8;
    b.pos.addScaledVector(b.v, h);
    const wq = new THREE.Quaternion(b.w.x * h * 0.5, b.w.y * h * 0.5, b.w.z * h * 0.5, 0).multiply(b.q);
    b.q.set(b.q.x + wq.x, b.q.y + wq.y, b.q.z + wq.z, b.q.w + wq.w).normalize();
    // keep it near its spot (and clear of the lamp): outward motion gets soaked up past ~0.9 from home
    const hr = Math.hypot(b.pos.x, b.pos.z);
    if (hr > 0.9) { const nx = b.pos.x / hr, nz = b.pos.z / hr, out = b.v.x * nx + b.v.z * nz; if (out > 0) { const k = out * (1 - Math.exp(-h * 6 * (hr - 0.9) * 4)); b.v.x -= nx * k; b.v.z -= nz * k; } }
    if (hr > 1.5) { b.pos.x *= 1.5 / hr; b.pos.z *= 1.5 / hr; }
    return touching;
  };

  const goHome = () => {
    const to = up().y >= 0 ? qFront : qBack;
    const ang = 2 * Math.acos(Math.min(1, Math.abs(b.q.dot(to))));
    b.homeA = { p0: b.pos.clone(), q0: b.q.clone(), to, k: 0, dur: clamp(0.35 + ang * 0.35 + b.pos.distanceTo(home) * 0.4, 0.35, 1.1) };
    b.phase = 'home';
  };
  return {
    b,
    grab(localPoint, target) { b.grab = { local: localPoint.clone(), target: target.clone() }; b.phase = 'held'; b.homeA = null; },
    move(target) { if (b.grab) b.grab.target.copy(target); },
    // a flick from underneath the near edge: up and over, then physics takes it from there
    toss() { b.grab = null; b.phase = 'free'; b.freeT = 0; b.still = 0; b.homeA = null; b.v.set(0, 3.2, 0.25); b.w.set(up().y >= 0 ? -6.1 : 6.1, 0, 0); },
    release() { b.grab = null; b.phase = 'free'; b.freeT = 0; b.still = 0; const hv = Math.hypot(b.v.x, b.v.z); if (hv > 1.6) { b.v.x *= 1.6 / hv; b.v.z *= 1.6 / hv; } },
    side: () => (up().y >= 0 ? 0 : 1),
    update(dt) {
      if (b.phase === 'rest') return;
      if (b.phase === 'home') {
        const A = b.homeA; A.k = Math.min(1, A.k + dt / A.dur); const e = ease(A.k);
        b.pos.lerpVectors(A.p0, home, e); b.q.slerpQuaternions(A.q0, A.to, e);
        if (A.k >= 1) { b.phase = 'rest'; b.v.set(0, 0, 0); b.w.set(0, 0, 0); }
      } else {
        const n = Math.ceil(Math.min(dt, 1 / 20) / (1 / 240)), h = Math.min(dt, 1 / 20) / n;
        let touching = false;
        for (let i = 0; i < n; i++) touching = step(h) || touching;
        if (b.phase === 'free') {
          b.freeT += dt;
          b.still = touching && b.v.length() < 0.08 && b.w.length() < 0.3 ? b.still + dt : 0;
          if (b.still > 0.3 || b.freeT > 4) goHome();
        }
      }
      pivot.position.copy(b.pos); pivot.quaternion.copy(b.q);
    },
  };
}

// ------------------------------------------------------------------ behaviour
export function flipController({ card, renderer, camera, readCfg, platforms, getRider, getRide, flipped = false }) {
  const U = card.userData, { mode, width: W, height: D, t, pivot, cover, surfaces, solids } = U;
  const th = card.rotation.y, cs = Math.cos(th), sn = Math.sin(th);
  const toLocal = (p) => ({ v: (p.x - card.position.x) * cs - (p.z - card.position.z) * sn, u: (p.x - card.position.x) * sn + (p.z - card.position.z) * cs });
  const center0 = readCfg.center.clone(), w0 = readCfg.w, front0 = readCfg.front;
  const pitch0 = readCfg.pitch, pitchP0 = readCfg.pitchPortrait ?? pitch0, fill0 = readCfg.fill, fillP0 = readCfg.fillPortrait ?? fill0; let camK = 0;
  readCfg.zone = center0;
  const P0 = platforms[0], P1 = { x: 0, z: 0, yaw: th, w: W, d: D, h: t * 0.45, active: false };
  if (mode === 'bifold') { platforms.push(P1); const ox = W; P1.x = card.position.x + ox * cs; P1.z = card.position.z - ox * sn; }

  let a = flipped ? Math.PI : 0, anim = null, back = flipped, drag = null, dwell = 0, armed = true;
  const body = mode === 'drag' ? cardBody({ pivot, W, D, t, flipped }) : null;
  const busy = () => anim || drag || (body && body.b.phase !== 'rest');
  if (body) { pivot.position.copy(body.b.pos); pivot.quaternion.copy(body.b.q); }
  if (body && new URLSearchParams(location.search).has('debug')) window.__body = body;
  const go = (to, dur = 1.0) => { anim = { from: a, to, p: 0, dur }; };
  if (new URLSearchParams(location.search).has('debug')) window.__card = U.ctl;
  const popRider = () => { // the card leaving from under the trike pops it up
    const rd = getRide(), rp = toLocal(getRider().position);
    if (rd.physics && !rd.air && Math.abs(rp.v) < W / 2 && Math.abs(rp.u) < D / 2) { rd.air = true; rd.airT = 0; rd.vy = 1.3; }
  };
  U.ctl.flip = () => { if (body) { if (body.b.phase === 'rest') { turned = true; popRider(); body.toss(); } return; } if (busy()) return; back = !back; go(back ? Math.PI : 0, mode === 'link' ? 1.15 : 1.0); };

  // links: raycast the faces; only the side facing up is live
  const ray = new THREE.Raycaster(), v2 = new THREE.Vector2();
  const visibleSide = () => (body ? body.side() : Math.cos(a) > 0 ? 0 : 1);
  const pick = (cx, cy) => {
    const r = renderer.domElement.getBoundingClientRect();
    v2.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(v2, camera);
    return ray.intersectObjects([...surfaces.map((s) => s.mesh), ...solids], false)[0] || null;
  };
  const linkAt = (cx, cy) => {
    if (busy()) return null;
    const i = pick(cx, cy); if (!i) return null;
    const s = surfaces.find((q) => q.mesh === i.object); if (!s) return null;
    if (mode === 'bifold' ? (s.side === 1) !== back : s.side !== visibleSide()) return null;
    const px = i.uv.x * s.w, py = (1 - i.uv.y) * s.h;
    const l = s.links.find((q) => px > q.x0 && px < q.x1 && py > q.y0 && py < q.y1);
    return l ? { s, l } : null;
  };
  surfaces.forEach((s) => { const cv = s.mesh.material.map.image; s.g = cv.getContext('2d'); s.clean = s.g.getImageData(0, 0, cv.width, cv.height); });
  let hov = null;
  const mark = (h) => {
    if ((h && h.l) === (hov && hov.l)) return;
    if (hov) { hov.s.g.putImageData(hov.s.clean, 0, 0); hov.s.mesh.material.map.needsUpdate = true; }
    hov = h;
    if (h) { const { l, s } = h; s.g.fillStyle = 'rgba(38,37,34,.75)'; s.g.fillRect(l.x0 + 10, l.y1 - 6, l.x1 - l.x0 - 20, 2.5); s.mesh.material.map.needsUpdate = true; }
  };
  const el = renderer.domElement;
  el.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' || drag) return; const h = linkAt(e.clientX, e.clientY); el.style.cursor = h ? 'pointer' : mode === 'drag' && readK > 0.5 && pick(e.clientX, e.clientY) ? 'grab' : ''; mark(h); });
  const tap = (cx, cy) => {
    const h = linkAt(cx, cy); if (!h) return;
    if (h.l.action) { mark(null); h.l.action(); return; }
    const u = h.l.url; window.open(u, u.startsWith('mailto') || u.startsWith('/') ? '_self' : '_blank');
  };

  // drag: grab the card and turn it (intercepts the joystick while held)
  let readK = 0;
  const hint = document.createElement('div'); hint.textContent = mode === 'drag' ? 'grab the card — pull an edge over to flip it, or toss it' : '';
  Object.assign(hint.style, { position: 'fixed', left: 0, right: 0, bottom: '54px', textAlign: 'center', font: 'italic 16px "Cormorant Garamond",Georgia,serif', color: 'rgba(50,48,44,.6)', opacity: 0, transition: 'opacity .6s', pointerEvents: 'none', zIndex: 5 });
  document.body.appendChild(hint);
  let turned = false;
  if (mode === 'drag') {
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hitW = new THREE.Vector3();
    const ptr = (cx, cy) => { const r = el.getBoundingClientRect(); v2.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1); ray.setFromCamera(v2, camera); };
    // where the pointer ray crosses a horizontal plane `y` above the ground, in the card's own frame
    const aim = (y) => { ptr(drag.cx, drag.cy); plane.constant = -y; return ray.ray.intersectPlane(plane, hitW) ? card.worldToLocal(hitW.clone()) : null; };
    addEventListener('pointerdown', (e) => {
      if (e.target !== el || readK < 0.5 || anim || drag) return;
      const hit = pick(e.clientX, e.clientY); if (!hit) return;
      e.stopPropagation(); e.preventDefault();
      pivot.updateMatrixWorld(true);
      drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, cx: e.clientX, cy: e.clientY, moved: false, y: hit.point.y, held: 0,
        local: pivot.worldToLocal(hit.point.clone()), wasRest: body.b.phase === 'rest' };
      el.style.cursor = 'grabbing';
    }, true);
    addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      e.stopPropagation(); drag.cx = e.clientX; drag.cy = e.clientY;
      if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 6) {
        drag.moved = true; turned = true;
        popRider();
        const tg = aim(drag.y); if (tg) body.grab(drag.local, tg);
      }
    }, true);
    const up = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      e.stopPropagation(); el.style.cursor = '';
      const d = drag; drag = null;
      if (!d.moved) { if (d.wasRest) tap(e.clientX, e.clientY); return; }
      body.release();
    };
    addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true);
    // each frame: the held point follows the pointer, lifted a little off the table
    body.follow = (dt) => {
      if (!drag || !drag.moved) return;
      drag.held += dt;
      // the hand sits right above where you point. Lift follows a hinge arc over the far edge:
      // pull an edge across the card and it rises, stands up, and lays down on its other face
      const flat = aim(drag.y); if (!flat) return;
      if (!drag.start) { drag.start = flat.clone(); drag.hinge = clamp(2 * Math.hypot(drag.local.x, drag.local.z), 0.7, 1.5); }
      const pulled = Math.hypot(flat.x - drag.start.x, flat.z - drag.start.z), Hg = drag.hinge;
      const arc = Math.sqrt(Math.max(0, Hg * Hg - (pulled - Hg) ** 2));
      const tg = flat; tg.y = drag.y + Math.min(1.2, Math.max(0.25 * Math.min(1, drag.held / 0.2), arc));
      if (tg) body.move(tg);
    };
  }

  const update = (dt, k) => {
    readK = k;
    const rider = getRider(), ride = getRide(), L = toLocal(rider.position);
    if (anim) {
      anim.p = Math.min(1, anim.p + dt / anim.dur);
      a = anim.from + (anim.to - anim.from) * ease(anim.p);
      if (anim.p >= 1) { a = anim.to; anim = null; }
    }
    // triggers
    if (mode === 'dogear' && !anim) {
      const cx = back ? W / 2 : -W / 2, cz = -D / 2, d = Math.hypot(L.v - cx, L.u - cz);
      if (d < 0.32 && armed && !ride.air) { armed = false; back = !back; go(back ? Math.PI : 0, 1.1); ride.speed = -Math.abs(ride.speed) * 0.4 - 0.4; }
      if (d > 0.6) armed = true;
    }
    if (mode === 'around' && !anim) {
      const near = Math.abs(L.v) < W / 2 + 1.6;
      if (!back && near && L.u > D / 2 + 0.15) { back = true; go(Math.PI, 1.0); }
      if (back && near && L.u < -D / 2 - 0.15) { back = false; go(0, 1.0); }
    }
    if (mode === 'bifold') {
      const still = Math.abs(ride.speed) < 0.15;
      dwell = k > 0.8 && still ? dwell + dt : k > 0.8 ? Math.max(0, dwell - dt * 0.5) : 0;
      if (!back && !anim && dwell > 1.1) { back = true; go(Math.PI, 1.3); }
      if (back && !anim && k < 0.35) { back = false; go(0, 1.0); }
    }
    // pose
    const s = Math.abs(Math.sin(a)), p = anim ? anim.p : 0;
    if (body) {
      body.follow(dt); body.update(dt);
      // while the card is in your hand or in the air, ease the camera back and lower so you see it in 3D
      camK += ((body.b.phase === 'held' || body.b.phase === 'free' ? 1 : 0) - camK) * (1 - Math.exp(-dt * 3));
      readCfg.pitch = pitch0 + (Math.min(pitch0, 0.95) - pitch0) * camK; readCfg.pitchPortrait = pitchP0 + (Math.min(pitchP0, 0.95) - pitchP0) * camK;
      readCfg.fill = fill0 * (1 + 0.6 * camK); readCfg.fillPortrait = fillP0 * (1 + 0.6 * camK);
      readCfg.hold = camK > 0.02 ? Math.max(readK, camK) : 0; // hold the reading view while it's in the air
      const bp = body.b.pos; // and keep the card in frame wherever it goes
      readCfg.center.set(center0.x + (bp.x * cs + bp.z * sn) * camK, center0.y + bp.y * 0.6 * camK, center0.z + (-bp.x * sn + bp.z * cs) * camK);
      P0.active = body.b.phase === 'rest';
      if (body.b.phase === 'rest') back = body.side() === 1;
    } else if (mode === 'bifold') {
      cover.rotation.z = -a;
      const o = a / Math.PI; // 0 closed → 1 open: frame both pages
      readCfg.w = w0 * (1 + o); const sh = (W / 2) * o;
      readCfg.center.set(center0.x + sh * cs, center0.y, center0.z - sh * sn);
      P0.h = o > 0.5 ? t * 0.55 + 0.003 : t + 0.003; P1.active = o > 0.98;
    } else {
      const axis = mode === 'link' || mode === 'around' ? 'x' : 'z';
      if (mode === 'link') {
        pivot.rotation.x = a; pivot.rotation.y = anim ? Math.sin(p * Math.PI) * 0.5 * (back ? 1 : -1) : 0;
        pivot.position.y = t / 2 + 0.002 + s * (D / 2) + Math.sin(p * Math.PI) * 0.3;
      } else if (axis === 'x') {
        pivot.rotation.x = -a; pivot.position.y = t / 2 + 0.002 + s * (D / 2) + Math.sin(p * Math.PI) * 0.12;
      } else {
        pivot.rotation.z = -a; pivot.position.y = t / 2 + 0.002 + s * (W / 2) + (anim ? Math.sin(p * Math.PI) * 0.15 : 0) + (drag ? 0.06 : 0);
      }
      P0.active = s < 0.05 && !drag;
      if (mode === 'around') readCfg.front = back ? -front0 : front0;
    }
    hint.style.opacity = mode === 'drag' && k > 0.75 && !turned ? 1 : 0;
  };
  const sheetLinks = { 0: [...CARD.links], 1: PROJECTS.map((q) => ({ label: q.label, url: q.url })) };
  if (mode === 'drag') { sheetLinks[0].push({ label: 'flip me ↷', action: () => U.ctl.flip() }); sheetLinks[1].push({ label: 'flip me ↷', action: () => U.ctl.flip() }); }
  if (mode === 'link') { sheetLinks[0].push({ label: 'projects ↻', action: () => U.ctl.flip() }); sheetLinks[1].push({ label: '↺ card', action: () => U.ctl.flip() }); }
  return { update, tap, flip: () => U.ctl.flip(), links: () => sheetLinks[back ? 1 : 0] };
}
