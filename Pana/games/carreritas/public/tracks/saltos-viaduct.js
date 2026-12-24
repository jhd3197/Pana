import { THREE, M, box, tube, finish, placeOnTrack, put, rng } from './world-kit.js';
import { instancePlacements } from '/engine/models/core/static-batch.js';
import { hibiscus } from '/engine/models/vegetation/hibiscus.js';
import { glassAt, skyBridge } from './saltos-road.js';

const concrete = M(0xddd8c6), steel = M(0x184057), paint = M(0xff652c);
const palette = [0x28475c, 0x6692a1, 0xf6edd3, 0xff6121, 0x08c1cd, 0x153348].map(n => new THREE.Color(n));

// Join sections of a single swept deck. The cantilever, kerbs and two
// continuous rail tubes all tilt with the road, including above the start.
function deck(T, furniture, beds) {
  const points = [], colors = [], n = Math.round(T.TOTAL / 3) * 2;
  function strip(a, b, c, d, color) {
    const { r, g, b: blue } = palette[color];
    for (const v of [a, b, c, c, b, d]) {
      points.push(...v);
      colors.push(r, g, blue);
    }
  }
  const random = rng(364);
  let last;
  for (let i = 0; i <= n; i++) {
    const s = T.TOTAL * i / n, p = placeOnTrack(T, s);
    const cos = Math.cos(p.h), sin = Math.sin(p.h), tilt = T.def.crossfall(s, 1, T);
    const section = side => {
      const at = (out, y) => {
        const off = side * (T.HW + out);
        return [p.x - cos * off, p.y + tilt * off + y, p.z + sin * off];
      };
      if (i < n && i % 4 === 0) {
        const [x, y, z] = at(.4, 0);
        const post = box(.22, 1.18, .21, steel, x, y + .66, z);
        post.rotation.y = p.h;
        furniture.add(post);
        // Flower troughs along the straights leave the inside of bends open.
        if (i % 8 === 0 && Math.sin(s * .032 + side * 1.5) > .44 && Math.abs(tilt) < .18) {
          const [bx, by, bz] = at(.93, 0);
          const bed = box(1.1, .55, 4, steel, bx, by, bz);
          bed.rotation.y = p.h;
          furniture.add(bed);
          for (const d of [-1.3, 0, 1.3]) beds.push({ x: bx + sin * d, y: by + .22, z: bz + cos * d,
            rot: p.h + random() * 5, scale: .58 + .27 * random() });
        }
      }
      return [glassAt(i / n) ? at(-.9, -.94) : at(-4, -1.8), at(.74, -.74), at(.74, .16), at(-.47, .16),
        at(.37, .61), at(.37, .7), at(.32, 1.08), at(.32, 1.28), at(.54, 1.28), at(.54, 1.08)];
    };
    const row = [section(-1), section(1)];
    if (last) {
      if (!glassAt((i - .5) / n)) strip(last[0][0], last[1][0], row[0][0], row[1][0], 5);
      for (let j = 0; j < 2; j++) {
        const a = last[j], b = row[j];
        for (const [k, color] of [[0, 0], [1, 1], [2, i % 4 < 2 ? 3 : 2], [4, 1], [6, 4], [7, 2], [8, 0]]) {
          strip(a[k], a[k+1], b[k], b[k+1], color);
        }
      }
    }
    last = row;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .65 });
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'saltos-viaduct';
  mesh.userData.dispose = () => material.dispose();
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

export function viaduct(group, T) {
  const furniture = new THREE.Group(), beds = [];
  skyBridge(T, furniture, steel);
  group.add(deck(T, furniture, beds));
  for (let s = 12; s < T.TOTAL; s += 36) {
    const { x, y, z, h } = placeOnTrack(T, s);
    // Over the crossing, span the low straight without planting a pier in it.
    if (y > 45) {
      const lower = T.nearest(x, z, 10);
      if (lower.d < 18 && T.heightAtS(lower.s) < y - 20) continue;
    }
    const pier = new THREE.Group();
    pier.add(box(3.4, y, 3, concrete, 0, y / 2 - 1.3, 0),
      box(4, 1.6, 3.6, steel, 0, .61, 0), box(3.6, .65, 3.2, paint, 0, 1.7, 0));
    const slope = T.def.crossfall(s, 1, T);
    for (const side of [-1, 1]) {
      const arm = tube([0, y - 6, 0], [side * 6.5, y - 1.05 - slope * side * 6.5, 0], .88, concrete);
      pier.add(arm);
    }
    put(furniture, pier, x, z, 0, h);
  }
  // The gantry and bend markers stand just outside the viaduct.
  function bracket(s, { x, y, z }) {
    const p = placeOnTrack(T, s);
    const side = Math.sign((z - p.z) * Math.sin(p.h) - (x - p.x) * Math.cos(p.h));
    const edge = placeOnTrack(T, s, side * (T.HW - .5));
    const shelf = box(2.7, .32, 1.1, steel, x, y - .16, z);
    shelf.rotation.y = p.h;
    furniture.add(shelf, tube([edge.x, edge.y - .76, edge.z], [x, y - .28, z], .27, steel));
  }
  for (const side of [-1, 1]) bracket(T.LINE, placeOnTrack(T, T.LINE, side * (T.HW + 2)));
  for (const sign of group.children) {
    if (sign.name === 'bend-chevron-board') bracket(sign.userData.s, sign.position);
  }
  // Short landing stages hold the wooden sector boards outside the rails.
  for (const [u] of T.def.sectors) {
    const p = placeOnTrack(T, u * T.TOTAL, T.HW + 6);
    const platform = box(9, .54, 2.4, steel, p.x, p.y - .27, p.z);
    platform.rotation.y = p.h;
    furniture.add(platform, tube([p.x, p.y, p.z], [p.x, -.5, p.z], .62, concrete));
  }
  group.add(finish(furniture, 180));
  const flowers = instancePlacements(group, hibiscus({ detail: 'low' }), beds, { name: 'saltos-flowers', cellSize: 140, castShadow: false });
  for (const mesh of flowers) mesh.userData.dispose = () => mesh.dispose();
}
