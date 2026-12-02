// Four more little rides for the muted kid: pedal car, kick scooter, snail, prop plane.
// Same rider interface as buildTrike: root.userData = { update(dt, speed, steer), body, head, wheelsLocal }.
import { THREE } from './common.js';
import { paper, segGeo, placeSeg, ik, hats } from './trike.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// the muted palette, shared with the "Muted colour" trike
const P = () => ({
  slate: paper(0x8395aa), sage: paper(0xa3b39d), clay: paper(0xc98a6c), rose: paper(0xd9a48a),
  cream: paper(0xe9e2d3), oat: paper(0xdccfb7), tire: paper(0x57534d), shoe: paper(0x6b625a),
  skin: paper(0xf2dfcf), legs: paper(0xf0dccb), eye: paper(0x3a3834),
  cheek: new THREE.MeshBasicMaterial({ color: 0xe8b4a0, transparent: true, opacity: 0.7 }),
});

function base() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const M = (geo, mat, parent = body) => { const o = new THREE.Mesh(geo, mat); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
  return { root, body, M };
}

// the kid: same chibi proportions as the trikes. Limbs are posed each frame with setLeg/setArm.
function kid(M, parent, m, { torsoY, headY, z = -0.05, lean = 0.15, legs = true, hat = 'cap', legLen = 0.2 }) {
  const torso = M(new THREE.CapsuleGeometry(0.095, 0.08, 4, 18), m.sage, parent); torso.position.set(0, torsoY, z); torso.rotation.x = lean;
  const head = new THREE.Group(); head.position.set(0, headY, z + 0.02); parent.add(head);
  M(new THREE.SphereGeometry(0.17, 18, 18), m.skin, head);
  [-1, 1].forEach((s) => M(new THREE.SphereGeometry(0.016, 8, 6), m.eye, head).position.set(s * 0.058, -0.005, 0.158));
  [-1, 1].forEach((s) => { const c = M(new THREE.CircleGeometry(0.022, 12), m.cheek, head); c.position.set(s * 0.095, -0.045, 0.138); c.lookAt(c.position.clone().multiplyScalar(3)); c.castShadow = false; });
  hats[hat](head, { hat: m.clay, hat2: m.clay }, M, 18);
  const lg = segGeo(0.034, 8), ag = segGeo(0.027, 8);
  const L = {
    upper: [M(ag, m.sage, parent), M(ag, m.sage, parent)], fore: [M(ag, m.sage, parent), M(ag, m.sage, parent)],
    hand: [0, 1].map(() => M(new THREE.SphereGeometry(0.03, 8, 6), m.skin, parent)),
  };
  if (legs) Object.assign(L, {
    thigh: [M(lg, m.oat, parent), M(lg, m.oat, parent)], shin: [M(lg, m.legs, parent), M(lg, m.legs, parent)],
    knee: [0, 1].map(() => M(new THREE.SphereGeometry(0.034, 8, 6), m.oat, parent)),
    foot: [0, 1].map(() => { const f = M(new THREE.SphereGeometry(0.035, 8, 6), m.shoe, parent); f.scale.set(1, 0.8, 1.4); return f; }),
  });
  const mid = new THREE.Vector3(), end = new THREE.Vector3();
  return {
    torso, head,
    setLeg(i, hip, foot, pole = V(0, 0.7, 1).normalize()) {
      ik(hip, foot, legLen, legLen, pole, mid, end);
      placeSeg(L.thigh[i], hip, mid); placeSeg(L.shin[i], mid, end); L.knee[i].position.copy(mid);
      L.foot[i].position.copy(end).add(V(0, 0.01, 0.015));
    },
    setArm(i, sh, hand) {
      ik(sh, hand, 0.15, 0.15, V(i ? 1 : -1, -1, -0.3).normalize(), mid, end);
      placeSeg(L.upper[i], sh, mid); placeSeg(L.fore[i], mid, end); L.hand[i].position.copy(end);
    },
  };
}

function wheel(M, parent, r, w, m, hub) {
  const g = new THREE.Group(); parent.add(g);
  M(new THREE.CylinderGeometry(r, r, w, 18), m.tire, g).rotation.z = Math.PI / 2;
  const h = M(new THREE.CylinderGeometry(r * 0.5, r * 0.5, w + 0.006, 14), hub || m.cream, g); h.rotation.z = Math.PI / 2;
  return g;
}
const local = (body, obj) => body.worldToLocal(obj.getWorldPosition(new THREE.Vector3()));

// -------------------------------------------------------------------- pedal car
function buildCar() {
  const m = P(), { root, body, M } = base();
  const shell = M(new THREE.CapsuleGeometry(0.16, 0.3, 8, 20), m.clay); shell.rotation.x = Math.PI / 2; shell.scale.set(1.12, 1, 0.72); shell.position.set(0, 0.2, 0);
  // cream bumpers, headlights, side roundels
  [0.31, -0.31].forEach((z) => { const b = M(new THREE.CapsuleGeometry(0.03, 0.22, 4, 10), m.cream); b.rotation.z = Math.PI / 2; b.position.set(0, 0.14, z); });
  [-1, 1].forEach((s) => {
    M(new THREE.SphereGeometry(0.032, 12, 8), m.cream).position.set(s * 0.1, 0.25, 0.27);
    const r = M(new THREE.CircleGeometry(0.055, 18), m.cream); r.position.set(s * 0.181, 0.21, -0.02); r.rotation.y = s * Math.PI / 2;
  });
  const screen = M(new THREE.BoxGeometry(0.24, 0.07, 0.01), m.cream); screen.position.set(0, 0.35, 0.13); screen.rotation.x = -0.35;
  const wheels = [], steerers = [];
  [[-1, 0.2], [1, 0.2], [-1, -0.2], [1, -0.2]].forEach(([s, z]) => {
    const piv = new THREE.Group(); piv.position.set(s * 0.19, 0.085, z); body.add(piv);
    const w = wheel(M, piv, 0.085, 0.05, m); wheels.push(w); if (z > 0) steerers.push(piv);
  });
  const sw = new THREE.Group(); sw.position.set(0, 0.38, 0.06); sw.rotation.x = -1.0; body.add(sw);
  M(new THREE.TorusGeometry(0.06, 0.012, 6, 18), m.cream, sw);
  M(new THREE.CylinderGeometry(0.008, 0.008, 0.1, 6), m.cream, sw).position.set(0, 0, -0.05);
  const k = kid(M, body, m, { torsoY: 0.38, headY: 0.62, z: -0.1, legs: false });
  let a = 0, t = 0;
  function update(dt, speed, steer) {
    t += dt; a += (speed * dt) / 0.085; wheels.forEach((w) => (w.rotation.x = a));
    steerers.forEach((p) => (p.rotation.y = -steer * 0.45)); sw.rotation.z = steer * 0.9;
    body.position.y = Math.abs(Math.sin(t * 14)) * 0.008 * clamp(Math.abs(speed), 0, 1);
    body.rotation.z = steer * clamp(Math.abs(speed) / 3, 0, 1) * 0.06;
    k.head.rotation.y = -steer * 0.3 + Math.sin(t * 0.6) * 0.06;
    root.updateMatrixWorld(true);
    [0, 1].forEach((i) => {
      const s = i ? 1 : -1, ang = sw.rotation.z + (i ? 0 : Math.PI);
      const h = sw.localToWorld(V(Math.cos(ang) * 0.06, Math.sin(ang) * 0.06, 0)); body.worldToLocal(h);
      k.setArm(i, V(s * 0.1, 0.44, -0.11), h);
    });
  }
  update(0, 0, 0);
  root.userData = { update, body, head: k.head, wheelsLocal: [V(-0.19, 0, 0.2), V(0.19, 0, 0.2), V(-0.19, 0, -0.2), V(0.19, 0, -0.2)] };
  return root;
}

// -------------------------------------------------------------------- kick scooter
function buildScooter() {
  const m = P(), { root, body, M } = base();
  M(new THREE.BoxGeometry(0.11, 0.025, 0.42), m.slate).position.set(0, 0.075, -0.02);
  const rearW = wheel(M, body, 0.05, 0.035, m); rearW.position.set(0, 0.05, -0.22);
  const guard = M(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 14, 1, true, -Math.PI / 2, Math.PI * 0.7), m.slate); guard.rotation.z = Math.PI / 2; guard.position.set(0, 0.05, -0.22);
  const fork = new THREE.Group(); fork.position.set(0, 0, 0.2); body.add(fork);
  const frontW = wheel(M, fork, 0.05, 0.035, m); frontW.position.set(0, 0.05, 0.02);
  placeSeg(M(segGeo(0.016, 8), m.slate, fork), V(0, 0.05, 0.02), V(0, 0.64, -0.05));
  const bar = M(new THREE.CylinderGeometry(0.013, 0.013, 0.28, 8), m.slate, fork); bar.rotation.z = Math.PI / 2; bar.position.set(0, 0.64, -0.05);
  const grips = [-1, 1].map((s) => { const g = M(new THREE.SphereGeometry(0.024, 8, 6), m.cream, fork); g.scale.set(1.7, 1, 1); g.position.set(s * 0.14, 0.64, -0.05); return g; });
  // a little bell
  M(new THREE.SphereGeometry(0.022, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), m.rose, fork).position.set(0.07, 0.65, -0.05);
  const k = kid(M, body, m, { torsoY: 0.54, headY: 0.79, z: -0.06, lean: 0.22, legLen: 0.23 });
  let a = 0, t = 0, ph = 0, kick = 0;
  function update(dt, speed, steer) {
    t += dt; a += (speed * dt) / 0.05; rearW.rotation.x = frontW.rotation.x = a;
    fork.rotation.y = -steer * 0.4;
    kick += ((Math.abs(speed) > 0.2 ? 1 : 0) - kick) * Math.min(1, dt * 4);
    ph += dt * (3 + Math.abs(speed) * 1.6);
    body.rotation.z = steer * clamp(Math.abs(speed) / 3, 0, 1) * 0.14;
    k.head.rotation.y = -steer * 0.3 + Math.sin(t * 0.6) * 0.06;
    k.torso.rotation.x = 0.22 + Math.max(0, Math.sin(ph)) * 0.06 * kick;
    root.updateMatrixWorld(true);
    k.setLeg(0, V(-0.05, 0.43, -0.07), V(-0.03, 0.1, 0.02));
    const rest = V(0.04, 0.1, -0.12), push = V(0.1, 0.03 + Math.max(0, Math.sin(ph)) * 0.09, -0.12 - Math.cos(ph) * 0.12);
    k.setLeg(1, V(0.05, 0.43, -0.07), rest.lerp(push, kick));
    [0, 1].forEach((i) => k.setArm(i, V((i ? 1 : -1) * 0.1, 0.6, -0.05), local(body, grips[i])));
  }
  update(0, 0, 0);
  root.userData = { update, body, head: k.head, wheelsLocal: [V(0, 0, -0.22), V(0, 0, 0.22)] };
  return root;
}

// -------------------------------------------------------------------- snail
function buildSnail() {
  const m = P(), { root, body, M } = base();
  const foot = new THREE.Group(); body.add(foot);
  const f = M(new THREE.CapsuleGeometry(0.1, 0.5, 6, 20), m.cream, foot); f.rotation.x = Math.PI / 2; f.scale.set(1, 1, 0.42); f.position.set(0, 0.045, 0);
  const neck = new THREE.Group(); neck.position.set(0, 0.04, 0.3); body.add(neck);
  const n = M(new THREE.CapsuleGeometry(0.075, 0.12, 6, 16), m.cream, neck); n.rotation.x = 0.7; n.position.set(0, 0.07, 0.03);
  [-1, 1].forEach((s) => M(new THREE.SphereGeometry(0.012, 8, 6), m.eye, neck).position.set(s * 0.035, 0.12, 0.11));
  const smile = M(new THREE.TorusGeometry(0.02, 0.004, 4, 10, Math.PI), m.eye, neck); smile.position.set(0, 0.095, 0.118); smile.rotation.z = Math.PI;
  const stalks = [-1, 1].map((s) => {
    const g = new THREE.Group(); g.position.set(s * 0.03, 0.15, 0.06); neck.add(g);
    placeSeg(M(segGeo(0.01, 6), m.cream, g), V(0, 0, 0), V(s * 0.03, 0.14, 0.03));
    M(new THREE.SphereGeometry(0.024, 10, 8), m.cream, g).position.set(s * 0.03, 0.15, 0.03);
    M(new THREE.SphereGeometry(0.011, 8, 6), m.eye, g).position.set(s * 0.03, 0.155, 0.05);
    return g;
  });
  // shell: a clay ball, flattened side-to-side, with a cream spiral scored on each face
  const shellG = new THREE.Group(); shellG.position.set(0, 0.25, -0.08); body.add(shellG);
  M(new THREE.SphereGeometry(0.2, 24, 18), m.clay, shellG).scale.set(0.66, 1, 1);
  [-1, 1].forEach((s) => {
    const pts = []; for (let i = 0; i <= 60; i++) { const th = (i / 60) * Math.PI * 3.6, r = 0.17 * (1 - i / 66); pts.push(V(s * (0.132 * Math.sqrt(1 - (r / 0.2) ** 2) + 0.004), Math.sin(th) * r, Math.cos(th) * r)); }
    M(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.007, 5), m.cream, shellG);
  });
  // kid rides on top of the shell, legs dangling either side
  const k = kid(M, body, m, { torsoY: 0.55, headY: 0.79, z: -0.1, lean: 0.1, legLen: 0.14 });
  let t = 0, ph = 0, sp = 0;
  function update(dt, speed, steer) {
    t += dt; sp += (Math.abs(speed) - sp) * Math.min(1, dt * 3); ph += dt * (1 + sp * 4);
    foot.scale.z = 1 + Math.sin(ph) * 0.05 * Math.min(1, sp);
    shellG.position.y = 0.25 + Math.sin(ph) * 0.01 * Math.min(1, sp); shellG.rotation.z = Math.sin(ph * 0.5) * 0.04;
    neck.rotation.y = -steer * 0.35; neck.rotation.x = Math.sin(t * 1.2) * 0.05;
    stalks.forEach((g, i) => { g.rotation.z = Math.sin(t * 2.1 + i * 1.7) * 0.18; g.rotation.x = -sp * 0.15 + Math.sin(t * 1.6 + i) * 0.08; });
    k.head.rotation.y = -steer * 0.3 + Math.sin(t * 0.6) * 0.06;
    root.updateMatrixWorld(true);
    [0, 1].forEach((i) => {
      const s = i ? 1 : -1, swing = Math.sin(t * 2 + i * Math.PI) * 0.03;
      k.setLeg(i, V(s * 0.06, 0.47, -0.1), V(s * 0.15, 0.32, -0.02 + swing), V(0, 0.2, 1).normalize());
      k.setArm(i, V(s * 0.1, 0.6, -0.09), V(s * 0.09, 0.46, 0.06));
    });
  }
  update(0, 0, 0);
  root.userData = { update, body, head: k.head, wheelsLocal: [V(0, 0, -0.05)] };
  return root;
}

// -------------------------------------------------------------------- prop plane
function buildPlane() {
  const m = P(), { root, body, M } = base();
  const fus = M(new THREE.CapsuleGeometry(0.1, 0.42, 6, 18), m.cream); fus.rotation.x = Math.PI / 2; fus.position.set(0, 0.2, 0);
  M(new THREE.SphereGeometry(0.075, 14, 10), m.clay).position.set(0, 0.2, 0.31);
  const flat = (c) => paper(c, { flat: true });
  const wingM = flat(0x8395aa);
  [-1, 1].forEach((s) => {
    const w = M(new THREE.BoxGeometry(0.4, 0.018, 0.16), wingM); w.position.set(s * 0.22, 0.15, 0.05); w.rotation.z = s * 0.07;
    const st = M(new THREE.BoxGeometry(0.16, 0.012, 0.08), wingM); st.position.set(s * 0.1, 0.23, -0.33);
    placeSeg(M(segGeo(0.008, 5), m.tire), V(s * 0.1, 0.15, 0.1), V(s * 0.13, 0.05, 0.1));
  });
  const fin = M(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(-0.14, 0), new THREE.Vector2(-0.12, 0.15)])), m.sage);
  fin.material = m.sage.clone(); fin.material.side = THREE.DoubleSide; fin.rotation.y = -Math.PI / 2; fin.position.set(0, 0.24, -0.24);
  const prop = new THREE.Group(); prop.position.set(0, 0.2, 0.39); body.add(prop);
  M(new THREE.SphereGeometry(0.025, 10, 8), m.cream, prop);
  [0, 1].forEach((i) => { const g = new THREE.BoxGeometry(0.028, 0.13, 0.01); g.translate(0, 0.075, 0); const b = M(g, m.oat, prop); b.rotation.z = i * Math.PI; });
  const wheels = [-1, 1].map((s) => { const w = wheel(M, body, 0.05, 0.03, m); w.position.set(s * 0.13, 0.05, 0.1); return w; });
  const tail = wheel(M, body, 0.025, 0.02, m); tail.position.set(0, 0.025, -0.3);
  // kid in a little leather aviator helmet, with a trailing scarf
  const k = kid(M, body, m, { torsoY: 0.33, headY: 0.56, z: -0.06, lean: 0.05, hat: 'helmet', legs: false });
  const scarfR = M(new THREE.TorusGeometry(0.075, 0.022, 6, 16), m.rose); scarfR.rotation.x = Math.PI / 2; scarfR.position.set(0, 0.43, -0.06);
  const tailS = new THREE.Group(); tailS.position.set(0.04, 0.43, -0.13); body.add(tailS);
  M(new THREE.BoxGeometry(0.045, 0.012, 0.16), m.rose, tailS).position.z = -0.08;
  let a = 0, t = 0, sp = 0, spin = 0;
  function update(dt, speed, steer) {
    t += dt; a += (speed * dt) / 0.05; wheels.forEach((w) => (w.rotation.x = a)); tail.rotation.x = a * 2;
    sp += (Math.abs(speed) - sp) * Math.min(1, dt * 3);
    spin += dt * (5 + sp * 14); prop.rotation.z = spin;
    body.rotation.z = steer * clamp(sp / 3, 0, 1) * 0.22;
    tailS.rotation.x = 1.0 - Math.min(0.85, sp * 0.35) + Math.sin(t * 7) * 0.05 * Math.min(1, sp);
    tailS.rotation.y = Math.sin(t * 2.5) * 0.15;
    k.head.rotation.y = -steer * 0.3 + Math.sin(t * 0.6) * 0.06;
    [0, 1].forEach((i) => { const s = i ? 1 : -1; k.setArm(i, V(s * 0.1, 0.38, -0.07), V(s * 0.18 + Math.sin(t * 3 + i) * 0.01, 0.36, 0.02)); });
  }
  update(0, 0, 0);
  root.userData = { update, body, head: k.head, wheelsLocal: [V(-0.13, 0, 0.1), V(0.13, 0, 0.1), V(0, 0, -0.3)] };
  return root;
}

export const VEHICLES = [
  { id: 'car', name: 'Pedal car', build: buildCar },
  { id: 'scooter', name: 'Kick scooter', build: buildScooter },
  { id: 'snail', name: 'Snail', build: buildSnail },
  { id: 'plane', name: 'Prop plane', build: buildPlane },
];
