// Overcast world: round 2. One configurable scene; each o*.html passes options.
import { THREE, CARD_TINT, paperTexture, buildCard, buildLamp, makeInput, isTouch, makeRide, makeFollow, cardLinks, makeRenderer, hud, run, demoInput, makeTracks, linkSheet } from './common.js';
import { RIDERS as RIDERS_V2 } from './riders.js';
import { buildFlipCard, flipController, MODES } from './flip.js';
import { mountIndex } from './index-menu.js';

const paperMat = (c = 0xfbfaf6, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 1, map: paperTexture({ repeat: 1, noise: 12 }), ...extra });

const DEBUG = new URLSearchParams(location.search).has('debug') ? Object.assign(document.createElement('pre'), { id: 'dbg' }) : null;
if (DEBUG) { Object.assign(DEBUG.style, { position: 'fixed', left: '16px', bottom: '60px', font: '11px monospace', zIndex: 9 }); addEventListener('DOMContentLoaded', () => document.body.appendChild(DEBUG)); }
export async function overcast(o) {
  o = {
    bg: 0xf3f1ec, fog: [24, 80], exposure: 1.6, hemi: 1.05, sun: 1.0, sunOffset: [-5, 10, -3], sunColor: 0xffffff,
    riderScale: 0.55, ground: 'flat', camera: { mode: 'chase', height: 9.5, dist: 7, fov: 36 }, controls: 'tank',
    lamp: { intensity: 34, height: 2.7 }, cardWidth: 2.4, tracks: 0.1, bounds: 30, yaw: 0, riders: RIDERS_V2, groundColor: 0xffffff,
    hemiSky: 0xffffff, hemiGround: 0xe4dfd5, sunRadius: 5, ...o,
  };
  const RIDERS = o.riders, YAW = o.yaw;
  const rot = (x, z) => [x * Math.cos(YAW) + z * Math.sin(YAW), -x * Math.sin(YAW) + z * Math.cos(YAW)];
  const renderer = makeRenderer({ exposure: o.exposure });
  const scene = new THREE.Scene(); scene.background = new THREE.Color(o.bg); scene.fog = new THREE.Fog(o.bg, ...o.fog);
  const camera = new THREE.PerspectiveCamera(o.camera.fov, innerWidth / innerHeight, 0.1, 300);

  // ground
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshStandardMaterial({ color: o.groundColor, map: paperTexture({ repeat: 100 }), roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  if (o.ground === 'folded') addFolds(scene);
  if (o.ground === 'dunes') addDunes(scene, o.bounds);

  scene.add(new THREE.HemisphereLight(o.hemiSky, o.hemiGround, o.hemi));
  const sun = new THREE.DirectionalLight(o.sunColor, o.sun); sun.castShadow = true;
  const S = o.shadowSize || 12;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 1, far: 80 });
  sun.shadow.radius = o.sunRadius; sun.shadow.blurSamples = 16; sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);

  // card + lamp
  const Q = new URLSearchParams(location.search);
  const flipMode = MODES[Q.get('flip')] ? Q.get('flip') : o.flip;
  const card = flipMode ? await buildFlipCard({ width: o.cardWidth, mode: flipMode }) : await buildCard({ width: o.cardWidth }); card.rotation.y = YAW + (o.cardTilt || 0); scene.add(card);
  const lamp = buildLamp({ mat: paperMat(0xf3f1ec), intensity: o.lamp.intensity, height: o.lamp.height, angle: o.lamp.angle ?? 0.8, penumbra: o.lamp.penumbra ?? 0.7, color: o.lamp.color ?? 0xffd7a1, bulbGlow: o.lamp.glow ?? 2.5 });
  const [lx, lz] = rot(1.5, 1.6);
  lamp.position.set(lx, 0, lz); lamp.rotation.y = Math.atan2(-lx, -lz); scene.add(lamp);
  const rack = o.rack ? (() => { const [x, z] = rot(o.rack.x, o.rack.z); const r = buildRack({ x, z, yaw: YAW + (o.rack.yaw || 0) }); scene.add(r); return r; })() : null;
  const rackPts = rack ? rack.userData.footprint.map((u) => ({ x: rack.position.x + u * Math.cos(rack.rotation.y), z: rack.position.z - u * Math.sin(rack.rotation.y), r: 0.07 })) : [];
  const spot = lamp.userData.spot; scene.add(spot.target); spot.target.position.set(0, 0, 0);
  // the lamp switches off and on: bump into it, or click/tap it. A fat invisible hit shape makes the thin pole easy to hit.
  const lampHit = new THREE.Group(); lamp.add(lampHit);
  { const m = new THREE.MeshBasicMaterial(); const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, o.lamp.height + 0.3, 8), m); pole.position.y = (o.lamp.height + 0.3) / 2; pole.visible = false;
    const hd = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 6), m); hd.position.copy(lamp.userData.headLocal); hd.visible = false; lampHit.add(pole, hd); }
  const lampBase = { spot: spot.intensity, glow: lamp.userData.bulb.material.emissiveIntensity };
  let lampOn = true, lampK = 1, lampFlick = 0, lampArmed = true, lampWob = 0, lampWobV = 0;
  const toggleLamp = (push = 0) => { lampOn = !lampOn; lampFlick = lampOn ? 0.45 : 0; lampWobV += push; };
  const lampRay = new THREE.Raycaster(), lampV2 = new THREE.Vector2();
  const lampAt = (cx, cy) => { const r = renderer.domElement.getBoundingClientRect(); lampV2.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1); lampRay.setFromCamera(lampV2, camera); return lampRay.intersectObject(lampHit, true).length > 0; };

  // rider
  const key = o.riderKey || 'rider';
  const built = [];
  let rIdx = (() => { const q = new URLSearchParams(location.search).get('rider') || o.rider; let i = RIDERS.findIndex((r) => r.id === q); if (i < 0 && q) i = (+q || 1) - 1; if (i < 0) { try { i = +localStorage.getItem(key) || 0; } catch (e) { i = 0; } } return Math.max(0, Math.min(RIDERS.length - 1, i)); })();
  let rider = makeRider(rIdx);
  // every ride is built once and kept, so switching is just swapping which one is in the scene
  function makeRider(i) {
    if (built[i]) { const r = built[i]; r.scale.setScalar(o.riderScale); if (r.userData.head) r.userData.head.rotation.x = 0; r.rotation.set(0, 0, 0); return r; }
    const r = RIDERS[i].build(); r.scale.setScalar(o.riderScale);
    r.userData.wheelsLocal.forEach((v) => v.multiplyScalar(o.riderScale));
    return (built[i] = r);
  }
  { const [sx0, sz0] = rot(0, o.startZ ?? -6.5); rider.position.set(sx0, 0, sz0); } scene.add(rider);
  const at = new URLSearchParams(location.search).get('at');
  let heading0 = YAW + (o.startTurn ?? 0);
  if (at) { const [x, z, h] = at.split(',').map(Number); rider.position.set(x, 0, z); heading0 = h || 0; }

  // jump ramps (positions given before the world yaw is applied)
  const ramps = (o.ramps || []).map((r) => { const [x, z] = rot(r.x, r.z); return { ...r, x, z, yaw: YAW + (r.yaw || 0) }; });
  ramps.forEach((r) => { const m = buildRamp(r); scene.add(m); });
  const physics = Q.has('physics') ? Q.get('physics') !== '0' : !!o.physics;
  const platforms = [{ x: 0, z: 0, yaw: YAW + (o.cardTilt || 0), w: card.userData.width, d: card.userData.height, h: 0.028 }];
  card.userData.platform = platforms[0];
  const rideOpts = () => ({ mode: o.controls, maxSpeed: o.maxSpeed || 2.6, turnRate: 2.6, bounds: { r: o.bounds }, obstacles: [{ x: lx, z: lz, r: 0.08 }, ...rackPts], ramps, platforms, physics });
  // ?physics=0 rides the old arcade way, ?physics turns the physics ride on for pages that don't ask for it
  const tracks = o.tracks ? makeTracks(scene, { opacity: o.tracks, width: 0.035 * o.riderScale * 1.4 }) : null;
  let ride = makeRide(rider, rideOpts());
  ride.heading = heading0;
  const readCfg = { onlyOn: !!o.readOnlyOn, nearZoom: o.readNearZoom || 0, nearRange: o.readNearRange ?? 1.2, center: new THREE.Vector3(0, 0, 0), yaw: YAW + (o.readStraight ? (o.cardTilt || 0) : 0), w: o.readStraight ? card.userData.width : card.userData.width * Math.cos(o.cardTilt || 0) + card.userData.height * Math.abs(Math.sin(o.cardTilt || 0)), d: card.userData.height, pitchPortrait: o.readPitchPortrait ?? 1.12, front: 1.25, radius: 2.4, pitch: o.readPitch ?? 1.0, fill: o.readFill ?? 1.3, fillPortrait: 1.08, shift: 0.15 };
  const follow = makeFollow(camera, {
    ahead: 1.6, ...o.camera, look: 1.2,
    yaw: YAW, leash: o.leash ? { anchor: new THREE.Vector3(), ...o.leash } : null, read: readCfg,
  });
  follow.portrait = o.portrait ?? 1.25; follow.rigidPortrait = o.rigidPortrait || 0; // >0: stiffness of the phone camera
  if (o.leash) { const [ax, az] = rot(o.leash.x, o.leash.z); follow.anchor = new THREE.Vector3(ax, 0, az); follow.leashOpts = o.leash; }
  const H = hud({ title: o.title, sub: o.sub, cycle: o.cycle, back: !o.chooser, stick: o.stick });
  const flip = flipMode ? flipController({ card, renderer, camera, readCfg, platforms, getRider: () => rider, getRide: () => ride, flipped: Q.has('flipped') }) : null;
  const tap0 = flip ? flip.tap : cardLinks(renderer, camera, card);
  const tap = (x, y) => { if (lampAt(x, y)) { toggleLamp(0.6); return; } tap0(x, y); };
  const chooserUI = o.chooser ? chooser(o.chooser) : null;
  const sheet = o.linkSheet === false ? () => {} : linkSheet(); // the DOM copy of the card's links, on narrow screens
  let ixApi = null;
  const secret = {}; // filled below: card / flip / taunt / emote, shared by the pad and the keyboard
  { // the discreet + index menu (concepts 1–5), with tools for the world itself
    const v = Q.get('index') ?? o.index;
    const placeAt = (x, z, h) => { // fresh ride state at a spot, as if you'd just arrived
      rider.position.set(x, 0, z); rider.rotation.set(0, 0, 0); ride = makeRide(rider, rideOpts()); ride.heading = h; ride.speed = 0; pop = 0;
    };
    Object.assign(secret, {
      card: () => placeAt(card.position.x, card.position.z, YAW + (o.cardTilt || 0)),
      flip: flip?.flip ? () => flip.flip() : null,
      taunt: () => { spin = 0; ride.jump?.(); say(TAUNTS[tauntI++ % TAUNTS.length]); },
      emote: () => { pop = 0.45; say(EMOTES[emoteI++ % EMOTES.length]); },
    });
    if (v && v !== '0') ixApi = mountIndex(+v, { actions: {
      ride: () => swapTo(rIdx + 1),
      reset: () => { const [x, z] = rot(0, o.startZ ?? -6.5); placeAt(x, z, YAW + (o.startTurn ?? 0)); },
      card: () => placeAt(card.position.x, card.position.z, YAW + (o.cardTilt || 0)),
      ...(chooserUI ? { chronicle: () => chooserUI.open() } : {}),
      flip: secret.flip,
      taunt: secret.taunt,
      emote: secret.emote,
      jump: () => { ride.jump?.(); H.hideHint(); },
      boost: () => { ride.boost?.(); H.hideHint(); },
      hold: (k, on) => input.hold(k, on),
      stick: (x, y) => input.stickTo(x, y),
    } });
  }
  const simSecs = +new URLSearchParams(location.search).get('sim') || 0; let simClock = 0;
  const input = demoInput(makeInput(renderer.domElement, { onTap: tap, stick: o.stick }), () => simClock * 1000);

  // swapping rides: rider picker (1-5), spacebar cycles; the clothes rack and the index pad's select do it too
  let pop = 1;
  let rackArmed = true, rackSpeed = 0;
  const swapTo = (i) => {
    rIdx = (i + RIDERS.length) % RIDERS.length;
    const st = { pos: rider.position.clone(), h: ride.heading, sp: ride.speed };
    scene.remove(rider); rider = makeRider(rIdx); rider.position.copy(st.pos); scene.add(rider);
    ride = makeRide(rider, rideOpts());
    ride.heading = st.h; ride.speed = st.sp; pop = 0; try { localStorage.setItem(key, rIdx); } catch (e) {}
  };
  if (o.picker !== false) picker(RIDERS, rIdx, swapTo);
  if (o.cycle) {
    // space is select: a tap switches rides; held, the arrows do the secret moves (↑ card, ↓ flip, ← taunt, → emote)
    let spaceHeld = false, spaceCombo = false;
    const SECRET = { ArrowUp: 'card', KeyW: 'card', ArrowDown: 'flip', KeyS: 'flip', ArrowLeft: 'taunt', KeyA: 'taunt', ArrowRight: 'emote', KeyD: 'emote' };
    addEventListener('keydown', (e) => {
      if (e.target && /input|textarea/i.test(e.target.tagName)) return;
      if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) { spaceHeld = true; spaceCombo = false; input.mute(true); } return; }
      if (spaceHeld && SECRET[e.code] && !e.repeat) { spaceCombo = true; secret[SECRET[e.code]]?.(); }
    });
    addEventListener('keyup', (e) => { if (e.code !== 'Space' || !spaceHeld) return; spaceHeld = false; input.mute(false); if (!spaceCombo) { swapTo(rIdx + 1); H.hideHint(); } });
    addEventListener('blur', () => { spaceHeld = false; input.mute(false); });
  }

  // taunts and emotes: a little paper speech bubble over the rider's head (and a twirl for a taunt)
  const TAUNTS = ['ha!', 'nyeh', 'too slow', 'wheee'], EMOTES = ['♥', '♪', '!', '?', '☺'];
  let tauntI = 0, emoteI = 0, spin = 1, viewShift = 0;
  const bubbles = [], camR = new THREE.Vector3();
  const say = (txt) => {
    bubbles.splice(0).forEach((b) => { scene.remove(b.s); b.s.material.map.dispose(); b.s.material.dispose(); });
    const s = makeBubble(txt); scene.add(s); bubbles.push({ s, t: 0 });
  };
  // keyboard: z boosts, x jumps (B and A on the pad)
  addEventListener('keydown', (e) => {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || (e.target && /input|textarea/i.test(e.target.tagName))) return;
    if (e.code === 'KeyZ') { ride.boost?.(); H.hideHint(); } else if (e.code === 'KeyX') { ride.jump?.(); H.hideHint(); }
  });
  const tick = (dt, t) => {
    simClock += dt;
    const inp = input.read(); if (inp.touched) H.hideHint();
    const fovT = camera.aspect < 1 ? (o.camera.fovPortrait ?? o.camera.fov + 12) : o.camera.fov;
    if (camera.fov !== fovT) { camera.fov = fovT; camera.updateProjectionMatrix(); }
    ride.update(dt, inp, camera);
    { // the lamp: bump it to flip the switch; the light fades (and flickers back on), the post rocks a little
      const d = Math.hypot(rider.position.x - lx, rider.position.z - lz);
      if (d < 0.47 && lampArmed && !ride.air) { lampArmed = false; toggleLamp(Math.min(2, 0.6 + Math.abs(ride.speed || 0) * 0.6)); H.hideHint(); }
      else if (d > 0.7) lampArmed = true;
      lampK += ((lampOn ? 1 : 0) - lampK) * (1 - Math.exp(-dt * (lampOn ? 10 : 14)));
      let k = lampK;
      if (lampFlick > 0) { lampFlick -= dt; const ph = lampFlick / 0.45; k *= ph > 0.75 ? 0.15 : ph > 0.55 ? 0.9 : ph > 0.4 ? 0.25 : 1; }
      spot.intensity = lampBase.spot * k; lamp.userData.bulb.material.emissiveIntensity = lampBase.glow * k;
      lampWobV += (-80 * lampWob - 5 * lampWobV) * dt; lampWob += lampWobV * dt; lamp.rotation.z = lampWob * 0.02;
    }
    if (rack) { // ride into the clothes rack and you come out on a different ride
      rack.userData.update(dt);
      let near = Infinity, side = 1;
      for (const q of rackPts) { const d = Math.hypot(rider.position.x - q.x, rider.position.z - q.z) - q.r - 0.35; if (d < near) { near = d; const ry = rack.rotation.y; side = Math.sign((rider.position.x - rack.position.x) * Math.sin(ry) + (rider.position.z - rack.position.z) * Math.cos(ry)) || 1; } }
      if (near < 0.03 && rackArmed) { rackArmed = false; rack.userData.bump(Math.min(1.5, 0.5 + Math.abs(rackSpeed)), -side); swapTo(rIdx + 1); H.hideHint(); }
      else if (near > 0.25) rackArmed = true;
      rackSpeed = ride.speed;
    }
    if (pop < 1) { pop = Math.min(1, pop + dt * 3.2); const e = 1 + Math.sin(pop * Math.PI) * 0.25 * (1 - pop) - (1 - pop) * 0.35; rider.scale.setScalar(o.riderScale * e); } if (tracks) tracks(rider, ride.heading);
    const [sx, sy, sz] = o.sunOffset;
    sun.position.set(rider.position.x + sx, sy, rider.position.z + sz); sun.target.position.copy(rider.position);
    if (spin < 1) { spin = Math.min(1, spin + dt / 0.6); const e = spin < 0.5 ? 4 * spin ** 3 : 1 - (-2 * spin + 2) ** 3 / 2; rider.rotation.y += e * Math.PI * 2; }
    for (const b of bubbles) {
      b.t += dt; const k = b.t;
      const sc = (k < 0.18 ? 0.6 + 0.55 * (k / 0.18) : 1.15 - Math.min(0.15, (k - 0.18) * 1.2)) * b.s.userData.w;
      b.s.scale.set(sc, sc * b.s.userData.ar, 1);
      camR.setFromMatrixColumn(camera.matrixWorld, 0); // a little to the right of the head, like a comic
      b.s.position.set(rider.position.x + camR.x * 0.1, rider.position.y + 0.5 * o.riderScale / 0.5 + Math.min(0.08, k * 0.05), rider.position.z + camR.z * 0.1);
      b.s.material.opacity = k < 1.6 ? 1 : Math.max(0, 1 - (k - 1.6) / 0.4);
      if (k > 2) { scene.remove(b.s); b.dead = true; }
    }
    for (let i = bubbles.length - 1; i >= 0; i--) if (bubbles[i].dead) bubbles.splice(i, 1);
    follow.update(dt, rider, ride);
    // phones: while the index is open, slide the picture up so the rider sits in the strip still showing,
    // and lift the stick to sit just above the menu
    let occ = 0;
    if (ixApi && camera.aspect < 1 && ixApi.root.classList.contains('open')) {
      const top = (ixApi.root.querySelector('.ix-g.on .ix-h') || ixApi.root.querySelector('.ix-panel')).getBoundingClientRect().top;
      occ = Math.max(0, innerHeight - top); H.hideHint();
    }
    viewShift += (occ / 2 - viewShift) * (1 - Math.exp(-dt * 6));
    if (viewShift > 0.5) camera.setViewOffset(innerWidth, innerHeight, 0, viewShift, innerWidth, innerHeight);
    else if (camera.view && camera.view.enabled) camera.clearViewOffset();
    if (input.stick) { // over the menu while it's open; gone while the pad is up, since its d-pad steers then
      const padUp = occ && ixApi.root.querySelector('.ix-g.pad.on'), b = occ ? `${Math.round(occ + 14)}px` : 'calc(26px + env(safe-area-inset-bottom))';
      if (input.stick.style.bottom !== b) input.stick.style.bottom = b;
      const op = padUp ? '0' : '1'; if (input.stick.style.opacity !== op) { input.stick.style.opacity = op; input.stick.style.pointerEvents = padUp ? 'none' : 'auto'; }
    } if (flip) flip.update(dt, follow.readK); sheet(follow.readK, flip && flip.links());
    if (DEBUG) Object.assign(window, { __ride: ride, __cam: camera, __cardObj: card, __lamp: lamp, __lampOn: () => lampOn });
    if (o.tick) o.tick(dt, t, { rider, ride, scene, camera });
    if (DEBUG) DEBUG.textContent = JSON.stringify({ cam: camera.position.toArray().map((v) => +v.toFixed(2)), fov: camera.fov, asp: +camera.aspect.toFixed(3), rk: follow.readK, w: innerWidth, h: innerHeight, rider: rider.position.toArray().map((v) => +v.toFixed(2)) });
  };
  for (let i = 0; i < simSecs * 60; i++) tick(1 / 60, i / 60);
  if (DEBUG) Object.assign(window, { __tick: tick, __render: () => renderer.render(scene, camera) });
  // warm-up: build the other rides and draw each once (shaders + shadow passes compile now, not on the first switch)
  if (RIDERS.length > 1) {
    const keep = rider;
    RIDERS.forEach((_, i) => { if (i === rIdx) return; const r = makeRider(i); r.position.copy(keep.position); r.position.y = -5; scene.add(r); });
    renderer.compile(scene, camera);
    RIDERS.forEach((_, i) => { if (i !== rIdx) scene.remove(built[i]); });
  }
  run(renderer, scene, camera, tick);
  return { scene, camera, renderer };
}

function picker(RIDERS, cur, onPick) {
  const wrap = document.createElement('div');
  Object.assign(wrap.style, { position: 'fixed', right: '16px', top: '40px', display: 'flex', gap: '6px', zIndex: 6, font: '400 11px Inter,system-ui,sans-serif', letterSpacing: '.08em', color: 'rgba(50,48,44,.55)', alignItems: 'center' });
  const lab = document.createElement('span'); lab.textContent = 'rider'; lab.style.marginRight = '4px'; wrap.appendChild(lab);
  const btns = RIDERS.map((r, i) => {
    const b = document.createElement('button'); b.title = r.name; b.textContent = i + 1;
    Object.assign(b.style, { width: '26px', height: '26px', borderRadius: '50%', border: '1px solid rgba(50,48,44,.25)', background: 'rgba(255,255,255,.6)', font: 'inherit', color: 'inherit', cursor: 'pointer', padding: 0 });
    b.onclick = (e) => { e.stopPropagation(); onPick(i); sel(i); }; wrap.appendChild(b); return b;
  });
  const sel = (i) => btns.forEach((b, j) => { b.style.background = j === i ? 'rgba(50,48,44,.75)' : 'rgba(255,255,255,.6)'; b.style.color = j === i ? '#fff' : 'inherit'; });
  sel(cur); document.body.appendChild(wrap);
  if (new URLSearchParams(location.search).has('embed')) wrap.remove();
}

// valley/mountain folds across the sheet: paired shadow + highlight lines
function addFolds(scene) {
  const g = new THREE.Group();
  const dark = new THREE.MeshBasicMaterial({ color: 0xd9d5cc, transparent: true, opacity: 0.7, depthWrite: false });
  const light = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, depthWrite: false });
  const line = (x, z, len, rot) => {
    [[dark, 0], [light, 0.035]].forEach(([m, off]) => {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(0.03, len), m);
      p.rotation.set(-Math.PI / 2, 0, rot); p.position.set(x + Math.cos(rot) * off, 0.003, z - Math.sin(rot) * off); g.add(p);
    });
  };
  for (let i = -6; i <= 6; i++) { line(i * 9 + 4.5, 0, 200, 0); line(0, i * 9 + 4.5, 200, Math.PI / 2); }
  line(0, 0, 260, Math.PI / 4); // one long diagonal fold
  g.children.forEach((m) => (m.renderOrder = 1));
  scene.add(g);
}

// soft low paper hills on the horizon, like crumpled sheets in the distance
function addDunes(scene, bound) {
  const m = new THREE.MeshStandardMaterial({ color: 0xfcfbf8, roughness: 1, flatShading: true, map: paperTexture({ noise: 10 }) });
  let s = 7;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + r() * 0.2, d = bound + 3 + r() * 14, rad = 4 + r() * 9;
    const geo = new THREE.IcosahedronGeometry(rad, 1);
    const pos = geo.attributes.position;
    for (let j = 0; j < pos.count; j++) pos.setY(j, Math.max(-0.5, pos.getY(j)) * (0.25 + r() * 0.08));
    geo.computeVertexNormals();
    const h = new THREE.Mesh(geo, m); h.position.set(Math.cos(a) * d, -0.3, Math.sin(a) * d); h.rotation.y = r() * 6;
    h.castShadow = h.receiveShadow = true; scene.add(h);
  }
}

// a folded-cardstock jump: a wedge with a creased lip and two triangle cheeks
function buildRamp({ x, z, yaw, len, w, h }) {
  // a sheet of the same card stock, folded into a ramp: glued tab, slanted deck, a leg folded down behind; open sides
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = yaw;
  const t = 0.012, back = 0.08, tab = 0.14;
  const mat = new THREE.MeshStandardMaterial({ map: paperTexture({ repeat: 1, noise: 6, fibers: 160, blotch: 8 }), color: CARD_TINT, roughness: 1 });
  const sheet = (length, cx, cy, cz, rx) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, t, length), mat);
    m.position.set(cx, cy, cz); m.rotation.x = rx; m.castShadow = m.receiveShadow = true; g.add(m); return m;
  };
  sheet(Math.hypot(len, h), 0, h / 2 + t / 2, len / 2, -Math.atan2(h, len)); // deck
  sheet(Math.hypot(h, back), 0, h / 2, len + back / 2, Math.atan2(h, back)); // folded-down leg
  sheet(tab, 0, t / 2 + 0.001, -tab / 2, 0); // tab glued to the floor
  // soft creases where it is folded
  const crease = new THREE.LineBasicMaterial({ color: 0xd9d4ca, transparent: true, opacity: 0.8 });
  for (const [y, zz] of [[0.003 + t, 0], [h + t + 0.002, len]]) g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-w / 2, y, zz), new THREE.Vector3(w / 2, y, zz)]), crease));
  return g;
}

// a rolling garment rack in the same paper, a few jackets on wire hangers that swing when bumped
function buildRack({ x, z, yaw, colors = [0x9fb59a, 0xd39a78, 0x8ea3b8, 0xe2c98c] }) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = yaw;
  const frame = paperMat(0xf3f1ec), W = 0.5, H = 1.05, rr = 0.014;
  const rod = (len, px, py, pz, rx = 0, rz = 0) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rr, rr, len, 10), frame);
    m.position.set(px, py, pz); m.rotation.set(rx, 0, rz); m.castShadow = m.receiveShadow = true; g.add(m); return m;
  };
  for (const sx of [-1, 1]) {
    rod(H, sx * W, H / 2 + 0.04, 0); // upright
    rod(0.42, sx * W, 0.045, 0, Math.PI / 2); // foot
    for (const sz of [-1, 1]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.018, 14), paperMat(0xd9d4ca)); w.rotation.z = Math.PI / 2; w.position.set(sx * W, 0.03, sz * 0.19); w.castShadow = true; g.add(w); }
    const cap = new THREE.Mesh(new THREE.SphereGeometry(rr * 1.6, 10, 8), frame); cap.position.set(sx * W, H + 0.04, 0); g.add(cap);
  }
  rod(2 * W, 0, H + 0.04, 0, 0, Math.PI / 2); // top bar
  // jacket silhouette (hung from the hook at the origin)
  const sh = new THREE.Shape();
  const P = [[-0.05, -0.065], [-0.16, -0.1], [-0.2, -0.46], [-0.15, -0.475], [-0.13, -0.25], [-0.135, -0.58], [0.135, -0.58], [0.13, -0.25], [0.15, -0.475], [0.2, -0.46], [0.16, -0.1], [0.05, -0.065], [0, -0.2]];
  sh.moveTo(...P[0]); P.slice(1).forEach((q) => sh.lineTo(...q)); sh.closePath();
  const jGeo = new THREE.ExtrudeGeometry(sh, { depth: 0.022, bevelEnabled: false }); jGeo.translate(0, 0, -0.011);
  const wire = new THREE.LineBasicMaterial({ color: 0x8c867b });
  const hangers = [];
  colors.forEach((col, i) => {
    const pv = new THREE.Group(); pv.position.set(-0.33 + i * 0.22, H + 0.04, 0); g.add(pv);
    const hg = new THREE.Group(); hg.rotation.y = 0.95 + (i % 2 ? 0.12 : -0.08); pv.add(hg);
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.004, 6, 16, Math.PI * 1.25), new THREE.MeshStandardMaterial({ color: 0x8c867b, roughness: 0.6 }));
    hook.rotation.set(0, Math.PI / 2, Math.PI * 0.85); hook.position.y = 0.0; hg.add(hook);
    hg.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([[0, -0.028, 0], [0, -0.05, 0], [-0.17, -0.1, 0], [0.17, -0.1, 0], [0, -0.05, 0]].map((v) => new THREE.Vector3(...v))), wire));
    const jm = new THREE.MeshStandardMaterial({ color: col, roughness: 1, map: paperTexture({ repeat: 1, noise: 10 }) });
    const j = new THREE.Mesh(jGeo, jm); j.castShadow = j.receiveShadow = true; hg.add(j);
    // placket + pocket creases, a shade darker
    const dk = new THREE.LineBasicMaterial({ color: new THREE.Color(col).multiplyScalar(0.72) });
    for (const f of [1, -1]) {
      const zf = f * 0.0125;
      hg.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -0.2, zf), new THREE.Vector3(0, -0.578, zf)]), dk));
      for (const sx of [-1, 1]) hg.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(sx * 0.03, -0.43, zf), new THREE.Vector3(sx * 0.1, -0.43, zf)]), dk));
    }
    hangers.push({ pv, a: 0, w: 0, b: 0, wb: 0, k: 26 + i * 4 });
  });
  let wob = 0, wobV = 0;
  g.userData = {
    W, footprint: [-0.42, -0.14, 0.14, 0.42], // obstacle points along the bar
    bump(str, side) { wobV += side * str * 0.5; hangers.forEach((h, i) => { h.w += side * str * (2.2 + Math.random() * 1.6); h.wb += (Math.random() - 0.5) * str * 1.5; }); },
    update(dt) {
      wobV += (-60 * wob - 6 * wobV) * dt; wob += wobV * dt; g.rotation.z = wob * 0.05; // the whole rack rocks a little
      for (const h of hangers) {
        h.w += (-h.k * h.a - 1.6 * h.w) * dt; h.a += h.w * dt; h.wb += (-h.k * 0.6 * h.b - 1.6 * h.wb) * dt; h.b += h.wb * dt;
        h.pv.rotation.set(h.a, h.b, 0, 'YXZ'); // swing across the bar, and twist on the hook
      }
    },
  };
  return g;
}

// hidden chooser: press "c" to bring up every rendition and option over the world
function chooser(url) {
  let wrap = null;
  const close = () => { if (!wrap) return; const w = wrap; wrap = null; w.style.opacity = 0; setTimeout(() => w.remove(), 350); };
  const open = () => {
    wrap = document.createElement('div');
    Object.assign(wrap.style, { position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(223,221,215,.55)', backdropFilter: 'blur(6px)', opacity: 0, transition: 'opacity .35s' });
    const fr = Object.assign(document.createElement('iframe'), { src: url });
    Object.assign(fr.style, { position: 'absolute', inset: '24px', width: 'calc(100% - 48px)', height: 'calc(100% - 48px)', border: '1px solid rgba(60,56,50,.12)', borderRadius: '3px', background: '#f4f2ed', boxShadow: '0 30px 60px -30px rgba(40,35,25,.45)' });
    const x = Object.assign(document.createElement('button'), { textContent: '×', title: 'close (c / esc)' });
    Object.assign(x.style, { position: 'absolute', right: '34px', top: '30px', width: '32px', height: '32px', border: 0, borderRadius: '50%', background: 'rgba(251,249,245,.9)', color: '#57544d', font: '300 20px Inter,system-ui,sans-serif', cursor: 'pointer', zIndex: 2 });
    x.onclick = close; wrap.onclick = (e) => { if (e.target === wrap) close(); };
    wrap.append(fr, x); document.body.appendChild(wrap);
    fr.addEventListener('load', () => { try { fr.contentWindow.addEventListener('keydown', (e) => { if (e.code === 'KeyC' || e.code === 'Escape') close(); }); } catch (e) {} });
    requestAnimationFrame(() => (wrap.style.opacity = 1));
  };
  addEventListener('keydown', (e) => {
    if (e.target && /input|textarea/i.test(e.target.tagName)) return;
    if (e.code === 'KeyC' && !e.metaKey && !e.ctrlKey) wrap ? close() : open();
    else if (e.code === 'Escape') close();
  });
  return { open: () => wrap || open() };
}

// a speech bubble cut from the same paper: rounded card, little tail, ink in the card's serif
function makeBubble(txt) {
  const glyph = txt.length <= 1, cv = document.createElement('canvas'), x = cv.getContext('2d');
  const font = glyph ? `500 120px 'Cormorant Garamond',Georgia,serif` : `italic 500 84px 'Cormorant Garamond',Georgia,serif`;
  x.font = font; const tw = x.measureText(txt).width;
  const W = Math.max(170, tw + 90), Hh = 150, tail = 34, P = 10;
  cv.width = W + P * 2; cv.height = Hh + tail + P * 2;
  x.font = font;
  const r = 46, L = P, T = P, R = P + W, B = P + Hh, cx = P + W / 2;
  x.beginPath(); x.moveTo(L + r, T); x.arcTo(R, T, R, B, r); x.arcTo(R, B, L, B, r);
  x.lineTo(L + 92, B); x.lineTo(L + 30, B + tail); x.lineTo(L + 58, B); // tail points down-left, at the head
  x.arcTo(L, B, L, T, r); x.arcTo(L, T, R, T, r); x.closePath();
  x.shadowColor = 'rgba(40,35,25,.25)'; x.shadowBlur = 8; x.shadowOffsetY = 3;
  x.fillStyle = '#fbfaf6'; x.fill(); x.shadowColor = 'transparent';
  x.lineWidth = 3; x.strokeStyle = 'rgba(60,58,52,.28)'; x.stroke();
  if (txt === '♥') { // drawn, so it never falls back to an emoji
    x.save(); x.translate(cx, T + Hh / 2 + 4); x.scale(2.3, 2.3); x.beginPath();
    x.moveTo(0, 14); x.bezierCurveTo(-26, -2, -16, -22, 0, -10); x.bezierCurveTo(16, -22, 26, -2, 0, 14);
    x.fillStyle = '#b86a55'; x.fill(); x.restore();
  } else {
    x.fillStyle = '#3f3d38'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(txt, cx, T + Hh / 2 + (glyph ? 8 : 4));
  }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, fog: false, toneMapped: false }));
  s.center.set(30 / cv.width + 0.04, 0); s.renderOrder = 10;
  s.userData = { w: 0.27 * (cv.width / 190), ar: cv.height / cv.width };
  return s;
}
