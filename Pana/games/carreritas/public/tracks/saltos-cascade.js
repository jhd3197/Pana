import { THREE, placeOnTrack, rng } from './world-kit.js';
import { waterfall } from '/engine/models/effects/waterfall.js';
import { godRays } from '/engine/models/effects/atmosphere.js';
import { instancePlacements } from '/engine/models/core/static-batch.js';
import { foliage } from '/engine/models/vegetation/canopy.js';
import { trailingVine } from '/engine/models/vegetation/trailing-vine.js';
import { simplifyCanopy } from '/engine/worlds/coastal/forest-detail.js';
import { terrainMaterial } from '/engine/worlds/terrain-material.js';

// Two natural bridges, with a slot of open sky over the bend between them.
// The waterfalls alternate sides so the sector board stays dry and visible.
const spans = [[.462, .476], [.485, .5]];
const pass = { from: spans[0][0], to: spans[1][1], falls: [.47, .491], skylight: .481 };

// Inner and outer edges of half the cross section, from the crown down to
// the water. The vault starts above even the raised side of the bank.
const half = [
  [0, 17, 0, 28], [4, 16.3, 6, 27], [8, 15.8, 12, 30],
  [12, 14, 18, 31], [15, 12, 24, 30], [18, 9, 29, 27],
  [19, 4, 32, 20], [20, 0, 33, 12], [19, -6, 34, 4], [20, null, 36, null],
];
const section = [...half.slice(1).reverse().map(([x, y, X, Y]) => [-x, y, -X, Y]), ...half];

function vaults(root, T) {
  const random = rng(1187), pos = [], colors = [], leaves = [], vines = [];
  const color = new THREE.Color();
  function panel(a, b, c, d, tint) {
    color.setHex(tint).multiplyScalar(.78 + .38 * random());
    for (const point of [a, b, c, c, b, d]) {
      pos.push(...point);
      colors.push(color.r, color.g, color.b);
    }
  }
  spans.forEach(([from, to], span) => {
    const count = Math.ceil((to - from) * T.TOTAL / 3.5);
    let prev;
    for (let i = 0; i <= count; i++) {
      const s = T.TOTAL * (from + (to - from) * i / count);
      const frame = placeOnTrack(T, s), edge = i === 0 || i === count;
      const at = (off, up) => {
        const p = edge ? placeOnTrack(T, s + random() * 2.2 - 1.1) : frame;
        const d = off + random() * 1.6 - .8;
        return [p.x - Math.cos(p.h) * d, up == null ? -2 : p.y + up + random() * 2 - 1, p.z + Math.sin(p.h) * d];
      };
      const row = section.map(([x, y, X, Y]) => [at(x, y), at(X, Y)]);
      row.forEach(([inner, outer], j) => {
        const [off, up, , top] = section[j], green = top >= 26;
        if (green && (edge || random() < .48)) {
          leaves.push({ x: outer[0], y: outer[1], z: outer[2], rot: frame.h, scale: 2.5 + random() * 2.7 });
        }
        if (edge && up >= 12) {
          const scale = .85 + random() * .94;
          vines.push({ x: inner[0], y: inner[1] - 2.3 * scale, z: inner[2],
            rot: frame.h + (i ? 0 : Math.PI), scale });
        }
        if (!j) return;
        const [a, b] = row[j - 1];
        if (edge) {
          // An irregular seam of lighter, exposed stone around the mouth.
          panel(a, inner, b, outer, up >= 12 ? 0x776e78 : 0x585b6f);
        }
        if (!prev) return;
        const [oldA, oldB] = prev[j - 1], [oldInner, oldOuter] = prev[j];
        const wet = Math.sign(off) === (span ? 1 : -1);
        panel(oldA, oldInner, a, inner, up >= 12 ? 0x39445e : wet ? 0x28718a : 0x454b65);
        panel(oldB, oldOuter, b, outer, green ? 0x78ba39 : 0x605e75);
      });
      prev = row;
    }
  });
  const geometry = new THREE.BufferGeometry(), material = terrainMaterial();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  material.side = THREE.DoubleSide;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'saltos-vaults';
  mesh.castShadow = mesh.receiveShadow = true;
  root.add(mesh);
  const canopy = simplifyCanopy(foliage(1, 6, 0x96da3f), .55);
  canopy.scale.set(1.35, .74, 1.2);
  const plants = [
    ...instancePlacements(root, canopy, leaves, { name: 'saltos-canopy', cellSize: 640 }),
    ...instancePlacements(root, trailingVine({ height: 2.7, detail: 'low' }), vines, { name: 'saltos-vines', cellSize: 640 }),
  ];
  mesh.userData.dispose = () => { material.dispose(); plants.forEach(batch => batch.dispose()); };
}

function curtain(root, T, u, side) {
  const s = T.TOTAL * u, p = placeOnTrack(T, s), off = side * (T.HW + 6.2);
  const fall = waterfall({ width: 21, height: p.y + 16, run: 1.4, seed: 493 + side });
  fall.position.set(p.x - Math.cos(p.h) * off, .14, p.z + Math.sin(p.h) * off);
  fall.rotation.y = p.h + side * Math.PI / 2;
  const mist = fall.getObjectByName('waterfall-impact-mist');
  const sheet = fall.getObjectByName('falling-curtain');
  sheet.material.uniforms.tint.value.set(0x3ccff4);
  // The curtain disappears into the ceiling. The rock overhang, not a
  // straight top edge on a transparent plane, defines the source.
  const pos = sheet.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    pos.setZ(i, pos.getZ(i) + .36 * Math.sin(x * 1.9 + y * .19) + .19 * Math.cos(x * 3.1));
  }
  sheet.geometry.computeBoundingSphere();
  mist.material.uniforms.opacity.value = .42;
  fall.userData.setMapDetail = detail => fall.userData.setReduced(detail === 0);
  // The waterfall and the track teardown both visit this instanced field.
  let release = mist.userData.dispose;
  mist.userData.dispose = () => {
    if (!release) return;
    release(); mist.dispose(); release = null;
  };
  root.add(fall);
}

export function cascadePass(group, T) {
  const root = new THREE.Group();
  root.name = 'saltos-cascade';
  root.userData.pass = pass;
  vaults(root, T);
  pass.falls.forEach((u, i) => curtain(root, T, u, i ? 1 : -1));
  const hit = placeOnTrack(T, pass.skylight * T.TOTAL, 6);
  const light = godRays({ count: 4, spread: 10, length: 36, opacity: .085,
    color: 0xfff1bc, sun: T.def.palette.sunDirection.toArray(), seed: 113 });
  light.position.set(hit.x, hit.y, hit.z);
  root.add(light);
  group.add(root);
  return pass;
}
