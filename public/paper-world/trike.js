// Round 3: five small, cute tricycle "polys". Chibi proportions (big head, tiny body).
// Each style shares one skeleton (pedalling legs via IK, steering fork, rolling wheels).
import { THREE, paperTexture, addOutlines } from './common.js';

const UP = new THREE.Vector3(0, 1, 0);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function segGeo(r, seg) { const g = new THREE.CylinderGeometry(r, r * 0.9, 1, seg); g.translate(0, 0.5, 0); return g; }
export function placeSeg(m, a, b) {
  const d = new THREE.Vector3().subVectors(b, a); const len = d.length();
  m.position.copy(a); m.quaternion.setFromUnitVectors(UP, d.divideScalar(len || 1)); m.scale.set(1, len, 1);
}
export function ik(a, c, l1, l2, pole, mid, end) {
  const d = new THREE.Vector3().subVectors(c, a); let len = d.length(); const dir = d.normalize();
  len = Math.min(len, l1 + l2 - 1e-3);
  const x = (l1 * l1 - l2 * l2 + len * len) / (2 * len), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const p = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
  mid.copy(a).addScaledVector(dir, x).addScaledVector(p, h); end.copy(a).addScaledVector(dir, len);
}

export function paper(c, o = {}) {
  return new THREE.MeshStandardMaterial({ color: c, roughness: 1, map: paperTexture({ noise: o.noise ?? 12 }), flatShading: !!o.flat });
}

export function buildTrike(cfg) {
  const seg = cfg.seg || 16, m = cfg.m;
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const M = (geo, mat, parent = body) => { const o = new THREE.Mesh(geo, mat); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
  const frontR = 0.2, rearR = 0.12, onUpdate = [];

  function wheel(r, parent) {
    const g = new THREE.Group(); parent.add(g);
    if (cfg.wheel === 'disc') { // wooden-toy disc
      M(new THREE.CylinderGeometry(r, r, 0.06, seg), m.tire, g).rotation.z = Math.PI / 2;
      M(new THREE.CylinderGeometry(r * 0.35, r * 0.35, 0.075, seg), m.hub, g).rotation.z = Math.PI / 2;
    } else if (cfg.wheel === 'hex') { // faceted
      const t = M(new THREE.TorusGeometry(r - 0.035, 0.035, 4, 6), m.tire, g); t.rotation.y = Math.PI / 2;
      M(new THREE.CylinderGeometry(0.035, 0.035, 0.06, 6), m.hub, g).rotation.z = Math.PI / 2;
      for (let i = 0; i < 3; i++) M(new THREE.BoxGeometry(0.014, (r - 0.04) * 2, 0.02), m.hub, g).rotation.x = (i / 3) * Math.PI;
    } else { // 'fat' bubbly or 'thin'
      const tube = cfg.wheel === 'fat' ? 0.048 : 0.026;
      const t = M(new THREE.TorusGeometry(r - tube, tube, Math.max(6, seg / 2), seg * 2), m.tire, g); t.rotation.y = Math.PI / 2;
      M(new THREE.SphereGeometry(cfg.wheel === 'fat' ? 0.055 : 0.035, seg, seg / 2), m.hub, g).scale.set(1.2, 1, 1);
      if (cfg.wheel === 'fat') { const d = M(new THREE.CylinderGeometry(r - tube * 1.6, r - tube * 1.6, 0.02, seg), m.hub, g); d.rotation.z = Math.PI / 2; }
      else for (let i = 0; i < 3; i++) M(new THREE.BoxGeometry(0.01, (r - 0.03) * 2, 0.016), m.hub, g).rotation.x = (i / 3) * Math.PI;
    }
    return g;
  }

  // rear axle + wheels + step
  const rear = [-1, 1].map((s) => { const w = wheel(rearR, body); w.position.set(s * 0.22, rearR, -0.26); return w; });
  const ax = M(new THREE.CylinderGeometry(0.016, 0.016, 0.44, 8), m.frame); ax.rotation.z = Math.PI / 2; ax.position.set(0, rearR, -0.26);
  if (cfg.frame === 'block') {
    M(new THREE.BoxGeometry(0.36, 0.05, 0.12), m.frame).position.set(0, 0.16, -0.26);
    const beam = M(new THREE.BoxGeometry(0.07, 0.07, 0.56), m.frame); beam.position.set(0, 0.25, 0.0); beam.rotation.x = -0.35;
  } else {
    M(new THREE.BoxGeometry(0.34, 0.025, 0.11), m.frame).position.set(0, 0.17, -0.28);
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.17, -0.26), new THREE.Vector3(0, 0.22, -0.06), new THREE.Vector3(0, 0.33, 0.16), new THREE.Vector3(0, 0.44, 0.26)]);
    M(new THREE.TubeGeometry(curve, 12, cfg.frameR || 0.026, cfg.flat ? 5 : 8), m.frame);
  }
  const seat = cfg.frame === 'block' ? M(new THREE.BoxGeometry(0.16, 0.05, 0.15), m.seat) : M(new THREE.SphereGeometry(0.09, seg, seg / 2), m.seat);
  seat.position.set(0, 0.34, -0.09); if (cfg.frame !== 'block') seat.scale.set(1, 0.38, 1);

  // fork + front wheel + bars
  const fork = new THREE.Group(); fork.position.set(0, 0, 0.3); body.add(fork);
  const front = wheel(frontR, fork); front.position.y = frontR;
  [-1, 1].forEach((s) => placeSeg(M(segGeo(0.016, 6), m.frame, fork), new THREE.Vector3(s * 0.045, frontR, 0), new THREE.Vector3(s * 0.02, 0.44, -0.03)));
  placeSeg(M(segGeo(0.02, 8), m.frame, fork), new THREE.Vector3(0, 0.43, -0.03), new THREE.Vector3(0, 0.52, -0.07));
  const bar = M(new THREE.CylinderGeometry(0.014, 0.014, 0.32, 8), m.frame, fork); bar.rotation.z = Math.PI / 2; bar.position.set(0, 0.52, -0.07);
  const grips = [-1, 1].map((s) => { const g = M(new THREE.SphereGeometry(0.026, 8, 6), m.grip, fork); g.scale.set(1.6, 1, 1); g.position.set(s * 0.16, 0.52, -0.07); return g; });
  const pedals = [-1, 1].map((s) => {
    M(new THREE.BoxGeometry(0.012, 0.012, 0.07), m.frame, front).position.set(s * 0.06, 0, s * 0.035);
    const p = M(new THREE.BoxGeometry(0.05, 0.016, 0.04), m.pedal, front); p.position.set(s * 0.08, 0, s * 0.065); return p;
  });

  // the kid: chibi proportions
  const torso = cfg.flat ? M(new THREE.DodecahedronGeometry(0.105, 0), m.shirt) : M(new THREE.CapsuleGeometry(0.095, 0.08, 4, seg), m.shirt);
  torso.position.set(0, 0.49, -0.07); torso.rotation.x = 0.15; if (cfg.flat) torso.scale.set(1, 1.15, 0.95);
  const head = new THREE.Group(); head.position.set(0, 0.74, -0.04); body.add(head);
  const headGeo = cfg.flat ? new THREE.IcosahedronGeometry(0.17, 1) : cfg.peg ? new THREE.SphereGeometry(0.165, seg, seg) : new THREE.SphereGeometry(0.17, seg, seg);
  M(headGeo, m.skin, head);
  if (cfg.eyes !== false) [-1, 1].forEach((s) => M(new THREE.SphereGeometry(0.016, 8, 6), m.eye, head).position.set(s * 0.058, -0.005, 0.158));
  if (cfg.cheeks) [-1, 1].forEach((s) => { const c = M(new THREE.CircleGeometry(0.022, 12), m.cheek, head); c.position.set(s * 0.095, -0.045, 0.138); c.lookAt(c.position.clone().multiplyScalar(3)); c.castShadow = false; });
  hats[cfg.hat || 'none'](head, m, M, seg, cfg, onUpdate);

  const legGeo = segGeo(cfg.limbR || 0.034, cfg.flat ? 5 : 8), armGeo = segGeo((cfg.limbR || 0.034) * 0.8, cfg.flat ? 5 : 8);
  const L = {
    thigh: [M(legGeo, m.pants), M(legGeo, m.pants)], shin: [M(legGeo, m.legs || m.pants), M(legGeo, m.legs || m.pants)],
    upper: [M(armGeo, m.shirt), M(armGeo, m.shirt)], fore: [M(armGeo, m.arms || m.shirt), M(armGeo, m.arms || m.shirt)],
    foot: [M(new THREE.SphereGeometry(0.035, 8, 6), m.shoe), M(new THREE.SphereGeometry(0.035, 8, 6), m.shoe)],
    hand: [M(new THREE.SphereGeometry(0.03, 8, 6), m.skin), M(new THREE.SphereGeometry(0.03, 8, 6), m.skin)],
    knee: [M(new THREE.SphereGeometry(cfg.limbR || 0.034, 8, 6), m.pants), M(new THREE.SphereGeometry(cfg.limbR || 0.034, 8, 6), m.pants)],
  };
  L.foot.forEach((f) => f.scale.set(1, 0.8, 1.4));
  if (cfg.extras) cfg.extras({ body, head, M, m, seg, onUpdate, root });

  const mid = new THREE.Vector3(), end = new THREE.Vector3(), pole = new THREE.Vector3(0, 0.7, 1).normalize();
  let fa = 0, ra = 0, t = 0;
  function update(dt, speed, steer) {
    t += dt; fa += (speed * dt) / frontR; ra += (speed * dt) / rearR;
    front.rotation.x = fa; rear.forEach((w) => (w.rotation.x = ra));
    fork.rotation.y = -steer * 0.5;
    head.rotation.y = -steer * 0.3 + Math.sin(t * 0.6) * 0.06; head.rotation.z = Math.sin(t * 1.3) * 0.03;
    body.position.y = Math.abs(Math.sin(fa)) * 0.01 * clamp(Math.abs(speed), 0, 1);
    body.rotation.z = steer * clamp(Math.abs(speed) / 3, 0, 1) * 0.08;
    root.updateMatrixWorld(true);
    [0, 1].forEach((i) => {
      const s = i ? 1 : -1;
      const hip = new THREE.Vector3(s * 0.055, 0.4, -0.08);
      const pw = body.worldToLocal(pedals[i].getWorldPosition(new THREE.Vector3())).add(new THREE.Vector3(0, 0.03, 0));
      ik(hip, pw, 0.2, 0.2, pole, mid, end);
      placeSeg(L.thigh[i], hip, mid); placeSeg(L.shin[i], mid, end); L.knee[i].position.copy(mid);
      L.foot[i].position.copy(end).add(new THREE.Vector3(0, 0.01, 0.015));
      const sh = new THREE.Vector3(s * 0.1, 0.55, -0.06);
      const gw = body.worldToLocal(grips[i].getWorldPosition(new THREE.Vector3()));
      ik(sh, gw, 0.15, 0.15, new THREE.Vector3(s, -1, -0.3).normalize(), mid, end);
      placeSeg(L.upper[i], sh, mid); placeSeg(L.fore[i], mid, end); L.hand[i].position.copy(end);
    });
    onUpdate.forEach((f) => f(dt, speed, t));
  }
  update(0, 0, 0);
  if (cfg.outline) addOutlines(root, cfg.outline);
  root.userData = { update, head, body, wheelsLocal: [new THREE.Vector3(-0.22, 0, -0.26), new THREE.Vector3(0.22, 0, -0.26), new THREE.Vector3(0, 0, 0.3)] };
  return root;
}

export const hats = {
  none() {},
  beanie(head, m, M, seg) {
    const b = M(new THREE.SphereGeometry(0.178, seg, seg / 2, 0, Math.PI * 2, 0, Math.PI / 2.1), m.hat, head); b.position.y = 0.01; b.rotation.x = -0.18;
    const rim = M(new THREE.TorusGeometry(0.168, 0.022, 6, seg * 2), m.hat, head); rim.rotation.x = Math.PI / 2 - 0.18; rim.position.set(0, 0.035, -0.006);
    M(new THREE.SphereGeometry(0.05, seg, seg / 2), m.hat, head).position.set(0, 0.2, -0.04);
  },
  paper(head, m, M) { // folded paper party-hat
    const c = M(new THREE.ConeGeometry(0.1, 0.19, 5), m.hat, head); c.position.set(0.04, 0.215, -0.02); c.rotation.z = -0.3;
  },
  peg(head, m, M, seg) { // painted-on hair, wooden-toy style
    const h = M(new THREE.SphereGeometry(0.17, seg, seg / 2, 0, Math.PI * 2, 0, Math.PI / 2.4), m.hat, head); h.position.y = 0.006; h.rotation.x = -0.35;
  },
  helmet(head, m, M, seg) {
    const h = M(new THREE.SphereGeometry(0.19, seg, seg / 2, 0, Math.PI * 2, 0, Math.PI / 2), m.hat, head); h.position.y = 0.0; h.rotation.x = -0.2; h.scale.set(1, 0.95, 1.08);
    const v = M(new THREE.BoxGeometry(0.06, 0.02, 0.3), m.hat2 || m.hat, head); v.position.set(0, 0.175, -0.01); v.rotation.x = -0.2;
  },
  cap(head, m, M, seg) {
    const c = M(new THREE.SphereGeometry(0.176, seg, seg / 2, 0, Math.PI * 2, 0, Math.PI / 2), m.hat, head); c.position.y = 0.012; c.rotation.x = -0.12;
    const b = M(new THREE.CylinderGeometry(0.12, 0.12, 0.014, seg, 1, false, -Math.PI / 2, Math.PI), m.hat, head); b.position.set(0, 0.03, 0.12); b.rotation.x = 0.1;
  },
};

// -------------------------------------------------------------------- extras
function balloon({ body, M, m, onUpdate }) {
  const g = new THREE.Group(); g.position.set(0.12, 0.2, -0.3); body.add(g);
  const bal = new THREE.Group(); g.add(bal);
  const b = M(new THREE.SphereGeometry(0.16, 20, 16), m.balloon, bal); b.scale.set(1, 1.15, 1); b.position.y = 1.0;
  M(new THREE.ConeGeometry(0.025, 0.04, 8), m.balloon, bal).position.y = 0.82;
  const str = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.8, 0)]), new THREE.LineBasicMaterial({ color: 0x8d877c }));
  bal.add(str);
  let lean = 0;
  onUpdate.push((dt, speed, t) => {
    lean += (clamp(-speed * 0.18, -0.5, 0.5) - lean) * (1 - Math.exp(-dt * 2));
    bal.rotation.x = lean + Math.sin(t * 1.4) * 0.05; bal.rotation.z = Math.sin(t * 0.9) * 0.08;
  });
}
function flag({ body, M, m, onUpdate }) {
  const pole = M(new THREE.CylinderGeometry(0.007, 0.007, 1.0, 6), m.frame); pole.position.set(-0.2, 0.62, -0.3);
  const pen = new THREE.Group(); pen.position.set(-0.2, 1.1, -0.3); body.add(pen);
  const sh = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0, -0.13), new THREE.Vector2(0.22, -0.065)]);
  const p = M(new THREE.ShapeGeometry(sh), m.flag, pen); p.material = m.flag; p.material.side = THREE.DoubleSide; p.rotation.y = Math.PI / 2;
  let ph = 0, sp = 0;
  onUpdate.push((dt, speed) => {
    sp += (Math.abs(speed) - sp) * Math.min(1, dt * 3);          // eased speed, no jumps
    ph += dt * (2.0 + sp * 1.2);                                  // rad/s: ~0.3 Hz idle -> ~0.8 Hz at full speed
    const amp = 0.12 + Math.min(0.16, sp * 0.07);
    pen.rotation.y = Math.sin(ph) * amp + Math.sin(ph * 2.3 + 1) * amp * 0.2;
  });
}
function scarf({ body, M, m, onUpdate }) {
  const ring = M(new THREE.TorusGeometry(0.075, 0.025, 6, 16), m.scarf); ring.rotation.x = Math.PI / 2; ring.position.set(0, 0.6, -0.05);
  const tail = new THREE.Group(); tail.position.set(0.04, 0.6, -0.12); body.add(tail);
  const a = M(new THREE.BoxGeometry(0.05, 0.015, 0.16), m.scarf, tail); a.position.z = -0.08;
  onUpdate.push((dt, speed, t) => { tail.rotation.x = -0.9 + Math.min(0.85, Math.abs(speed) * 0.3) + Math.sin(t * 9) * 0.06 * Math.min(1, Math.abs(speed)); tail.rotation.y = Math.sin(t * 5) * 0.15; });
}

// -------------------------------------------------------------------- the five
export const TRIKES = [
  {
    id: 'bubble', name: 'Bubble', blurb: 'Round and squishy, with fat donut tyres and a pom-pom beanie. All white.',
    build: () => {
      const w = paper(0xfcfbf8), a = paper(0xf1eee8);
      return buildTrike({ seg: 20, wheel: 'fat', hat: 'beanie', limbR: 0.04, frameR: 0.032, m: { frame: w, tire: a, hub: w, seat: a, grip: a, pedal: a, shirt: a, pants: w, legs: w, skin: w, eye: paper(0x3a3834), hat: a, shoe: a } });
    },
  },
  {
    id: 'facet', name: 'Low-poly', blurb: 'Folded facets, hexagonal wheels, a paper party hat and hairline creases.',
    build: () => {
      const f = (c) => paper(c, { flat: true });
      const w = f(0xfdfcf9), a = f(0xefece5);
      return buildTrike({ seg: 6, flat: true, wheel: 'hex', hat: 'paper', eyes: false, m: { frame: w, tire: a, hub: w, seat: a, grip: a, pedal: a, shirt: a, pants: w, skin: w, hat: a, shoe: a }, outline: { color: 0xd8d2c6, angle: 20 } });
    },
  },
  {
    id: 'toy', name: 'Wooden toy', blurb: 'A peg-doll rider on a chunky birch trike with disc wheels.',
    build: () => {
      const birch = paper(0xe9d9bd, { noise: 16 }), pale = paper(0xf6efe2), dark = paper(0xc9b08c);
      return buildTrike({ seg: 18, wheel: 'disc', frame: 'block', hat: 'peg', peg: true, limbR: 0.036, m: { frame: birch, tire: pale, hub: dark, seat: dark, grip: dark, pedal: dark, shirt: pale, pants: birch, skin: pale, eye: paper(0x4a4038), hat: dark, shoe: dark } });
    },
  },
  {
    id: 'muted', name: 'Muted colour', blurb: 'Sage sweater, clay cap, slate-blue trike, rosy cheeks, and a little pennant flag that flutters as you ride.',
    build: () => buildTrike({
      seg: 18, wheel: 'thin', hat: 'cap', cheeks: true, extras: flag,
      m: { frame: paper(0x8395aa), tire: paper(0x57534d), hub: paper(0xe9e2d3), seat: paper(0xe9e2d3), grip: paper(0xe9e2d3), pedal: paper(0x57534d), shirt: paper(0xa3b39d), pants: paper(0xdccfb7), legs: paper(0xf0dccb), arms: paper(0xa3b39d), skin: paper(0xf2dfcf), eye: paper(0x3a3834), cheek: new THREE.MeshBasicMaterial({ color: 0xe8b4a0, transparent: true, opacity: 0.7 }), hat: paper(0xc98a6c), shoe: paper(0x6b625a), flag: paper(0xd9a48a) },
    }),
  },
  {
    id: 'balloon', name: 'Balloon', blurb: 'A tiny helmeted kid trailing a white paper balloon that sways behind the trike.',
    build: () => {
      const w = paper(0xfcfbf8), a = paper(0xf0ede6);
      return buildTrike({ seg: 18, wheel: 'thin', hat: 'helmet', scarfless: true, extras: (ctx) => { balloon(ctx); scarf(ctx); }, m: { frame: w, tire: paper(0xe4e0d8), hub: w, seat: a, grip: a, pedal: a, shirt: a, pants: w, skin: w, eye: paper(0x3a3834), hat: w, hat2: a, shoe: a, balloon: paper(0xffffff, { noise: 6 }), scarf: paper(0xe9e5dd) } });
    },
  },
];
