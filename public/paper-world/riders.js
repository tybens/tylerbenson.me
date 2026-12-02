// Five cyclists. Each returns a rider Group built on common.buildRider.
import { THREE, buildRider, paperTexture, addOutlines } from './common.js';

const paper = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 1, map: paperTexture({ repeat: 1, noise: 12 }), ...o });

function stripes(base, line, n = 7) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 128, 128); g.fillStyle = line;
  for (let i = 0; i < n; i++) g.fillRect(0, (i + 0.5) * (128 / n), 128, 128 / n / 3);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

export const RIDERS = [
  {
    id: 'plain', name: 'Plain', blurb: 'Warm white card stock all over, with a little cap.',
    build() {
      const w = paper(0xfbfaf6), a = paper(0xefece5), s = paper(0xfdfcf9);
      return buildRider({ mat: w, accent: a, skin: s });
    },
  },
  {
    id: 'origami', name: 'Origami', blurb: 'Folded and faceted, with a paper-boat hat.',
    build() {
      const m = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 1, flatShading: true, map: paperTexture({ noise: 12 }) });
      const r = buildRider({ mat: m(0xfdfcf9), accent: m(0xf2efe9), skin: m(0xffffff), seg: 6, cap: false });
      // paper-boat hat: a folded triangle prism
      const shape = new THREE.Shape([new THREE.Vector2(-0.19, 0), new THREE.Vector2(0.19, 0), new THREE.Vector2(0, 0.17)]);
      const hat = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.16, bevelEnabled: false }), m(0xf7f5f0));
      hat.geometry.translate(0, 0, -0.08); hat.scale.z = 0.9; hat.position.y = 0.07; hat.castShadow = true;
      // folded brim band
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.045, 0.17), m(0xf0ede6)); band.position.y = 0.075; band.castShadow = true;
      r.userData.head.add(band);
      r.userData.head.add(hat);
      addOutlines(r, { color: 0xd6d0c4, angle: 25 });
      return r;
    },
  },
  {
    id: 'muted', name: 'Muted colour', blurb: 'Sage sweater, oat shorts, clay cap, slate-blue trike. Faded like old stationery.',
    build() {
      const parts = {
        frame: paper(0x7d8ea3), tire: paper(0x55524d), seat: paper(0xe9e2d3), grip: paper(0xe9e2d3), pedal: paper(0x55524d),
        shirt: paper(0x9fb09a), pants: paper(0xd9cdb6), skin: paper(0xf0dccb), cap: paper(0xc4876a), shoe: paper(0x6b625a),
      };
      return buildRider({ mat: paper(0xeeeae2), parts });
    },
  },
  {
    id: 'kraft', name: 'Kraft', blurb: 'Brown-paper cyclist on a white-paper trike.',
    build() {
      const k = paper(0xc9ab83), kd = paper(0xb39168), w = paper(0xfbfaf6);
      const parts = { frame: w, tire: paper(0x8f7552), seat: kd, grip: kd, pedal: kd, shirt: k, pants: kd, skin: paper(0xdcc39f), cap: kd, shoe: paper(0x8f7552) };
      const r = buildRider({ mat: w, parts });
      return r;
    },
  },
  {
    id: 'sketch', name: 'Sketch', blurb: 'White with graphite outlines and a faint striped shirt, like a drawing.',
    build() {
      const toonRamp = new THREE.DataTexture(new Uint8Array([222, 219, 212, 255, 242, 240, 236, 255, 255, 255, 255, 255]), 3, 1);
      toonRamp.minFilter = toonRamp.magFilter = THREE.NearestFilter; toonRamp.needsUpdate = true;
      const t = (c, map) => new THREE.MeshToonMaterial({ color: c, gradientMap: toonRamp, map: map || paperTexture({ noise: 8 }) });
      const st = stripes('#ffffff', '#c3c6cc', 6); st.repeat.set(1, 1);
      const r = buildRider({ mat: t(0xffffff), parts: { shirt: t(0xffffff, st), tire: t(0xeeeeea), cap: t(0xffffff), pants: t(0xf4f3ef) }, seg: 12 });
      addOutlines(r, { color: 0x55524c, angle: 30 });
      return r;
    },
  },
];

export function riderIndex() {
  const q = new URLSearchParams(location.search).get('rider');
  let i = RIDERS.findIndex((r) => r.id === q);
  if (i < 0 && q) i = (+q || 1) - 1;
  if (i < 0) { try { i = +localStorage.getItem('rider') || 0; } catch (e) { i = 0; } }
  return Math.max(0, Math.min(RIDERS.length - 1, i));
}
