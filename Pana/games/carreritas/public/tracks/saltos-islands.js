import * as THREE from 'three';
import { clamp, lerp, rng, smoothstep } from '/engine/random.js';
import { terrainMaterial } from '/engine/worlds/terrain-material.js';
import { simplifyCanopy } from '/engine/worlds/coastal/forest-detail.js';
import { natureSurface } from '/engine/models/core/nature-surface.js';
import { instancePlacements } from '/engine/models/core/static-batch.js';
import { impostorPlacements, IMPOSTOR_FROM } from '/engine/models/core/impostor.js';
import { waterfall } from '/engine/models/effects/waterfall.js';
import { waterSurface } from '/engine/models/effects/water-surface.js';
import { mangoTree } from '/engine/models/vegetation/mango-tree.js';
import { moriche } from '/engine/models/vegetation/moriche.js';
import { foliage } from '/engine/models/vegetation/canopy.js';
import { mossRock } from '/engine/models/vegetation/moss-rock.js';

const TAU = Math.PI * 2;
// Two broken terraces, a recessed wall below the cap, and a sunlit grassy rim.
// Each column carries its fluting all the way up from the waterline.
const profile = [
  // height, radius, colour
  [-.05, 1, 0x214958], [.01, .99, 0x215477], [.055, .94, 0x4e5569],
  [.23, .91, 0x686b78], [.29, .9, 0x95898c], [.31, .83, 0x3d4354],
  [.41, .84, 0x606578], [.7, .81, 0x837e8b], [.72, .77, 0x3f4259],
  [.87, .78, 0x827780], [.932, .76, 0x373d55], [.948, .8, 0x30613b],
  [.986, .78, 0x78b432], [1, .72, 0xa6d947], [1, .54, 0x66b237],
  [1, .3, 0x38793d],
].map(([y, radius, tint]) => [y, radius, new THREE.Color(tint)]);

// Use the same ring connections for the land and its shallows. Shared vertices
// across the wrap keep the stone normals and the white fringe continuous.
function connect(index, start, rows, columns) {
  for (let i = 0; i < columns; i++) {
    const a = start + i * rows, b = start + (i + 1) % columns * rows;
    for (let j = 0; j < rows - 1; j++) {
      index.push(a + j, a + j + 1, b + j, b + j, a + j + 1, b + j + 1);
    }
  }
}

// Recess the wall at the source so the animated curtain clears the entire
// cliff. The small fan on top joins the lip instead of leaving water in midair.
function cascade(root, shoal, x, z, radius, height, angle, seed) {
  const dx = Math.cos(angle), dz = Math.sin(angle);
  const width = radius * .59, reach = radius * .96;
  const fall = waterfall({ width, height, run: radius * .19, seed });
  fall.position.set(x + dx * reach, .19, z + dz * reach);
  fall.rotation.y = Math.PI / 2 - angle;
  const sheet = fall.getObjectByName('falling-curtain');
  sheet.material.uniforms.tint.value.set(0x52dcff);
  const mist = fall.getObjectByName('waterfall-impact-mist');
  mist.scale.set(1.3, 1, 1);
  mist.position.z = 1;
  fall.userData.setMapDetail = detail => {
    fall.userData.setReduced(detail === 0);
    mist.material.uniforms.opacity.value = detail === 0 ? .68 : .34;
  };
  // Track teardown also visits the mist directly. Release its instance
  // buffer once, whichever of the two callbacks gets there first.
  let release = mist.userData.dispose;
  mist.userData.dispose = () => {
    if (!release) return;
    release(); mist.dispose(); release = null;
  };
  // Rápida keeps the first twelve spray sprites. Interleave the three
  // impact points by copying the matrices so they still span the outlet.
  const bases = mist.instanceMatrix.array.slice(), spray = mist.count / 3;
  for (let i = 0; i < mist.count; i++) {
    const j = (i % 3) * spray + Math.floor(i / 3);
    mist.instanceMatrix.array.set(bases.subarray(j * 16, j * 16 + 16), i * 16);
  }
  mist.renderOrder = 3;
  // Split the lip into uneven strands, with a broken silhouette at the edges.
  const p = sheet.geometry.attributes.position, uv = sheet.geometry.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const u = uv.getX(i), v = uv.getY(i);
    p.setZ(i, p.getZ(i) + Math.sin(u * 32 + seed) * Math.sin(v * Math.PI) * width * .055);
    p.setX(i, p.getX(i) * (1 + .13 * Math.sin(v * 16 + u * 7) * (1 - v)));
  }
  sheet.geometry.computeBoundingSphere();
  // A thin core under the curtain catches turquoise light in its shadows.
  const path = [[.03, .05, .04, 0], [.2, .16, .06, .9], [.4, .21, .12, 1], [.66, .27, .23, 1], [.77, .295, .87, 1]];
  for (let k = 1; k <= 8; k++) {
    const t = k / 8;
    path.push([.747 + .19 * t * t, .23 + .03 * Math.sin(t * 14), .38 + .48 * t, .94, t]);
  }
  path.forEach(([along, span, foam, mask, t = 0], row) => {
    for (const side of [-1, -.75, .75, 1]) {
      const across = span * side;
      shoal.position.push(x + (dx * along - dz * across) * radius, height * (1 - t) + .19,
        z + (dz * along + dx * across) * radius);
      shoal.depth.push(.62); shoal.foam.push(foam); shoal.mask.push(Math.abs(side) === 1 ? 0 : mask);
      const i = shoal.depth.length - 1;
      if (row > 0 && side > -1) shoal.index.push(i - 5, i - 4, i - 1, i - 1, i - 4, i);
    }
  });
  for (const child of fall.children) if (child !== mist) child.renderOrder = 2;
  root.add(fall);
}

// Sites are [x, z, nominal radius, height, optional spill direction]. The
// angle starts on +X and runs towards +Z. All placements use the built rim.
export function addIslands(group, T, sites, beacon) {
  const root = new THREE.Group();
  root.name = 'saltos-islands';
  const position = [], color = [], index = [], c = new THREE.Color();
  const shoal = { position: [], depth: [], foam: [], mask: [], index: [] };
  const stones = [], leaves = [], palms = [], mangos = [], nearTrees = [];
  const bank = [[-.6, .3, 1, 1], [.8, .48, .82, .8], [2.8, .97, .28, .6], [7, 3, 0, 0]];
  function stack(site, seed, spur = false) {
    const [x, z, radius, height, angle] = site;
    const r = Math.min(radius, (T.roadDistance(x, z) - T.HW - 4) / 1.15);
    if (r < 3) return;
    const random = rng(seed), phase = random() * TAU;
    const columns = spur ? 10 : Math.round(clamp(1.65 * r, 36, 74)), rows = profile.length;
    const base = position.length / 3, shore = shoal.position.length / 3;
    const falls = angle != null;
    const grooves = Math.max(3, Math.floor(columns / 4) - 2);
    for (let i = 0; i < columns; i++) {
      const local = i / columns * TAU, a = local + (angle ?? 0);
      const dx = Math.cos(a), dz = Math.sin(a);
      const channel = falls ? 1 - smoothstep((Math.min(local, TAU - local) - .4) / .32) : 0;
      const ridge = .65 * Math.sin(a * grooves + phase) + .35 * Math.sin(a * (grooves + 7));
      const shape = .945 + .09 * Math.cos(a * 3 - phase) + .07 * Math.sin(a * 5 + phase) + .083 * ridge;
      const rise = Math.min(height * .085, 4) * (.64 * Math.sin(a * 3 + phase) + .36 * Math.sin(a * 8));
      const pocket = .5 + .5 * Math.cos(a * 4 - phase);
      for (let j = 0; j < rows; j++) {
        const [v, distance, tint] = profile[j];
        const shelf = j >= 3 && j <= 5 ? .08 * pocket : 0;
        const wall = (shape + .022 * Math.sin(a * 12 + v * 12)) * distance + shelf;
        const spillway = (.72 + .17 * (1 - v) ** 2) / Math.max(.65, Math.cos(local));
        const d = r * Math.min(1.115, lerp(wall, Math.min(distance, spillway), channel));
        const ledge = Math.sin(v * Math.PI) * (.11 * Math.sin(a * 3 + v * 4 + phase) + .04 * ridge);
        const h = (v + ledge * (1 - channel)) * height + (1 - channel) * rise * v * smoothstep((distance - .3) / .44);
        const px = x + d * dx, pz = z + d * dz;
        position.push(px, h, pz);
        c.copy(tint).multiplyScalar(.94 + (j < 12 ? .59 : .12) * ridge + random() * .15);
        if (j < 11) c.multiplyScalar(1 - .35 * channel);
        color.push(c.r, c.g, c.b);
        if (j === 1) {
          const surf = Math.min(r / 12, .68 + random() * .85);
          for (const [extra, depth, foam, mask] of bank) {
            const dist = d + surf * extra;
            shoal.position.push(x + dx * dist, .14, z + dz * dist);
            shoal.depth.push(depth); shoal.foam.push(foam); shoal.mask.push(mask);
          }
          if (!spur && random() < .16 && !channel) {
            const scale = Math.min(r * 1.15 - d, 1 + random() * 3.5);
            stones.push({ x: px, y: -.2, z: pz, rot: a, scale });
          }
        }
        if (channel > 0) continue;
        if ((j === 4 && pocket > .69 || j === 13) && random() < (spur ? .16 : .3)) {
          const scale = Math.min(r * .18, 1.5 + random() * 4.5, (r * 1.15 - d) / 1.28);
          leaves.push({ x: px, y: h, z: pz, rot: a, scale });
        }
        if (j === 15 && !spur && site !== beacon && random() < .17 && r > 8) {
          const trees = T.roadDistance(px, pz) < IMPOSTOR_FROM ? nearTrees : random() < .29 ? palms : mangos;
          trees.push({ x: px, y: h - .25, z: pz, rot: a, scale: Math.min(r * .12, .8 + random() * 1.2) });
        }
      }
    }
    connect(index, base, rows, columns);
    connect(shoal.index, shore, bank.length, columns);
    const center = position.length / 3;
    position.push(x, height, z); color.push(.05, .26, .045);
    for (let i = 0; i < columns; i++) {
      index.push(base + (i + 1) * rows - 1, center, base + ((i + 1) % columns + 1) * rows - 1);
    }
    if (falls) cascade(root, shoal, x, z, r, height, angle, seed);
    if (spur || height < 14 || r < 16) return;
    // A small group of worn, lower columns breaks the silhouette on one side.
    const count = 2 + Math.floor(random() * 3), start = (angle ?? phase) + .85 + random() * 3.5;
    for (let i = 0; i < count; i++) {
      const a = start + i * .3, d = r * (.84 + random() * .07);
      stack([x + d * Math.cos(a), z + d * Math.sin(a), r * (.145 + random() * .056),
        height * (.18 + .68 * random())], seed * 7 + i, true);
    }
  }
  sites.forEach((site, i) => stack(site, 4129 + i));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const material = terrainMaterial();
  const cliffs = new THREE.Mesh(natureSurface(geo, 'grass'), material);
  cliffs.name = 'world-terrain';
  cliffs.castShadow = cliffs.receiveShadow = true;
  root.add(cliffs);

  const foam = new THREE.BufferGeometry();
  foam.setAttribute('position', new THREE.Float32BufferAttribute(shoal.position, 3));
  foam.setAttribute('waterDepth', new THREE.Float32BufferAttribute(shoal.depth, 1));
  foam.setAttribute('waterFoam', new THREE.Float32BufferAttribute(shoal.foam, 1));
  foam.setAttribute('waterMask', new THREE.Float32BufferAttribute(shoal.mask, 1));
  foam.setIndex(shoal.index);
  const wash = waterSurface(foam, { color: 0x49ebe7, amplitude: .03, opacity: .97 });
  wash.name = 'saltos-surf'; wash.renderOrder = 1;
  root.add(wash);

  const instances = [];
  function place(model, points, name) {
    instances.push(...instancePlacements(root, model, points, { name, cellSize: 640, castShadow: false }));
  }
  place(mossRock({ seed: 17, color: 0x635f69, moss: false }), stones, 'saltos-rocks');
  const crown = simplifyCanopy(foliage(1, 23, 0x92d933), .6);
  crown.scale.set(1.28, .72, 1);
  place(crown, leaves, 'saltos-brush');
  const options = { fruit: false, seed: 3 };
  place(mangoTree({ ...options, detail: 'far' }), nearTrees, 'saltos-mangos');
  impostorPlacements(root, moriche({ ...options, detail: 'lite' }), palms, { name: 'saltos-palms', cellSize: 640 });
  impostorPlacements(root, mangoTree(options), mangos, { name: 'saltos-orchards', cellSize: 640 });
  root.userData.dispose = () => {
    material.dispose();
    instances.forEach(mesh => mesh.dispose());
  };
  group.add(root);
}
