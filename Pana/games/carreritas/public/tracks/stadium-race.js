// i18n-ignore-file: race sign lettering stays Spanish.
import { THREE, M, mesh, box, tube, finish, put, placeOnTrack } from './world-kit.js';
import { rounded, sign } from '/engine/models/core/architecture-kit.js';
import { plankElevation } from '../course-rules.js';
import { gridSlot, MAX_RACERS } from '../online-rules.js';

const red = M(0xf13749), navy = M(0x112039), gold = M(0xffb719), white = M(0xfff6df);
const teal = M(0x00b9bd), rubber = M(0x23293b), tread = M(0x373f56);
const lamp = M(0xfffbe5, { emissive: 0xfff0c1, emissiveIntensity: .86 });

export function finishGate(T) {
  const gate = new THREE.Group(), edge = T.HW + 2.3;
  gate.add(rounded(23, 2.95, 2.8, navy, 0, 8.35, 0, .4),
    rounded(24, .52, 3.2, red, 0, 9.95, 0, .13),
    box(21, .16, 2.85, gold, 0, 7.08, 0));
  const label = sign('META', 8.2, 2.45, { background: '#112039', color: '#fff6df', border: false });
  for (const side of [-1, 1]) {
    const x = edge * side;
    gate.add(rounded(2.4, 11.6, 3.35, navy, x, 5, 0, .32),
      rounded(2.75, 2.6, 3.8, red, x, .6, 0, .18),
      rounded(2.65, .44, 3.5, gold, x, 10.73, 0, .11));
    for (const face of [-1, 1]) {
      gate.add(box(.46, 8.35, .14, teal, x, 6.08, face * 1.7));
      for (const y of [2.55, 3.2, 3.85]) {
        const slash = box(1.5, .32, .14, white, x, y, face * 1.82);
        slash.rotation.z = side * .36;
        gate.add(slash);
      }
      for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) {
        if ((i + j) % 2) continue;
        gate.add(box(.57, .57, .08, white, side * (4.5 + .57 * i), 7.55 + .57 * j, face * 1.41));
      }
    }
    put(gate, label.clone(), 0, 1.45 * side, 8.38, side < 0 ? Math.PI : 0);
    for (let i = 0; i < 4; i++) gate.add(box(1.4, .15, 1.25, lamp, side * (1.2 + i * 2.2), 6.87, 0));
    for (const z of [-5, 5]) gate.add(tube([x, 0, z], [x, 6, 0], .38, red));
  }
  const root = finish(gate, Infinity);
  root.name = 'stadium-finish';
  return root;
}

// Track markings follow the starting slots even when fewer cars enter.
function grid(parts, T) {
  for (let i = 0; i < MAX_RACERS; i++) {
    const { lane, row } = gridSlot(i);
    const p = placeOnTrack(T, T.LINE - 9 - row * 8, lane);
    const marks = new THREE.Group();
    marks.add(box(4.9, .018, .19, white, 0, 0, 2.74),
      box(2.1, .018, .21, gold, 0, 0, 3.13));
    for (const side of [-1, 1]) marks.add(box(.18, .018, 1.9, white, side * 2.36, 0, 1.7));
    put(parts, marks, p.x, p.z, p.y + .144, p.h);
  }
}

// A hollow racing tyre straddles the alternate route. The bright rims and
// tread are baked with the edge beams so a gate adds no per-lap allocations.
function tyre(parts, z, y) {
  const rim = new THREE.Group();
  rim.add(mesh(new THREE.TorusGeometry(9.15, 1.56, 10, 52), rubber));
  for (const side of [-1, 1]) {
    rim.add(mesh(new THREE.TorusGeometry(8.83, .19, 5, 52), gold, 0, 0, 1.53 * side),
      mesh(new THREE.TorusGeometry(8.18, .11, 5, 52), white, 0, 0, 1.24 * side));
    for (let i = 0; i < 48; i++) {
      const a = i * Math.PI / 24;
      const lug = box(.84, .42, 1.32, tread, 10.51*Math.sin(a), 10.51*Math.cos(a), side*.53);
      lug.rotation.set(0, side*.34, -a, 'ZXY');
      rim.add(lug);
    }
  }
  for (const x of [-7, 7]) {
    bridgeSupport(parts, x, z, y);
  }
  rim.position.set(0, y + 5.45, z);
  parts.add(rim);
}

function bridgeSupport(parts, x, z, y) {
  parts.add(rounded(4.2, y + .8, 4, navy, x, y/2 - .4, z, .36),
    rounded(5.3, 2.25, 5.2, red, x, .25, z, .45),
    box(4.35, .46, 4.15, gold, x, 2, z));
}

function highRoad(group, sc) {
  const bridge = new THREE.Group(), dx = sc.b.x - sc.a.x, dz = sc.b.z - sc.a.z;
  const len = Math.hypot(dx, dz), n = Math.ceil(len/3);
  const level = u => plankElevation(sc, u) - sc.a.y;
  for (const side of [-1, 1]) for (let i = 0; i < n; i++) {
    const z = i * len/n, a = level(i/n), b = level((i+1)/n);
    const paint = Math.floor(i/2) % 2 ? white : gold;
    const rail = box(.53, .54, len/n + .12, paint, side * (sc.w/2 - .17), (a+b)/2 - .18, z + len/(2*n));
    rail.rotation.x = -Math.atan2(b-a, len/n);
    bridge.add(rail);
    if (i%5 === 0 && a > 1.7) {
      bridge.add(tube([side*3.7, -.55, z], [0, a-.1, z], .22, teal));
    }
  }
  tyre(bridge, .5*len, level(.5));
  const root = finish(bridge, Infinity);
  root.name = 'stadium-high-road';
  put(group, root, sc.a.x, sc.a.z, sc.a.y, Math.atan2(dx, dz));
}

export function raceDay(group, T) {
  const parts = new THREE.Group();
  grid(parts, T);
  group.add(finish(parts, 155));
  highRoad(group, T.shortcuts[1]);
}
