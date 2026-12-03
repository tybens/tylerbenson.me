// Shared engine for the tylerbenson.me paper-world renditions.
// Everything here is rendition-agnostic: paper textures, the business card,
// the boy on a tricycle (with pedalling IK), the lamp, controls, physics, camera.
import * as THREE from 'three';

export { THREE };

export const CARD = {
  name: 'Tyler Benson',
  job: 'Software Engineer',
  org: 'Kikoff',
  place: 'San Francisco',
  links: [
    { label: 'github', text: 'github.com/tybens', url: 'https://github.com/tybens' },
    { label: 'linkedin', text: 'linkedin.com/in/tybens', url: 'https://www.linkedin.com/in/tybens/' },
    { label: 'email', text: 'tydbenson@gmail.com', url: 'mailto:tydbenson@gmail.com' },
  ],
};

const rand = (() => { let s = 1337; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export { clamp, lerp, smooth };

// ---------------------------------------------------------------- textures
export function paperCanvas({ size = 512, base = [250, 249, 246], noise = 9, fibers = 260, blotch = 18 } = {}) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d');
  g.fillStyle = `rgb(${base})`; g.fillRect(0, 0, size, size);
  // soft blotches (uneven pulp)
  for (let i = 0; i < blotch; i++) {
    const x = rand() * size, y = rand() * size, r = 30 + rand() * 90;
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    const d = rand() < 0.5 ? 0 : 255;
    grd.addColorStop(0, `rgba(${d},${d},${d},0.025)`); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // fibres
  g.lineWidth = 0.6;
  for (let i = 0; i < fibers; i++) {
    const x = rand() * size, y = rand() * size, a = rand() * Math.PI * 2, l = 4 + rand() * 14;
    g.strokeStyle = `rgba(0,0,0,${0.02 + rand() * 0.04})`;
    g.beginPath(); g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a + 0.6) * l * 0.5, y + Math.sin(a + 0.6) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  // grain
  const img = g.getImageData(0, 0, size, size), p = img.data;
  for (let i = 0; i < p.length; i += 4) {
    const n = (rand() - 0.5) * noise;
    p[i] += n; p[i + 1] += n; p[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
  return c;
}

export function paperTexture(opts = {}) {
  const { repeat = 1, color = true } = opts;
  const t = new THREE.CanvasTexture(paperCanvas(opts));
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 8;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------------------------------------------------------------- business card
export async function makeCardTexture({ ink = '#262522', soft = '#6f6b63', paper = [251, 250, 247], w = 1750, h = 1000, decorate = null } = {}) {
  try {
    await Promise.all([
      document.fonts.load('500 120px "Cormorant Garamond"'),
      document.fonts.load('italic 400 56px "Cormorant Garamond"'),
      document.fonts.load('400 30px "Inter"'),
    ]);
  } catch (e) { /* fall back to system fonts */ }
  const c = paperCanvas({ size: 1024, base: paper, noise: 6, fibers: 160, blotch: 8 });
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d');
  g.drawImage(c, 0, 0, w, h);
  const links = [];
  const spaced = (txt, font, sp, x, y, color, align = 'left') => {
    g.font = font; g.fillStyle = color;
    if ('letterSpacing' in g) g.letterSpacing = sp + 'px';
    g.textAlign = align; g.textBaseline = 'alphabetic';
    // letterpress: faint light edge below the ink
    g.save(); g.globalAlpha = 0.5; g.fillStyle = '#ffffff'; g.fillText(txt, x, y + 2); g.restore();
    g.fillText(txt, x, y);
    const m = g.measureText(txt);
    if ('letterSpacing' in g) g.letterSpacing = '0px';
    return m.width;
  };
  const L = 150;
  spaced(CARD.name.toUpperCase(), '500 104px "Cormorant Garamond", Georgia, serif', 14, L, 420, ink);
  g.fillStyle = soft; g.fillRect(L + 2, 470, 90, 2);
  spaced(`${CARD.job}, ${CARD.org}`, 'italic 400 60px "Cormorant Garamond", Georgia, serif', 1, L, 560, '#57544d');
  spaced(CARD.place.toUpperCase(), '400 26px "Inter", Helvetica, sans-serif', 6, w - L, 170, soft, 'right');
  // socials, bottom row
  let x = L; const y = h - 150;
  CARD.links.forEach((lk, i) => {
    if (i) { spaced('·', '400 38px "Inter", Helvetica, sans-serif', 0, x + 26, y, soft); x += 70; }
    const wd = spaced(lk.text, '400 38px "Inter", Helvetica, sans-serif', 1.5, x, y, ink);
    links.push({ url: lk.url, x0: x - 10, x1: x + wd + 10, y0: y - 55, y1: y + 22 });
    x += wd;
  });
  if (decorate) decorate({ g, w, h, links, spaced, L, ink, soft });
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 16;
  return { tex, links, w, h };
}

// A card made of card stock. `standing`: upright on a small folded foot.
export async function buildCard({ width = 2.45, standing = false, lean = 0.35, edgeMat, cardOpts } = {}) {
  const { tex, links, w, h } = await makeCardTexture(cardOpts);
  const height = width * (h / w), t = 0.025;
  const group = new THREE.Group();
  const edge = edgeMat || new THREE.MeshStandardMaterial({ color: 0xf3f1ec, roughness: 1 });
  const face = new THREE.MeshStandardMaterial({ map: tex, roughness: 1, color: CARD_TINT }); // a touch below white so the lamp doesn't blow it out
  const faceMesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), face);
  faceMesh.receiveShadow = true;
  if (!standing) {
    const body = new THREE.Mesh(new THREE.BoxGeometry(width, t, height), edge);
    body.position.y = t / 2 + 0.002; body.castShadow = true; body.receiveShadow = true;
    faceMesh.rotation.set(-Math.PI / 2, 0, Math.PI);
    faceMesh.position.y = t + 0.003;
    group.add(body, faceMesh);
  } else {
    const tilt = new THREE.Group(); tilt.rotation.x = lean; group.add(tilt);
    const body = new THREE.Mesh(new THREE.BoxGeometry(width, height, t), edge);
    body.position.y = height / 2; body.castShadow = true; body.receiveShadow = true;
    faceMesh.rotation.y = Math.PI; faceMesh.position.set(0, height / 2, -t / 2 - 0.002);
    tilt.add(body, faceMesh);
    // folded easel foot behind
    const foot = new THREE.Mesh(new THREE.BoxGeometry(width * 0.3, height * 0.75, t), edge);
    foot.geometry.translate(0, height * 0.375, 0);
    foot.position.set(0, 0, Math.sin(lean) * height * 0.95 + 0.05); foot.rotation.x = -0.55;
    foot.castShadow = true; group.add(foot);
  }
  group.userData = { faceMesh, links, w, h, width, height, standing };
  return group;
}

// ---------------------------------------------------------------- the lamp
export function buildLamp({ mat, height = 2.7, reach = 0.55, light = true, color = 0xffd7a1, intensity = 40, angle = 0.75, penumbra = 0.7, shadow = true, bulbGlow = 2.5, seg = 16 } = {}) {
  const g = new THREE.Group();
  const add = (geo, m = mat) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
  add(new THREE.CylinderGeometry(0.13, 0.16, 0.12, seg)).position.y = 0.06;
  add(new THREE.CylinderGeometry(0.035, 0.045, height, seg)).position.y = height / 2;
  // curved arm
  const curve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0, height - 0.05, 0), new THREE.Vector3(0, height + 0.28, reach * 0.3), new THREE.Vector3(0, height + 0.12, reach));
  add(new THREE.TubeGeometry(curve, 16, 0.025, 8));
  const head = new THREE.Group(); head.position.set(0, height + 0.08, reach); g.add(head);
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.18, seg, 1, true), mat);
  shade.material = mat.clone(); shade.material.side = THREE.DoubleSide; shade.castShadow = true;
  head.add(shade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8),
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: color, emissiveIntensity: bulbGlow }));
  bulb.position.y = -0.08; head.add(bulb);
  let spot = null;
  if (light) {
    spot = new THREE.SpotLight(color, intensity, 0, angle, penumbra, 1.6);
    spot.position.set(0, height, reach);
    spot.target.position.set(0, 0, reach + 0.6);
    g.add(spot, spot.target);
    if (shadow) {
      spot.castShadow = true; spot.shadow.mapSize.set(2048, 2048);
      spot.shadow.bias = -0.0004; spot.shadow.radius = 4; spot.shadow.camera.near = 0.2;
    }
  }
  g.userData = { spot, bulb, headLocal: new THREE.Vector3(0, height, reach) };
  return g;
}

// ---------------------------------------------------------------- boy on a tricycle
const UP = new THREE.Vector3(0, 1, 0);
export const CARD_TINT = 0xe3dfd7;
function segGeo(r, seg) { const geo = new THREE.CylinderGeometry(r, r * 0.92, 1, seg); geo.translate(0, 0.5, 0); return geo; }
function placeSeg(m, a, b) {
  const d = new THREE.Vector3().subVectors(b, a); const len = d.length();
  m.position.copy(a); m.quaternion.setFromUnitVectors(UP, d.divideScalar(len || 1)); m.scale.set(1, len, 1);
}
function ik(a, c, l1, l2, pole, outMid, outEnd) {
  const d = new THREE.Vector3().subVectors(c, a); let len = d.length(); const dir = d.normalize();
  len = Math.min(len, l1 + l2 - 1e-3);
  const x = (l1 * l1 - l2 * l2 + len * len) / (2 * len);
  const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const p = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
  outMid.copy(a).addScaledVector(dir, x).addScaledVector(p, h);
  outEnd.copy(a).addScaledVector(dir, len);
}

export function buildRider({ mat, accent, skin, seg = 16, cap = true, parts = {} } = {}) {
  accent = accent || mat; skin = skin || mat;
  const P = { frame: mat, tire: accent, seat: accent, grip: accent, pedal: accent, shirt: accent, pants: accent, skin, cap: accent, shoe: mat, ...parts };
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const meshes = [];
  const M = (geo, m = mat, parent = body) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; o.receiveShadow = true; parent.add(o); meshes.push(o); return o; };
  const rearR = 0.16, frontR = 0.27;

  function wheel(r, w, parent) {
    const wg = new THREE.Group(); parent.add(wg);
    const tire = M(new THREE.TorusGeometry(r - 0.028, 0.03, Math.max(6, seg / 2), seg * 2), P.tire, wg); tire.rotation.y = Math.PI / 2;
    M(new THREE.CylinderGeometry(0.04, 0.04, w, seg), mat, wg).rotation.z = Math.PI / 2;
    for (let i = 0; i < 3; i++) { const s = M(new THREE.BoxGeometry(0.012, (r - 0.04) * 2, 0.02), mat, wg); s.rotation.x = (i / 3) * Math.PI; }
    return wg;
  }
  // rear
  const rear = [-1, 1].map((s) => { const wg = wheel(rearR, 0.05, body); wg.position.set(s * 0.3, rearR, -0.34); return wg; });
  M(new THREE.CylinderGeometry(0.018, 0.018, 0.62, 8)).rotation.z = Math.PI / 2;
  meshes.at(-1).position.set(0, rearR, -0.34);
  const deck = M(new THREE.BoxGeometry(0.46, 0.03, 0.14), P.frame); deck.position.set(0, 0.24, -0.38);
  placeSeg(M(segGeo(0.028, 8), P.frame), new THREE.Vector3(0, 0.25, -0.33), new THREE.Vector3(0, 0.52, 0.3));
  placeSeg(M(segGeo(0.022, 8), P.frame), new THREE.Vector3(0, 0.25, -0.1), new THREE.Vector3(0, 0.44, -0.1));
  const seat = M(new THREE.BoxGeometry(0.2, 0.05, 0.2), P.seat); seat.position.set(0, 0.46, -0.1);
  // steering assembly
  const fork = new THREE.Group(); fork.position.set(0, 0, 0.38); body.add(fork);
  const front = wheel(frontR, 0.07, fork); front.position.set(0, frontR, 0);
  [-1, 1].forEach((s) => placeSeg(M(segGeo(0.018, 6), P.frame, fork), new THREE.Vector3(s * 0.05, frontR, 0), new THREE.Vector3(s * 0.025, 0.56, -0.05)));
  placeSeg(M(segGeo(0.022, 8), P.frame, fork), new THREE.Vector3(0, 0.54, -0.05), new THREE.Vector3(0, 0.72, -0.1));
  const bar = M(new THREE.CylinderGeometry(0.016, 0.016, 0.42, 8), P.frame, fork); bar.rotation.z = Math.PI / 2; bar.position.set(0, 0.72, -0.1);
  const grips = [-1, 1].map((s) => { const gr = M(new THREE.CylinderGeometry(0.026, 0.026, 0.08, 8), P.grip, fork); gr.rotation.z = Math.PI / 2; gr.position.set(s * 0.2, 0.72, -0.1); return gr; });
  // pedals ride on the front hub
  const pedals = [-1, 1].map((s) => {
    const arm = M(new THREE.BoxGeometry(0.015, 0.015, 0.09), mat, front); arm.position.set(s * 0.075, 0, s * 0.045);
    const p = M(new THREE.BoxGeometry(0.07, 0.02, 0.05), P.pedal, front); p.position.set(s * 0.1, 0, s * 0.09);
    return p;
  });

  // the boy
  const torso = M(new THREE.CapsuleGeometry(0.11, 0.17, 4, seg), P.shirt); torso.position.set(0, 0.69, -0.07); torso.rotation.x = 0.18;
  const headG = new THREE.Group(); headG.position.set(0, 0.99, -0.03); body.add(headG);
  M(new THREE.SphereGeometry(0.135, seg, Math.max(6, seg * 0.75)), P.skin, headG);
  M(new THREE.CylinderGeometry(0.04, 0.045, 0.06, 8), P.skin, body).position.set(0, 0.86, -0.04);
  if (cap) {
    const c = M(new THREE.SphereGeometry(0.142, seg, 8, 0, Math.PI * 2, 0, Math.PI / 2), P.cap, headG); c.position.y = 0.015; c.rotation.x = -0.15;
    const brim = M(new THREE.CylinderGeometry(0.1, 0.1, 0.012, seg, 1, false, -Math.PI / 2, Math.PI), P.cap, headG);
    brim.position.set(0, 0.03, 0.09); brim.rotation.x = 0.12;
  }
  // tiny paper nose so you can tell which way he looks
  M(new THREE.ConeGeometry(0.02, 0.05, 6), P.skin, headG).rotation.x = Math.PI / 2;
  meshes.at(-1).position.set(0, -0.01, 0.14);

  const legGeo = segGeo(0.04, 8), armGeo = segGeo(0.03, 8);
  const limbs = {
    thigh: [M(legGeo, P.pants), M(legGeo, P.pants)], shin: [M(legGeo, P.skin), M(legGeo, P.skin)],
    upper: [M(armGeo, P.shirt), M(armGeo, P.shirt)], fore: [M(armGeo, P.skin), M(armGeo, P.skin)],
    knee: [M(new THREE.SphereGeometry(0.042, 8, 6), P.pants), M(new THREE.SphereGeometry(0.042, 8, 6), P.pants)],
    elbow: [M(new THREE.SphereGeometry(0.031, 8, 6), P.skin), M(new THREE.SphereGeometry(0.031, 8, 6), P.skin)],
    foot: [M(new THREE.BoxGeometry(0.07, 0.05, 0.11), P.shoe), M(new THREE.BoxGeometry(0.07, 0.05, 0.11), P.shoe)],
    hand: [M(new THREE.SphereGeometry(0.035, 8, 6), P.skin), M(new THREE.SphereGeometry(0.035, 8, 6), P.skin)],
  };
  const tmp = new THREE.Vector3(), mid = new THREE.Vector3(), end = new THREE.Vector3();
  const kneePole = new THREE.Vector3(0, 0.6, 1).normalize();

  let frontAng = 0, rearAng = 0, t = 0;
  function update(dt, speed, steer) {
    t += dt;
    frontAng += (speed * dt) / frontR; rearAng += (speed * dt) / rearR;
    front.rotation.x = frontAng; rear.forEach((w) => (w.rotation.x = rearAng));
    fork.rotation.y = -steer * 0.5;
    headG.rotation.y = -steer * 0.35 + Math.sin(t * 0.7) * 0.05;
    body.position.y = Math.abs(Math.sin(frontAng)) * 0.012 * clamp(Math.abs(speed), 0, 1);
    body.rotation.z = steer * clamp(Math.abs(speed) / 3, 0, 1) * 0.08;
    root.updateMatrixWorld(true);
    [0, 1].forEach((i) => {
      const s = i ? 1 : -1;
      // legs
      const hip = tmp.set(s * 0.075, 0.55, -0.08).clone();
      const pw = body.worldToLocal(pedals[i].getWorldPosition(new THREE.Vector3())).add(new THREE.Vector3(0, 0.035, 0));
      ik(hip, pw, 0.3, 0.3, kneePole, mid, end);
      placeSeg(limbs.thigh[i], hip, mid); placeSeg(limbs.shin[i], mid, end);
      limbs.knee[i].position.copy(mid); limbs.foot[i].position.copy(end).add(new THREE.Vector3(0, 0.01, 0.02));
      // arms
      const sh = new THREE.Vector3(s * 0.135, 0.8, -0.05);
      const gw = body.worldToLocal(grips[i].getWorldPosition(new THREE.Vector3()));
      ik(sh, gw, 0.22, 0.22, new THREE.Vector3(s * 0.8, -1, -0.4).normalize(), mid, end);
      placeSeg(limbs.upper[i], sh, mid); placeSeg(limbs.fore[i], mid, end);
      limbs.elbow[i].position.copy(mid); limbs.hand[i].position.copy(end);
    });
  }
  update(0, 0, 0);
  // rear wheel contact points for tyre tracks (local)
  root.userData = { update, meshes, head: headG, body, torso, wheelsLocal: [new THREE.Vector3(-0.3, 0, -0.34), new THREE.Vector3(0.3, 0, -0.34), new THREE.Vector3(0, 0, 0.38)] };
  return root;
}

// ---------------------------------------------------------------- outlines
export function addOutlines(root, { color = 0x9a958c, angle = 35, opacity = 1, skip } = {}) {
  const mat = new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity });
  const list = []; root.traverse((o) => { if (o.isMesh && !(skip && skip(o))) list.push(o); });
  list.forEach((o) => { const l = new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, angle), mat); l.raycast = () => {}; o.add(l); });
  return mat;
}

// ---------------------------------------------------------------- tyre tracks
export function makeTracks(scene, { color = 0x8a8578, opacity = 0.22, count = 2400, width = 0.035 } = {}) {
  const geo = new THREE.PlaneGeometry(width, 0.07); geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }), count);
  mesh.frustumCulled = false; mesh.renderOrder = 1;
  const hide = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < count; i++) mesh.setMatrixAt(i, hide);
  scene.add(mesh);
  let idx = 0; const last = new THREE.Vector3(1e9, 0, 0); const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  return function update(rider, heading) {
    if (rider.position.y > 0.02 || rider.position.distanceTo(last) < 0.06) return;
    last.copy(rider.position);
    q.setFromAxisAngle(UP, heading);
    rider.userData.wheelsLocal.forEach((wl) => {
      p.copy(wl).applyQuaternion(q).add(rider.position); p.y = 0.004;
      m.compose(p, q, one); mesh.setMatrixAt(idx, m); idx = (idx + 1) % count;
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
}

// ---------------------------------------------------------------- input
export const isTouch = () => matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).has('touch');
// stick: 'float' = press anywhere and drag; 'fixed' = a stick that stays put in the bottom-right corner (touch screens)
export function makeInput(canvas, { onTap, stick = 'float' } = {}) {
  const keys = new Set(), held = new Set();
  const state = { x: 0, y: 0, touched: false };
  const map = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };
  addEventListener('keydown', (e) => { if (map[e.code]) { keys.add(map[e.code]); e.preventDefault(); state.touched = true; } });
  addEventListener('keyup', (e) => { if (map[e.code]) keys.delete(map[e.code]); });
  addEventListener('blur', () => { keys.clear(); held.clear(); });
  const pad = { x: 0, y: 0 }; state.stickTo = (x, y) => { pad.x = x; pad.y = y; if (x || y) state.touched = true; }; // the index pad's thumbstick
  let muted = false; state.mute = (on) => { muted = on; }; // while space is held the arrows are for the secret, not riding
  state.hold = (k, on) => { if (on) { held.add(k); state.touched = true; } else held.delete(k); }; // on-screen d-pad
  const fixed = stick === 'fixed' && isTouch();
  const R = fixed ? 44 : 48;
  const base = document.createElement('div'), knob = document.createElement('div');
  Object.assign(base.style, { position: 'fixed', width: 2 * R + 'px', height: 2 * R + 'px', margin: `-${R}px 0 0 -${R}px`, borderRadius: '50%', border: '1.5px solid rgba(60,58,52,.25)', background: 'rgba(255,255,255,.35)', pointerEvents: 'none', opacity: 0, transition: 'opacity .2s', zIndex: 5, boxSizing: 'border-box' });
  Object.assign(knob.style, { position: 'absolute', left: R - 17 + 'px', top: R - 17 + 'px', width: '34px', height: '34px', borderRadius: '50%', background: 'rgba(60,58,52,.28)' });
  if (fixed) { // always there, in the corner; only presses on it steer
    Object.assign(base.style, { margin: 0, left: 'auto', top: 'auto', right: 'calc(22px + env(safe-area-inset-right))', bottom: 'calc(26px + env(safe-area-inset-bottom))', opacity: 1, pointerEvents: 'auto', touchAction: 'none', background: 'rgba(251,250,246,.55)', border: '1px solid rgba(60,58,52,.18)', boxShadow: '0 8px 18px -14px rgba(40,35,25,.6)', backdropFilter: 'blur(3px)', WebkitBackdropFilter: 'blur(3px)' });
    Object.assign(knob.style, { background: 'rgba(251,250,246,.95)', border: '1px solid rgba(60,58,52,.22)', boxShadow: '0 4px 10px -6px rgba(40,35,25,.6)', boxSizing: 'border-box', transition: 'transform .12s' });
    base.setAttribute('aria-hidden', 'true');
  }
  base.appendChild(knob); document.body.appendChild(base);
  if (fixed) { state.stick = base; base.style.transition = 'bottom .35s cubic-bezier(.2,.8,.2,1)'; }
  canvas.style.touchAction = 'none';
  let pid = null, sx = 0, sy = 0, t0 = 0, moved = false; const joy = { x: 0, y: 0 };
  const steer = (cx, cy) => {
    const dx = cx - sx, dy = cy - sy, d = Math.hypot(dx, dy), k = Math.min(1, d / R);
    joy.x = (dx / (d || 1)) * k; joy.y = (-dy / (d || 1)) * k;
    knob.style.transform = `translate(${joy.x * R}px, ${-joy.y * R}px)`;
  };
  if (fixed) {
    base.addEventListener('pointerdown', (e) => {
      if (pid !== null) return; e.stopPropagation(); e.preventDefault();
      pid = e.pointerId; base.setPointerCapture(pid); state.touched = true; knob.style.transition = 'none';
      const r = base.getBoundingClientRect(); sx = r.left + R; sy = r.top + R; steer(e.clientX, e.clientY);
    });
    base.addEventListener('pointermove', (e) => { if (e.pointerId === pid) steer(e.clientX, e.clientY); });
    const end = (e) => { if (e.pointerId !== pid) return; pid = null; joy.x = joy.y = 0; knob.style.transition = 'transform .12s'; knob.style.transform = ''; };
    base.addEventListener('pointerup', end); base.addEventListener('pointercancel', end);
    // the canvas still takes taps (links on the card)
    let tp = null;
    canvas.addEventListener('pointerdown', (e) => { tp = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() }; });
    canvas.addEventListener('pointerup', (e) => {
      if (!tp || tp.id !== e.pointerId) return; const q = tp; tp = null;
      if (Math.hypot(e.clientX - q.x, e.clientY - q.y) < 10 && performance.now() - q.t < 400 && onTap) onTap(e.clientX, e.clientY);
    });
  } else {
    // virtual joystick: press anywhere and drag
    canvas.addEventListener('pointerdown', (e) => {
      if (pid !== null) return; pid = e.pointerId; sx = e.clientX; sy = e.clientY; t0 = performance.now(); moved = false;
      canvas.setPointerCapture(pid);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerId !== pid) return;
      const d = Math.hypot(e.clientX - sx, e.clientY - sy);
      if (!moved && d > 10) { moved = true; base.style.left = sx + 'px'; base.style.top = sy + 'px'; base.style.opacity = 1; state.touched = true; }
      if (moved) steer(e.clientX, e.clientY);
    });
    const up = (e) => {
      if (e.pointerId !== pid) return; pid = null; base.style.opacity = 0; knob.style.transform = '';
      if (!moved && performance.now() - t0 < 400 && onTap) onTap(e.clientX, e.clientY);
      joy.x = joy.y = 0;
    };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  }
  const on = (k) => keys.has(k) || held.has(k);
  state.read = () => {
    const kx = muted ? 0 : (on('r') ? 1 : 0) - (on('l') ? 1 : 0), ky = muted ? 0 : (on('u') ? 1 : 0) - (on('d') ? 1 : 0);
    const x = kx + joy.x + pad.x, y = ky + joy.y + pad.y;
    state.x = clamp(x, -1, 1); state.y = clamp(y, -1, 1); return state;
  };
  return state;
}

// ---------------------------------------------------------------- riding physics
// mode 'tank': up/down = pedal/brake, left/right = steer (good with a chase cam)
// mode 'screen': stick direction = direction on screen (good with a fixed cam)
// ramps: [{ x, z, yaw, len, w, h }] wedges rising along +yaw direction; launch off the lip.
export function makeRide(rider, o = {}) { return o.physics ? makeRidePhysics(rider, o) : makeRideArcade(rider, o); }
function makeRideArcade(rider, { mode = 'tank', maxSpeed = 3.2, accel = 4, turnRate = 2.4, bounds = null, obstacles = [], ramps = [], platforms = [], gravity = 5.5, launch = 1.7 } = {}) {
  const s = { heading: 0, speed: 0, steer: 0, y: 0, vy: 0, air: false, pitch: 0, slope: 0, land: 0 };
  rider.rotation.order = 'YXZ';
  const surf = (x, z) => {
    let h = 0, slope = 0;
    for (const r of ramps) {
      const dx = x - r.x, dz = z - r.z;
      const u = dx * Math.sin(r.yaw) + dz * Math.cos(r.yaw), v = dx * Math.cos(r.yaw) - dz * Math.sin(r.yaw);
      if (Math.abs(v) < r.w / 2 && u > 0 && u < r.len) {
        const hh = (r.h * u) / r.len;
        if (hh > h) { h = hh; slope = Math.atan2(r.h, r.len) * Math.cos(s.heading - r.yaw); }
      }
    }
    // flat platforms (the card): a thin slab you roll up onto
    for (const pl of platforms) {
      if (pl.active === false) continue;
      const dx = x - pl.x, dz = z - pl.z, c = Math.cos(pl.yaw), sn = Math.sin(pl.yaw);
      if (Math.abs(dx * c - dz * sn) < pl.w / 2 && Math.abs(dx * sn + dz * c) < pl.d / 2 && pl.h > h) { h = pl.h; slope = 0; }
    }
    return { h, slope };
  };
  const camR = new THREE.Vector3(), camF = new THREE.Vector3();
  s.update = (dt, inp, camera) => {
    let targetSpeed = 0, steerTarget = 0;
    if (mode === 'tank') {
      targetSpeed = inp.y >= 0 ? inp.y * maxSpeed : inp.y * maxSpeed * 0.45;
      steerTarget = inp.x;
      const k = clamp(Math.abs(s.speed) / 1.2, 0, 1) * Math.sign(s.speed || 1);
      s.heading -= s.steer * turnRate * k * dt;
    } else {
      camera.getWorldDirection(camF); camF.y = 0; camF.normalize();
      camR.crossVectors(camF, UP).normalize();
      const dx = camR.x * inp.x + camF.x * inp.y, dz = camR.z * inp.x + camF.z * inp.y;
      const mag = Math.min(1, Math.hypot(inp.x, inp.y));
      if (mag > 0.08) {
        const diff = wrapAngle(Math.atan2(dx, dz) - s.heading);
        const turn = clamp(diff, -turnRate * 1.3 * dt, turnRate * 1.3 * dt);
        s.heading += turn;
        steerTarget = clamp(-diff * 1.4, -1, 1);
        targetSpeed = maxSpeed * mag * clamp(Math.cos(diff) * 0.8 + 0.25, 0.25, 1);
      }
    }
    const a = Math.abs(targetSpeed) > Math.abs(s.speed) ? accel : accel * 1.4;
    s.speed += clamp(targetSpeed - s.speed, -a * dt, a * dt);
    s.steer = lerp(s.steer, steerTarget, 1 - Math.exp(-dt * 8));
    const p = rider.position, ox = p.x, oz = p.z;
    p.x += Math.sin(s.heading) * s.speed * dt; p.z += Math.cos(s.heading) * s.speed * dt;
    // ramps: ride up the surface, launch off the lip, floaty fall, squash on landing
    // solid sides/back: push the body (radius R) out of any part of a ramp it can't step onto
    for (const r of ramps) {
      const R = r.body ?? 0.17, cy = Math.cos(r.yaw), sy = Math.sin(r.yaw);
      const dx = p.x - r.x, dz = p.z - r.z;
      let u = dx * sy + dz * cy, v = dx * cy - dz * sy;
      if (u < -R || u > r.len + R || Math.abs(v) > r.w / 2 + R) continue;
      const hAt = (r.h * clamp(u, 0, r.len)) / r.len;   // highest surface the body overlaps
      const inside = u >= 0 && u <= r.len && Math.abs(v) <= r.w / 2;
      if (inside && hAt <= s.y + 0.1) continue;           // riding on the deck: fine
      if (hAt <= s.y + 0.1) continue;                     // low enough to roll up onto
      // penetration depth for each solid face; pick the smallest
      const side = r.w / 2 + R - Math.abs(v), back = r.len + R - u;
      if (side < back) v = Math.sign(v || 1) * (r.w / 2 + R); else u = r.len + R;
      p.x = r.x + u * sy + v * cy; p.z = r.z + u * cy - v * sy;
      s.speed *= 0.85;
    }
    const sf = surf(p.x, p.z);
    if (!s.air) {
      if (sf.h > s.y + 0.1) { p.x = ox; p.z = oz; s.speed *= -0.25; }
      else if (sf.h < s.y - 0.03) { s.air = true; s.vy = Math.max(0, s.speed) * Math.sin(Math.max(0, s.slope)) * launch; }
      else { if (Math.abs(sf.h - s.y) > 0.012 && !sf.slope) s.land = Math.max(s.land, 0.3); s.y = sf.h; s.slope = sf.slope; }
    }
    if (s.air) {
      s.vy -= gravity * dt; s.y += s.vy * dt;
      const g2 = surf(p.x, p.z).h;
      if (s.y <= g2) { s.land = clamp(-s.vy / 2.5, 0.25, 1); s.y = g2; s.vy = 0; s.air = false; s.slope = 0; }
    }
    const pitchT = s.air ? clamp(s.vy * 0.25, -0.35, 0.4) : s.slope;
    s.pitch = lerp(s.pitch, pitchT, 1 - Math.exp(-dt * (s.air ? 4 : 14)));
    s.land *= Math.exp(-dt * 7);
    p.y = s.y;
    for (const o of obstacles) {
      const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), r = o.r + 0.35;
      if (d < r) { p.x = o.x + (dx / d) * r; p.z = o.z + (dz / d) * r; s.speed *= 0.6; }
    }
    if (bounds) {
      if (bounds.rect) {
        const [x0, z0, x1, z1] = bounds.rect;
        if (p.x < x0 || p.x > x1 || p.z < z0 || p.z > z1) s.speed *= 0.5;
        p.x = clamp(p.x, x0, x1); p.z = clamp(p.z, z0, z1);
      } else {
        const d = Math.hypot(p.x, p.z);
        if (d > bounds.r) { p.x *= bounds.r / d; p.z *= bounds.r / d; }
      }
    }
    rider.rotation.y = s.heading; rider.rotation.x = -s.pitch;
    const b = rider.userData.body; if (b) b.scale.set(1 + 0.1 * s.land, 1 - 0.2 * s.land, 1 + 0.1 * s.land);
    rider.userData.update(dt, s.air ? s.speed * 0.4 : s.speed, s.steer);
  };
  return s;
}

// physics: true swaps the arcade ride for a small rigid-body model. Nothing is scripted except
// the kid deciding to get up: the ride has a velocity vector, tyres with limited grip, gravity,
// and roll/pitch inertia measured from the rider's own wheel track and height.
//   - steering turns the trike; the tyres (grip μ) bend the velocity after it. Push too hard and it slides.
//   - the sideways tyre force tries to roll the trike over its outside wheels; gravity and the kid
//     leaning into the turn hold it down. Grip is lower than the tipping point, so turns slide, never tip.
//   - ramps are just surfaces: you leave the lip with the vertical speed you had on it and fly ballistically,
//     keeping whatever spin you took off with (←/→ and ↓/↑ let the kid twist and lean in the air).
//   - landings and collisions are impulses at the contact: a sideways landing trips the wheels and the
//     momentum of the body rolls it over; a crooked one wobbles; a straight one squashes and rolls on.
export function makeRidePhysics(rider, { mode = 'tank', maxSpeed = 3.2, accel = 4, turnRate = 2.4, bounds = null, obstacles = [], ramps = [], platforms = [], gravity = 6.5, grip = 0.75 } = {}) {
  const s = { heading: 0, speed: 0, steer: 0, y: 0, vy: 0, air: false, pitch: 0, slope: 0, land: 0,
    roll: 0, wr: 0, wp: 0, wy: 0, fallen: false, down: 0, rise: 0, rollFrom: 0, airT: 0, physics: true };
  rider.rotation.order = 'YXZ';
  const G = gravity, v = new THREE.Vector2(); // horizontal velocity (x, z)
  // mass properties from the rider's shape
  const wl = rider.userData.wheelsLocal || [], head = rider.userData.head;
  const halfW = clamp(Math.max(0, ...wl.map((w) => Math.abs(w.x))), 0.05, 0.2);
  const zf = Math.max(0.05, ...wl.map((w) => w.z)), zr = Math.min(-0.05, ...wl.map((w) => w.z));
  const comH = head ? head.position.y * 0.45 * rider.scale.y : halfW * 1.6; // the big head sits the centre of mass high
  const lean = comH * 0.55;                                 // how far the kid can throw his weight sideways
  const R = Math.hypot(halfW, comH), phiC = Math.atan2(halfW, comH);
  const Iroll = 1.3 * R * R, Ipitch = comH * comH + ((zf - zr) / 2) ** 2;
  const LIE = 1.42, off = new THREE.Vector3();
  const tall = head ? (head.position.y + 0.22) * rider.scale.y : comH * 2.2; // top of the head: what has to fit under things
  const hd = { x: 0, z: 0, vx: 0, vz: 0, ox: 0, oz: 0 };
  let stars = null, spOut = 0, aOut = 0, aFwd = 0, vyG = 0, boostT = 0, jumpQ = 0;

  // ground height under (x, z) for something at height y: a ramp's deck only holds you up if you're on or above it
  const height = (x, z, y = Infinity) => {
    let h = 0;
    for (const r of ramps) {
      const dx = x - r.x, dz = z - r.z;
      const u = dx * Math.sin(r.yaw) + dz * Math.cos(r.yaw), w = dx * Math.cos(r.yaw) - dz * Math.sin(r.yaw);
      if (Math.abs(w) < r.w / 2 && u > 0 && u < r.len) { const dh = (r.h * u) / r.len; if (dh <= y + 0.1) h = Math.max(h, dh); }
    }
    for (const pl of platforms) {
      if (pl.active === false) continue;
      const dx = x - pl.x, dz = z - pl.z, c = Math.cos(pl.yaw), sn = Math.sin(pl.yaw);
      if (Math.abs(dx * c - dz * sn) < pl.w / 2 && Math.abs(dx * sn + dz * c) < pl.d / 2) h = Math.max(h, pl.h);
    }
    return h;
  };
  const fwd = () => [Math.sin(s.heading), Math.cos(s.heading)], right = () => [-Math.cos(s.heading), Math.sin(s.heading)];
  // an impulse J (per unit mass) on the wheels at ground level, in world x/z: the base jerks, the body keeps going
  const kick = (jx, jz, arm = comH) => {
    v.x += jx; v.y += jz;
    const [fx, fz] = fwd(), [rx, rz] = right();
    s.wr -= ((jx * rx + jz * rz) * arm) / Iroll;   // pushed right → body falls left
    s.wp += ((jx * fx + jz * fz) * arm) / Ipitch;  // stopped dead → nose dips
  };
  const hit = (nx, nz, e = 0.3, arm = comH * 0.6) => {
    const vn = v.x * nx + v.y * nz; if (vn >= 0) return;
    const J = -(1 + e) * vn; kick(nx * J, nz * J, arm);
  };
  const camR = new THREE.Vector3(), camF = new THREE.Vector3();
  s.fall = (side = 1, w = 5) => { s.wr = side * w; };
  // A: hop (queued briefly, so a press just before landing still counts). B: a shove forward, then a burst of speed
  s.jump = () => { jumpQ = 0.15; };
  s.boost = () => { if (s.fallen || s.rise > 0) return; boostT = 0.9; if (!s.air) s.wp += 2.2; spOut -= 1.1; };

  s.update = (dt, inp, camera) => {
    if (!(dt > 1e-5)) return;                     // the first frame can have dt = 0
    const p = rider.position;
    p.x -= off.x; p.z -= off.z;
    const down = s.fallen || s.rise > 0;
    let [fx, fz] = fwd(), [rx, rz] = right();
    let vf = v.x * fx + v.y * fz, vl = v.x * rx + v.y * rz;
    vf += s.speed - spOut;                         // someone else pushed us (the card's dog-ear, swapping rides)
    let steerTarget = 0, targetSpeed = 0;
    if (!s.air && !down) {
      if (mode === 'tank') {
        targetSpeed = inp.y >= 0 ? inp.y * maxSpeed : inp.y * maxSpeed * 0.45; steerTarget = inp.x;
        s.wy = -s.steer * turnRate * clamp(Math.abs(vf) / 1.2, 0, 1) * Math.sign(vf || 1);
      } else {
        camera.getWorldDirection(camF); camF.y = 0; camF.normalize(); camR.crossVectors(camF, UP).normalize();
        const dx = camR.x * inp.x + camF.x * inp.y, dz = camR.z * inp.x + camF.z * inp.y, mag = Math.min(1, Math.hypot(inp.x, inp.y));
        s.wy = 0;
        if (mag > 0.08) {
          const diff = wrapAngle(Math.atan2(dx, dz) - s.heading);
          s.wy = clamp(diff / dt, -turnRate * 1.3, turnRate * 1.3); steerTarget = clamp(-diff * 1.4, -1, 1);
          targetSpeed = maxSpeed * mag * clamp(Math.cos(diff) * 0.8 + 0.25, 0.25, 1);
        }
      }
    }
    if (boostT > 0) { boostT -= dt; if (!s.air && !down) targetSpeed = Math.max(targetSpeed, maxSpeed * 1.9 * clamp(boostT / 0.3, 0.4, 1)); }
    if (s.air && !down) { s.wy += -inp.x * 10 * dt; s.wp += Math.max(0, -inp.y) * 3 * dt; } // twist in the air; ↓ leans back
    s.steer = lerp(s.steer, down ? 0 : steerTarget, 1 - Math.exp(-dt * 8));
    s.heading += s.wy * dt;
    // re-project the velocity onto the new heading; the tyres then fight whatever is now sideways
    [fx, fz] = fwd(); [rx, rz] = right();
    const vx = vf * Math.sin(s.heading - s.wy * dt) - vl * Math.cos(s.heading - s.wy * dt);
    const vz = vf * Math.cos(s.heading - s.wy * dt) + vl * Math.sin(s.heading - s.wy * dt);
    vf = vx * fx + vz * fz; vl = vx * rx + vz * rz;
    aOut = 0; aFwd = 0;
    if (!s.air) {
      const vf0 = vf;
      if (!down) { const a = (Math.abs(targetSpeed) > Math.abs(vf) ? accel : accel * 1.4) * (boostT > 0 ? 3 : 1); vf += clamp(targetSpeed - vf, -a * dt, a * dt); }
      vf -= G * Math.sin(s.slope) * dt;            // uphill slows you, downhill speeds you up
      if (down) { const sp = Math.hypot(vf, vl), d = Math.min(sp, grip * G * 1.2 * dt); if (sp > 0) { vf -= (vf / sp) * d; vl -= (vl / sp) * d; } }
      else { const d = clamp(vl, -grip * G * dt, grip * G * dt); vl -= d; aOut = d / dt; } // tyre grip, saturating
      aFwd = (vf - vf0) / dt;
    }
    v.set(vf * fx + vl * rx, vf * fz + vl * rz);
    const ox = p.x, oz = p.z;
    p.x += v.x * dt; p.z += v.y * dt;
    // ramps are a folded sheet, open at the sides: you can ride in underneath until the deck is lower than you are tall,
    // and the leg folded down at the back is a thin wall
    for (const r of ramps) {
      const cy = Math.cos(r.yaw), sy = Math.sin(r.yaw), rb = 0.1, leg = r.back ?? 0.08;
      const loc = (x, z) => { const dx = x - r.x, dz = z - r.z; return [dx * sy + dz * cy, dx * cy - dz * sy]; };
      const [u, w] = loc(p.x, p.z), [u0] = loc(ox, oz);
      if (Math.abs(w) > r.w / 2 + rb || u < -rb || u > r.len + leg + rb) continue;
      const dh = (r.h * clamp(u, 0, r.len)) / r.len;
      if (s.y < dh - 0.1 && Math.abs(w) < r.w / 2 + rb * 0.5 && dh < s.y + tall) { // head meets the underside of the deck
        p.x = ox; p.z = oz; const sp = Math.hypot(v.x, v.y) || 1; hit(-v.x / sp, -v.y / sp, 0.15); continue;
      }
      const um = r.len + leg / 2; // the back leg, crossed from either side while below its top
      if (s.y < r.h - 0.05 && Math.abs(w) < r.w / 2 && ((u0 - um) * (u - um) <= 0 || Math.abs(u - um) < rb)) {
        const sg = Math.sign(u0 - um) || 1, un = um + sg * rb;
        p.x = r.x + un * sy + w * cy; p.z = r.z + un * cy - w * sy;
        hit(sg * sy, sg * cy, 0.2);
      }
    }
    // vertical: follow the surface; leave it when it drops away faster than gravity can pull you down
    const h = height(p.x, p.z, s.y);
    if (jumpQ > 0) {
      jumpQ -= dt;
      if (!s.air && !down) { jumpQ = 0; s.air = true; s.airT = 0; s.vy = 2.3 + clamp(vyG, 0, 1.2); s.land = Math.max(s.land, 0.45); s.wp += 1.2; }
    }
    if (!s.air) {
      if (h > s.y + 0.1) { p.x = ox; p.z = oz; const sp = Math.hypot(v.x, v.y) || 1; hit(-v.x / sp, -v.y / sp, 0.25); }
      else if (h < s.y - 0.004 && vyG >= -0.05) { s.air = true; s.airT = 0; s.vy = vyG; }
      else { if (h - s.y > 0.012) { s.land = Math.max(s.land, 0.3); vyG = 0; } else vyG = (h - s.y) / dt; s.y = h; } // a step up (onto the card) is not upward speed
    }
    if (s.air) {
      s.airT += dt; s.vy -= G * dt; s.y += s.vy * dt;
      if (s.vy > 0) for (const r of ramps) { // hopping under a ramp: the head bumps the deck
        const dx = p.x - r.x, dz = p.z - r.z, u = dx * Math.sin(r.yaw) + dz * Math.cos(r.yaw), w = dx * Math.cos(r.yaw) - dz * Math.sin(r.yaw);
        if (Math.abs(w) > r.w / 2 || u < 0 || u > r.len) continue;
        const dh = (r.h * u) / r.len;
        if (dh > s.y + 0.1 && s.y + tall > dh) { s.y = Math.max(0, dh - tall); s.vy = -s.vy * 0.2; }
      }
      const g2 = height(p.x, p.z, s.y);
      if (s.y <= g2) {
        const Jn = -s.vy; s.y = g2; s.vy = 0; vyG = 0; s.air = false;
        s.land = clamp(Jn / 2.5, 0.2, 1); hd.vx += Jn * 3;
        // the first wheel down takes the impact: nose up → rear wheels slap the nose down, and vice versa
        const lever = s.pitch > 0.02 ? zr : s.pitch < -0.02 ? zf : 0;
        s.wp += (Jn * lever) / Ipitch;
        // tyres grip the ground: friction (up to μ × impact) kills the sideways slide; the body keeps going
        [rx, rz] = right(); const vl2 = v.x * rx + v.y * rz, J = clamp(-vl2, -grip * Jn, grip * Jn);
        kick(rx * J, rz * J);
      }
    }
    // obstacles (the lamp post)
    for (const o of obstacles) {
      const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), r = o.r + 0.35;
      if (d < r) { p.x = o.x + (dx / d) * r; p.z = o.z + (dz / d) * r; hit(dx / d, dz / d, 0.3); }
    }
    if (bounds) {
      if (bounds.rect) { const [x0, z0, x1, z1] = bounds.rect; if (p.x < x0 || p.x > x1) v.x *= -0.3; if (p.z < z0 || p.z > z1) v.y *= -0.3; p.x = clamp(p.x, x0, x1); p.z = clamp(p.z, z0, z1); }
      else { const d = Math.hypot(p.x, p.z); if (d > bounds.r) { p.x *= bounds.r / d; p.z *= bounds.r / d; hit(-p.x / d, -p.z / d, 0.2); } }
    }
    // pitch: sprung suspension on the ground, free rotation in the air
    if (s.air) { s.pitch += s.wp * dt; s.pitch = clamp(s.pitch, -1.4, 1.4); }
    else {
      // the slope under the wheels (sampled behind, so a lip ahead doesn't tip the nose before you reach it)
      const behind = height(p.x - Math.sin(s.heading) * 0.08, p.z - Math.cos(s.heading) * 0.08, s.y);
      s.slope = Math.atan2(s.y - behind, 0.08);
      const pt = s.slope + clamp(aFwd * 0.01, -0.05, 0.05);
      s.wp += (200 * (pt - s.pitch) - 14 * s.wp) * dt; s.pitch += s.wp * dt;
    }
    s.land *= Math.exp(-dt * 7);
    // roll about the outside wheels. Push = the tyres' sideways force; restoring = gravity + the kid leaning in.
    let lift = 0;
    if (s.rise > 0) {
      s.rise = Math.max(0, s.rise - dt / 0.75);
      const q = 1 - s.rise, e = q < 0.5 ? 4 * q * q * q : 1 - Math.pow(-2 * q + 2, 3) / 2;
      s.roll = s.rollFrom * (1 - e); lift = Math.sin(q * Math.PI) * 0.07;
      if (s.rise === 0) { s.roll = 0; s.wr = 0; s.land = 0.7; }
    } else {
      const sg = Math.sign(s.roll) || Math.sign(s.wr) || Math.sign(aOut) || 1, ang = phiC - Math.abs(s.roll);
      const past = Math.abs(s.roll) > phiC;
      const leanS = s.fallen || past ? 0 : lean * clamp(Math.abs(aOut) / (grip * G) + Math.abs(s.roll) / phiC, 0, 1);
      const tq = (aOut * sg * R * Math.cos(ang) - G * (R * Math.sin(ang) + leanS)) / Iroll;
      if (!(s.roll === 0 && s.wr === 0 && tq <= 0)) {
        if (s.roll === 0 && sg * s.wr < 0) s.wr = 0;  // can't roll into the ground
        s.wr += sg * tq * dt; if (!s.air) s.wr *= Math.exp(-dt * 0.8);
        const before = s.roll; s.roll += s.wr * dt;
        if (before !== 0 && Math.sign(s.roll) !== Math.sign(before)) { // back down on all wheels
          if (Math.abs(s.wr) > 1.2) s.land = Math.max(s.land, clamp(Math.abs(s.wr) / 6, 0.2, 0.6));
          s.roll = 0; s.wr = 0;
        } else if (before === 0 && s.roll === 0) s.wr = 0;
        if (Math.abs(s.roll) >= LIE) { s.roll = Math.sign(s.roll) * LIE; s.wr = Math.abs(s.wr) > 0.6 ? -s.wr * 0.3 : 0; hd.vz += sg * 4; }
        if (!s.fallen && Math.abs(s.roll) > phiC + 0.05 && !s.air) { s.fallen = true; s.down = 0; }
      }
    }
    if (s.fallen) {
      if (Math.abs(s.roll) > LIE - 0.05 && Math.abs(s.wr) < 0.3) s.down += dt;
      if (s.down > 2.3 && v.length() < 0.2) { s.fallen = false; s.rise = 1; s.rollFrom = s.roll; v.set(0, 0); }
    }
    // pose: tip about the outside wheels, not the middle
    const ar = Math.abs(s.roll), lx = -Math.sign(s.roll) * halfW * (1 - Math.cos(ar));
    off.set(lx * Math.cos(s.heading), 0, -lx * Math.sin(s.heading));
    p.x += off.x; p.z += off.z; p.y = s.y + halfW * Math.sin(ar) + lift;
    const squish = s.roll === 0 && !s.air ? clamp(aOut / (grip * G), -1, 1) * 0.04 : 0;
    rider.rotation.y = s.heading; rider.rotation.x = -s.pitch; rider.rotation.z = s.roll + squish;
    const b = rider.userData.body; if (b) b.scale.set(1 + 0.1 * s.land, 1 - 0.2 * s.land, 1 + 0.1 * s.land);
    s.speed = spOut = v.x * Math.sin(s.heading) + v.y * Math.cos(s.heading);
    if (head) { head.rotation.x -= hd.ox; head.rotation.z -= hd.oz; }
    rider.userData.update(dt, s.air ? s.speed * 0.4 : s.speed, s.steer);
    if (head) { // the head bobbles on a spring through every push
      const tx = s.fallen ? 0.35 : clamp(-aFwd * 0.04, -0.25, 0.25), tz = s.fallen ? 0 : clamp(aOut * 0.03, -0.2, 0.2);
      hd.vx += (90 * (tx - hd.x) - 6 * hd.vx) * dt; hd.vz += (90 * (tz - hd.z) - 6 * hd.vz) * dt;
      hd.x = clamp(hd.x + hd.vx * dt, -0.5, 0.5); hd.z = clamp(hd.z + hd.vz * dt, -0.5, 0.5);
      hd.ox = hd.x; hd.oz = hd.z; head.rotation.x += hd.ox; head.rotation.z += hd.oz;
      if (!stars && s.fallen && rider.parent) stars = makeStars(rider.parent);
      if (stars) {
        stars.k = lerp(stars.k, s.fallen && s.down > 0.2 ? 1 : 0, 1 - Math.exp(-dt * 6)); stars.g.visible = stars.k > 0.02;
        if (stars.g.visible) { head.getWorldPosition(stars.g.position); stars.g.position.y += 0.12; stars.g.rotation.y += dt * 3; stars.g.scale.setScalar(stars.k); }
      }
    }
  };
  return s;
}

function makeStars(parent) {
  const sh = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.018 : 0.042, a = (i / 10) * Math.PI * 2; i ? sh.lineTo(Math.sin(a) * r, Math.cos(a) * r) : sh.moveTo(0, r); }
  const geo = new THREE.ShapeGeometry(sh), mat = new THREE.MeshStandardMaterial({ color: 0xe6c983, roughness: 1, side: THREE.DoubleSide });
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(geo, mat); const a = (i / 3) * Math.PI * 2; m.position.set(Math.cos(a) * 0.13, Math.sin(i * 2.1) * 0.02, Math.sin(a) * 0.13); m.castShadow = true; g.add(m); }
  parent.add(g);
  return { g, k: 0 };
}

// ---------------------------------------------------------------- camera
export function makeFollow(camera, { mode = 'fixed', height = 6, dist = 5, yaw = 0, look = 0.6, ahead = 0, focus = null, read = null, ortho = null, lag = 4, leash = null } = {}) {
  const st = { yaw, target: new THREE.Vector3(), pos: new THREE.Vector3(), first: true, near: 0, anchor: leash ? leash.anchor.clone() : null };
  st.update = (dt, rider, ride) => {
    const p = rider.position;
    const port = camera.aspect < 1 ? (st.portrait ?? 1) : 1;
    let h = height * port, d = dist * port, tgt = p.clone(), y = st.yaw, zoom = ortho ? ortho.zoom : 1;
    tgt.y *= 0.4;
    const fwdYaw = mode === 'chase' ? st.yaw : yaw;
    // phones (portrait): sit right above the rider and follow tightly, no leash box, no look-ahead
    const rigid = camera.aspect < 1 && st.rigidPortrait;
    if (rigid && st.anchor) st.anchor.set(p.x, 0, p.z);
    if (rigid) { /* tgt is the rider */ }
    else if (st.anchor) {
      // camera holds still; only drag the anchor when the rider pushes past a box sized to the view
      const D = Math.hypot(h, d), pitch = Math.atan2(h, d), vf = THREE.MathUtils.degToRad(camera.fov);
      const halfW = D * Math.tan(vf / 2) * camera.aspect, halfH = (D * Math.tan(vf / 2)) / Math.sin(pitch);
      const bx = halfW * (leash.boxX ?? 0.6), bzF = halfH * (leash.boxFar ?? 0.45), bzN = halfH * (leash.boxNear ?? 0.5);
      const Fx = Math.sin(fwdYaw), Fz = Math.cos(fwdYaw), Rx = -Fz, Rz = Fx;
      const ex = p.x - st.anchor.x, ez = p.z - st.anchor.z;
      const ox = ex * Rx + ez * Rz, oz = ex * Fx + ez * Fz;
      const mx = ox > bx ? ox - bx : ox < -bx ? ox + bx : 0, mz = oz > bzF ? oz - bzF : oz < -bzN ? oz + bzN : 0;
      st.anchor.x += Rx * mx + Fx * mz; st.anchor.z += Rz * mx + Fz * mz;
      tgt.set(st.anchor.x, 0, st.anchor.z);
    } else { tgt.x += Math.sin(fwdYaw) * ahead; tgt.z += Math.cos(fwdYaw) * ahead; }
    if (!rigid) {
      tgt.x += Math.sin(ride.heading) * look * Math.max(0, ride.speed) * 0.3;
      tgt.z += Math.cos(ride.heading) * look * Math.max(0, ride.speed) * 0.3;
    }
    if (mode === 'chase') st.yaw += wrapAngle(ride.heading - st.yaw) * (1 - Math.exp(-dt * 1.8));
    let k = 0;
    if (focus) {
      k = smooth(focus.radius, focus.radius * 0.35, Math.hypot(p.x - focus.pos.x, p.z - focus.pos.z));
      tgt.lerp(focus.pos, k * (focus.pull ?? 0.55));
      h = lerp(h, focus.height ?? h * 0.6, k); d = lerp(d, focus.dist ?? d * 0.6, k);
      if (ortho) zoom = lerp(zoom, focus.zoom ?? zoom * 1.6, k);
      if (mode === 'chase' && focus.yaw !== undefined) st.yaw += wrapAngle(focus.yaw - st.yaw) * (1 - Math.exp(-dt * 2.5 * k));
    }
    // reading pose: frame the card so it fills the screen when the rider is in front of it
    let rk = 0, rPos = null, rTgt = null;
    if (read) {
      const ry = read.yaw || 0, c = read.center;
      const zc = read.zone || c, fx = zc.x - Math.sin(ry) * (read.front ?? 1.6), fz = zc.z - Math.cos(ry) * (read.front ?? 1.6);
      rk = smooth(read.radius ?? 2.6, (read.radius ?? 2.6) * 0.35, Math.hypot(p.x - fx, p.z - fz));
      // also hold the reading view while the rider is on (or right at the edge of) the card itself
      const dx = p.x - c.x, dz = p.z - c.z, cu = dx * Math.cos(ry) - dz * Math.sin(ry), cv = dx * Math.sin(ry) + dz * Math.cos(ry);
      const out = Math.hypot(Math.max(0, Math.abs(cu) - read.w / 2), Math.max(0, Math.abs(cv) - read.d / 2));
      rk = Math.max(rk, smooth(read.onMargin ?? 0.7, 0.1, out));
      if (read.onlyOn) {
        // only when the rider is properly on the card (measured at its home spot), or while something holds the view
        const zx = p.x - zc.x, zz = p.z - zc.z, zu = zx * Math.cos(ry) - zz * Math.sin(ry), zv = zx * Math.sin(ry) + zz * Math.cos(ry);
        const ex = Math.abs(zu) - read.w / 2, ez = Math.abs(zv) - read.d / 2;
        const sd = ex > 0 || ez > 0 ? Math.hypot(Math.max(0, ex), Math.max(0, ez)) : Math.max(ex, ez);
        rk = Math.max(smooth(0.05, -0.22, sd), read.hold || 0);
        // riding around close to the card: pull the normal camera in a little (fades out ~nearRange away)
        if (read.nearZoom) {
          const nk = smooth(read.nearRange ?? 1.2, 0.1, sd) * (1 - rk);
          tgt.lerp(new THREE.Vector3(p.x * 0.45 + zc.x * 0.55, 0, p.z * 0.45 + zc.z * 0.55), nk); // aim between rider and card
          h *= 1 - read.nearZoom * nk; d *= 1 - read.nearZoom * nk;
        }
      }
      const asp = camera.aspect, pitch = asp < 1 ? (read.pitchPortrait ?? read.pitch ?? 1.1) : (read.pitch ?? 1.1), vf = THREE.MathUtils.degToRad(camera.fov);
      const hf = 2 * Math.atan(Math.tan(vf / 2) * asp), fill = read.fill ?? 1.25;
      const D = Math.max((read.w * (asp < 1 ? (read.fillPortrait ?? fill) : fill) / 2) / Math.tan(hf / 2), (read.d * Math.sin(pitch) * fill / 2) / Math.tan(vf / 2));
      rPos = new THREE.Vector3(c.x - Math.sin(ry) * Math.cos(pitch) * D, c.y + Math.sin(pitch) * D, c.z - Math.cos(ry) * Math.cos(pitch) * D);
      rTgt = c.clone().add(new THREE.Vector3(-Math.sin(ry) * (read.shift ?? 0.35), -0.3, -Math.cos(ry) * (read.shift ?? 0.35)));
      if (mode === 'chase') st.yaw += wrapAngle(ry - st.yaw) * (1 - Math.exp(-dt * 3 * rk));
    }
    st.near = Math.max(k, rk);
    y = mode === 'chase' ? st.yaw : yaw;
    const want = new THREE.Vector3(tgt.x - Math.sin(y) * d, tgt.y + h, tgt.z - Math.cos(y) * d);
    if (rk > 0) { want.lerp(rPos, rk); tgt.lerp(rTgt, rk); }
    const f = st.first ? 1 : 1 - Math.exp(-dt * (rigid ? st.rigidPortrait : lag));
    st.pos.lerp(want, f); st.target.lerp(tgt, f); st.first = false;
    camera.position.copy(st.pos); camera.lookAt(st.target.x, st.target.y + 0.3, st.target.z);
    st.readK = rk;
    if (ortho) { camera.zoom = lerp(camera.zoom, zoom, f); camera.updateProjectionMatrix(); }
  };
  return st;
}

// ---------------------------------------------------------------- card links (hover + click/tap)
export function cardLinks(renderer, camera, card) {
  const ray = new THREE.Raycaster(), v = new THREE.Vector2();
  const { faceMesh, links, w, h } = card.userData;
  const hit = (cx, cy) => {
    const r = renderer.domElement.getBoundingClientRect();
    v.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(v, camera);
    const i = ray.intersectObject(faceMesh, false)[0];
    if (!i) return null;
    const px = i.uv.x * w, py = (1 - i.uv.y) * h;
    return links.find((l) => px > l.x0 && px < l.x1 && py > l.y0 && py < l.y1) || null;
  };
  // hover: pointer cursor + a hairline underline drawn onto the card itself
  const tex = faceMesh.material.map, cv = tex.image, g = cv.getContext('2d');
  const clean = g.getImageData(0, 0, cv.width, cv.height);
  let cur = null;
  const mark = (l) => {
    if (l === cur) return; cur = l;
    g.putImageData(clean, 0, 0);
    if (l) { g.fillStyle = 'rgba(38,37,34,.75)'; g.fillRect(l.x0 + 10, l.y1 - 6, l.x1 - l.x0 - 20, 2.5); }
    tex.needsUpdate = true;
  };
  renderer.domElement.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const l = hit(e.clientX, e.clientY);
    renderer.domElement.style.cursor = l ? 'pointer' : ''; mark(l);
  });
  return (cx, cy) => { const l = hit(cx, cy); if (l) window.open(l.url, l.url.startsWith('mailto') ? '_self' : '_blank'); };
}

// ---------------------------------------------------------------- scaffolding
export function makeRenderer({ shadows = true, toneMapping = THREE.ACESFilmicToneMapping, exposure = 1 } = {}) {
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  r.setPixelRatio(Math.min(devicePixelRatio, 2));
  r.setSize(innerWidth, innerHeight);
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = toneMapping; r.toneMappingExposure = exposure;
  if (shadows) { r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; }
  document.body.appendChild(r.domElement);
  return r;
}

export function hud({ title, sub, dark = false, cycle = false, back: showBack = true, stick = 'float' }) {
  const ink = dark ? 'rgba(235,232,225,.75)' : 'rgba(50,48,44,.6)';
  const el = document.createElement('div');
  el.innerHTML = `<div style="font:500 11px/1.5 Inter,system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase">${title}</div>
    <div style="font:italic 15px/1.3 'Cormorant Garamond',Georgia,serif;opacity:.8">${sub}</div>`;
  Object.assign(el.style, { position: 'fixed', left: '16px', top: '14px', color: ink, pointerEvents: 'none', zIndex: 4 });
  const back = document.createElement('a'); back.href = './'; back.textContent = '← all renditions';
  Object.assign(back.style, { position: 'fixed', right: '16px', top: '14px', color: ink, font: '400 12px Inter,system-ui,sans-serif', textDecoration: 'none', zIndex: 4 });
  const hint = document.createElement('div');
  const touch = isTouch();
  hint.textContent = touch ? (stick === 'fixed' ? 'use the stick to ride' : 'drag anywhere to ride') : '← ↑ → ↓  to ride' + (cycle ? '   ·   space to switch' : '') + (stick === 'fixed' ? '   ·   x jump   ·   z boost' : '');
  Object.assign(hint.style, { position: 'fixed', left: 0, right: 0, bottom: '28px', textAlign: 'center', color: ink, font: '400 13px Inter,system-ui,sans-serif', letterSpacing: '.12em', transition: 'opacity 1.2s', pointerEvents: 'none', zIndex: 4 });
  document.body.append(el, back, hint);
  if (!title || new URLSearchParams(location.search).has('embed')) el.remove();
  if (!showBack || new URLSearchParams(location.search).has('embed')) back.remove();
  return { hideHint: () => (hint.style.opacity = 0) };
}

// Standard loop. `tick(dt, t)` runs before render.
export function run(renderer, scene, camera, tick) {
  const clock = new THREE.Clock();
  const resize = () => {
    renderer.setSize(innerWidth, innerHeight);
    if (camera.isPerspectiveCamera) camera.aspect = innerWidth / innerHeight;
    else { const a = innerWidth / innerHeight, s = camera.userData.size; camera.left = -s * a; camera.right = s * a; camera.top = s; camera.bottom = -s; }
    camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize); resize();
  renderer.setAnimationLoop(() => { const dt = Math.min(clock.getDelta(), 1 / 20); tick(dt, clock.elapsedTime); renderer.render(scene, camera); });
}

// Optional scripted demo drive (used for ?demo screenshots).
export function demoInput(inp, now = () => performance.now()) {
  const p = new URLSearchParams(location.search);
  if (!p.has('demo')) return inp;
  const steps = (p.get('demo') || 'u:2.2').split(',').map((s) => { const [k, t] = s.split(':'); return { k, t: +t }; });
  const start = now();
  const read = () => {
    let el = (now() - start) / 1000, cur = null;
    for (const s of steps) { if (el < s.t) { cur = s.k; break; } el -= s.t; }
    const x = cur && cur.includes('r') ? 1 : cur && cur.includes('l') ? -1 : 0;
    const y = cur && cur.includes('u') ? 1 : cur && cur.includes('d') ? -1 : 0;
    inp.x = x; inp.y = y; inp.touched = !!cur; return inp;
  };
  return Object.assign(inp, { read });
}

// Small DOM sheet with the card's links, shown on narrow screens while reading the card.
export function linkSheet() {
  const el = document.createElement('div');
  Object.assign(el.style, { position: 'fixed', left: '50%', bottom: '64px', transform: 'translate(-50%, 8px)', display: 'flex', flexWrap: 'wrap', justifyContent: 'center', maxWidth: '92vw', boxSizing: 'border-box', gap: '6px 12px', padding: '10px 18px', background: 'rgba(252,251,248,.92)', border: '1px solid rgba(60,58,52,.12)', borderRadius: '2px', boxShadow: '0 6px 18px -12px rgba(40,35,25,.4)', font: '400 13px Inter,system-ui,sans-serif', letterSpacing: '.08em', color: '#6f6b63', opacity: 0, transition: 'opacity .4s, transform .4s', pointerEvents: 'none', zIndex: 6 });
  document.body.appendChild(el);
  let shown = false, cur = null;
  const fill = (links) => {
    cur = links; el.innerHTML = '';
    links.forEach((l, i) => {
      if (i && links.length <= 4) { const d = document.createElement('span'); d.textContent = '·'; el.appendChild(d); }
      const a = document.createElement('a'); a.textContent = l.label; a.href = l.url || '#';
      if (l.url && !l.url.startsWith('mailto') && !l.url.startsWith('/')) { a.target = '_blank'; a.rel = 'noopener'; }
      if (l.action) a.addEventListener('click', (e) => { e.preventDefault(); l.action(); });
      Object.assign(a.style, { color: '#262522', textDecoration: 'none' }); el.appendChild(a);
    });
  };
  fill(CARD.links);
  return (k, links) => {
    if (links && links !== cur) fill(links);
    const want = k > 0.75 && innerWidth < 760;
    if (want === shown) return; shown = want;
    el.style.opacity = want ? 1 : 0; el.style.transform = `translate(-50%, ${want ? 0 : 8}px)`; el.style.pointerEvents = want ? 'auto' : 'none';
  };
}
