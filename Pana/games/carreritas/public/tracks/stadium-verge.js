import { THREE, rng, placeOnTrack } from './world-kit.js';

// Bake the cut of the lawn and soft shade into one grass texture. It stays
// visible without shadow maps. Use the built placements so the shade follows
// both shortcut decks, the stands and the actual accepted tree positions.
export function mowInfield(group, T) {
  const land = T.group.getObjectByName('world-terrain');
  const canvas = document.createElement('canvas');
  const size = 1024;
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, size, size);
  ctx.translate(size / 2, size / 2);
  ctx.fillStyle = '#dedede';
  for (let x = -400; x < 400; x += 22) ctx.fillRect(x, -370, 11, 740);
  const random = rng(637);
  ctx.fillStyle = 'rgba(60,75,45,.09)';
  for (let i = 0; i < 80000; i++) ctx.fillRect(random()*800-400, random()*740-370, 1, 1);

  ctx.lineCap = 'round';
  function shade(x, z, x2, z2, width) {
    ctx.beginPath();
    ctx.moveTo(x, z);
    ctx.lineTo(x2, z2);
    for (const spread of [6, 3, 1, 0]) {
      ctx.lineWidth = width + spread;
      ctx.strokeStyle = 'rgba(18,31,48,.15)';
      ctx.stroke();
    }
  }
  for (const { a, b, w } of T.shortcuts) shade(a.x, a.z, b.x, b.z, w);
  T.group.traverse(o => {
    if (!o.userData.stand) return;
    const half = o.userData.stand.length / 2 - 3;
    const a = o.localToWorld(new THREE.Vector3(-half, 0, 0));
    const b = o.localToWorld(new THREE.Vector3(half, 0, 0));
    shade(a.x, a.z, b.x, b.z, 11);
  });
  const matrix = new THREE.Matrix4(), seen = new Set();
  function trees(o) {
    if (!o.isInstancedMesh || !/^(festive-(araguaney|apamate|palm)|stadium-shade-groves)$/.test(o.name)) return;
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, matrix);
      const x = matrix.elements[12], z = matrix.elements[14], cell = Math.round(x) + ',' + Math.round(z);
      if (seen.has(cell)) continue;
      seen.add(cell);
      shade(x, z, x + 1.1, z - 1.5, o.name === 'stadium-shade-groves' ? 8 : 4);
    }
  }
  T.group.traverse(trees);
  group.traverse(trees);
  const map = new THREE.CanvasTexture(canvas);
  map.flipY = false;
  land.traverse(o => {
    if (o.material !== land.material) return;
    const p = o.geometry.attributes.position, uv = [];
    for (let i = 0; i < p.count; i++) uv.push(p.getX(i) / size + .5, p.getZ(i) / size + .5);
    o.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  });
  land.material.map = map;
  group.userData.dispose = () => map.dispose();
}

// One mipmapped tile for the painted edge and the raked gravel. The left
// eighth stays light so the kerb can use the same draw as the stones.
function gravelTile() {
  const w = 384, h = 768, random = rng(8123);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d'), pixels = ctx.createImageData(w, h);
  const tau = 2 * Math.PI;
  for (let y = 0; y < h; y++) {
    const t = y / h * tau, sway = 1.3 * Math.sin(t) + .55 * Math.sin(3 * t);
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const rake = Math.cos((x + sway) * tau / 11);
      const patches = Math.sin(.06 * x + 3 * t) + Math.sin(.13 * x - 5 * t);
      const grain = random() + random() - 1;
      const tone = x < w / 8 ? 248 + 13 * grain : 208 + 10 * rake + 6 * patches + 53 * grain;
      pixels.data[i] = pixels.data[i+1] = pixels.data[i+2] = tone;
      pixels.data[i+3] = 255;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  for (let i = 0; i < 8000; i++) {
    const x = w * (.13 + .87 * random()), y = h * random(), size = .65 + 2.9 * random() ** 3;
    ctx.fillStyle = 'rgba(74,55,47,.34)';
    ctx.fillRect(x, y, size, size * 1.25);
    ctx.fillStyle = 'rgba(255,252,235,.67)';
    ctx.fillRect(x, y, size * .83, size * .62);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

// Shared cross sections follow the same tangent as the asphalt. Widen the
// gravel on the outside of a bend. Drop the painted lip under both shortcuts.
export function stadiumVerge(T) {
  const steps = 4 * Math.ceil(T.TOTAL / 6), repeats = Math.round(T.TOTAL / 12);
  const pos = [], uv = [], rgb = [], indices = [];
  const red = new THREE.Color(0xe3483d), white = new THREE.Color(0xfff6df);
  const seal = new THREE.Color(0x544e49), edge = new THREE.Color(0x917865);
  const sand = new THREE.Color(0xffdfad), rim = new THREE.Color(0xb49d76);
  const section = (i, side) => {
    const s = T.TOTAL * i / steps, p = placeOnTrack(T, s, side * T.HW);
    const dx = -side * Math.cos(p.h), dz = side * Math.sin(p.h);
    const x = p.x + dx * .6, z = p.z + dz * .6;
    const open = T.plankAt(x, z) != null || T.openAt(x, z, side * (T.HW + .6));
    const bend = Math.sin(placeOnTrack(T, s + 10).h - placeOnTrack(T, s - 10).h);
    const width = 4.4 + 2.8 * Math.max(0, side * bend) + .32 * Math.sin(s * .17);
    const at = (d, y, u, color) => ({ x: p.x + dx*d, y: p.y + y, z: p.z + dz*d,
      u, v: repeats * i / steps, color });
    return [
      at(-.06, .095, .01, seal), at(.09, open ? -.015 : .12, .015, seal),
      at(.23, open ? -.03 : .2, .03), at(.92, open ? -.085 : .18, .085),
      at(1.06, -.11, .1, seal), at(1.28, -.19, .14, edge),
      at(2.55, -.57, .42, sand), at(width - .28, -.605, .94, sand),
      at(width, -.68, 1, rim),
    ];
  };
  for (const side of [-1, 1]) {
    let prev = section(0, side);
    for (let i = 1; i <= steps; i++) {
      const row = section(i, side), first = pos.length / 3;
      const paint = (i - 1) % 4 < 2 ? white : red;
      for (let k = 0; k < row.length; k++) {
        for (const p of [prev[k], row[k]]) {
          pos.push(p.x, p.y, p.z);
          uv.push(p.u, p.v);
          (p.color || paint).toArray(rgb, rgb.length);
        }
        if (!k) continue;
        const a = first + 2 * k - 2;
        if (side > 0) indices.push(a,a+2,a+1, a+1,a+2,a+3);
        else indices.push(a,a+1,a+2, a+1,a+3,a+2);
      }
      prev = row;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const map = gravelTile();
  const material = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: .96 });
  const verge = new THREE.Mesh(geo, material);
  verge.name = 'road-shoulders';
  verge.receiveShadow = true;
  verge.userData.dispose = () => { map.dispose(); material.dispose(); };
  return verge;
}
