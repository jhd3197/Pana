import { THREE, M, box, mesh, tube, put, finish, placeOnTrack } from './world-kit.js';
import { rounded, sign } from '/engine/models/core/architecture-kit.js';
import { flagPole } from '/engine/models/props/flags.js';

const cream = M(0xfff1d7), navy = M(0x162942), teal = M(0x059d9a), red = M(0xf34549);
const gold = M(0xffb919), steel = M(0x72909b), lamp = M(0xfff3c2, { emissive: 0xffd874, emissiveIntensity: .8 });
const glass = M(0xffffff, { vertexColors: true, roughness: .24, metalness: .18 });

// A painted sky reflection. Opaque glazing gives the same silhouette on
// both sides of the bend, including when the camera is looking back.
function glazed(geometry, x, y, z) {
  geometry.computeBoundingBox();
  const p = geometry.attributes.position, { min, max } = geometry.boundingBox;
  const low = new THREE.Color(0x123353), high = new THREE.Color(0x73dce5), c = new THREE.Color();
  const colors = [];
  for (let i = 0; i < p.count; i++) {
    c.copy(low).lerp(high, (p.getY(i) - min.y) / (max.y - min.y));
    colors.push(c.r, c.g, c.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return mesh(geometry, glass, x, y, z);
}

// Four shuttered bays under a continuous viewing terrace. The coloured
// fascia of each bay repeats on the apron so they read from a moving car.
function garages(g) {
  g.add(box(20, .25, 42, steel, -22, 0, 9), box(14, 7.6, 39, cream, -23, 3.8, 9));
  for (const [i, paint] of [red, gold, teal, red].entries()) {
    const z = -5.25 + i * 9.5;
    g.add(box(.2, 5.6, 8.5, navy, -15.95, 2.9, z),
      box(.25, 4.9, 7.6, steel, -15.9, 2.6, z),
      box(.45, 1.3, 9.2, paint, -15.8, 6.45, z),
      box(3.6, .05, .22, paint, -14.1, .14, z - 4.1));
    for (let y = .6; y < 5; y += .65) g.add(box(.1, .07, 7.6, navy, -15.75, y, z));
    for (const dz of [-2.5, 0, 2.5]) g.add(box(.12, .72, 2.12, navy, -15.68, 3.93, z + dz));
  }
  g.add(box(16, .6, 40, navy, -23, 7.65, 9),
    glazed(new THREE.BoxGeometry(12, 3.6, 36), -23, 9.7, 9),
    box(16.5, .65, 40.5, cream, -23, 11.7, 9),
    box(16.6, .28, 40.6, teal, -23, 12.15, 9));
  for (let z = -9; z <= 27; z += 3) {
    g.add(box(.25, 3.8, .23, navy, -16.95, 9.7, z), box(.18, 1.3, .18, cream, -15.2, 8.5, z));
  }
  for (const y of [8.53, 9.1]) g.add(box(.15, .13, 36.2, cream, -15.2, y, 9));
}

function controlTower(g) {
  const x = -23;
  g.add(rounded(10, 11, 10, navy, x, 17, 0, .9));
  for (const [dx, paint] of [[-2, teal], [0, red], [2, gold]]) {
    g.add(box(1.65, 10, .18, paint, x + dx, 17, -5));
  }
  // Flared panoramic control room, with a continuous shade over the windows.
  const drum = (top, base, h) => new THREE.CylinderGeometry(top, base, h, 24);
  g.add(mesh(drum(8.9, 5.4, 2.7), cream, x, 21.35, 0),
    mesh(drum(9.4, 9.4, .66), navy, x, 23, 0),
    mesh(drum(9.35, 9.35, .33), red, x, 23.48, 0),
    glazed(drum(9, 8, 4), x, 25.6, 0),
    mesh(drum(10, 10, .6), gold, x, 27.9, 0),
    mesh(drum(9.8, 10, .55), navy, x, 28.46, 0),
    mesh(drum(6.2, 9.8, .94), cream, x, 29.2, 0));
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 12, dx = Math.sin(a), dz = Math.cos(a);
    g.add(tube([x + 8 * dx, 23.55, 8 * dz], [x + 9 * dx, 27.68, 9 * dz], .13, navy));
  }
  for (const dx of [-3.7, 3.7]) {
    g.add(tube([x + dx, 29, 0], [x + dx, 33, 0], .14, steel),
      mesh(new THREE.SphereGeometry(.35, 8, 5), lamp, x + dx, 33.2, 0));
  }
}

function skybridge(g) {
  // The far stair core and both braces stay off the track. The underside
  // lighting is recessed into the deck, above even the high chase camera.
  g.add(rounded(5.2, 18, 7, cream, 16, 9, 0, .6),
    box(3.7, 17, .26, teal, 16, 8.6, -3.5), box(.8, 17, .28, gold, 15, 8.6, -3.54),
    box(5.6, 1, 7.4, navy, 16, .57, 0),
    box(37, 1.1, 6.6, navy, -.5, 13.46, 0),
    glazed(new THREE.BoxGeometry(36, 3.8, 5), -1, 15.85, 0),
    box(38, .6, 7.3, cream, 0, 18, 0), box(38, .28, 7.3, teal, 0, 18.44, 0));
  for (const side of [-1, 1]) {
    const z = side * 3.35;
    g.add(box(35, 1.65, .25, navy, 0, 13.6, z),
      box(35, .23, .28, red, 0, 14.53, z), box(35, .18, .28, gold, 0, 12.7, z));
    for (let i = -6; i <= 6; i++) {
      const post = box(.24, 3.93, .22, navy, i * 2.5, 15.87, side * 2.55);
      post.rotation.z = i % 2 ? .26 : -.26;
      g.add(post);
    }
    for (const end of [-1, 1]) {
      for (let k = 0; k < 14; k++) {
        const y = k % 2 ? 14 : 13.2;
        g.add(box(.8, .8, .1, cream, end * (5 + k * .8), y, side * 3.5));
      }
      const anchor = end < 0 ? [-16.5, 11.9] : [15, 8.5];
      g.add(tube([...anchor, side * 2], [end * 11, 13.2, side * 2], .36, navy));
    }
  }
  for (let x = -10; x <= 10; x += 4) g.add(box(1.7, .16, 3, lamp, x, 12.88, 0));
  put(g, sign('PANA', 8.5, 2.35, { background: '#162942', color: '#ffca36', border: false }), 0, -3.57, 13.7, Math.PI);
}

// Local +Z follows the race and -X is the outside of this left-hand bend.
// The sign at .43 precedes this crossing by 24 m. The existing grandstand
// sits behind the garages, further east.
export function paddock(group, T) {
  const u = .441, p = placeOnTrack(T, T.TOTAL * u), ground = T.terrainAt(p.x, p.z);
  const structure = new THREE.Group();
  garages(structure);
  controlTower(structure);
  skybridge(structure);
  const root = finish(structure, Infinity);
  root.name = 'stadium-paddock';
  root.userData.crossing = { u, bays: 4, underside: ground + 12.525 };
  put(root, flagPole({ h: 7 }), -23, 0, 29.65, Math.PI, 1.45);
  put(group, root, p.x, p.z, ground, p.h);

  // Feed the same local footprints to festive() to reserve the building
  // and stair core without closing off the rest of the paddock shoulder.
  return [[-22, -6, 12], [-22, 9, 12], [-22, 24, 12], [16, 0, 6]].map(([x, z, r]) => ({
    x: p.x + x * Math.cos(p.h) + z * Math.sin(p.h),
    z: p.z - x * Math.sin(p.h) + z * Math.cos(p.h), r,
  }));
}
