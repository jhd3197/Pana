import { THREE, sea, put, finish } from './world-kit.js';
import { coastalLighthouse } from '/engine/models/props/coastal.js';
import { addIslands } from './saltos-islands.js';
import { viaduct } from './saltos-viaduct.js';
import { launchRings } from './saltos-ring.js';
import { cascadePass } from './saltos-cascade.js';
import { flyBy } from './saltos-flock.js';
import { boostTrails } from './saltos-trails.js';

// East, south, radius, height and (where present) fall direction from +X.
// Keep the inside of the long eastern descent open to the archipelago.
const beacon = [-365, -276, 33, 28];
const sites = [
  // Low opening channel and the island inside the spiral.
  [-174, 156, 35, 48, 1.92], [-221, 153, 18, 17], [-114, 96, 13, 42],
  [-117, 275, 38, 33, -2], [-205, 253, 17, 10], [-37, 339, 54, 69, -1.4],
  [3, 115, 62, 94, 1.93], [52, 97, 19, 53, -.2], [-26, 58, 18, 67, -1.9],
  [-49, 141, 19, 36], [121, 250, 29, 34], [166, 300, 34, 23],
  // Open side of the viaduct, then a narrow cut through two falls.
  [164, 107, 44, 74, 2.84], [209, 111, 13, 29], [269, 70, 34, 43, .47],
  [370, 15, 27, 54, 3.04], [393, 67, 17, 18], [318, -86, 32, 66, 2.8],
  [195, -80, 38, 67, .28], [214, -19, 18, 20], [173, -165, 47, 30],
  [291, -289, 40, 51], [203, -360, 22, 13], [121, -362, 26, 22],
  // Ring runway and lighthouse turn. Leave a window onto open sea at the top.
  [55, -197, 49, 59, -1], [38, -350, 22, 9], [-54, -233, 32, 57, -1.38],
  [-135, -357, 41, 68, .85], [-182, -209, 42, 47, -1.85], beacon,
  [-381, -176, 41, 75, .4], [-359, -101, 16, 36], [-212, -121, 33, 39, 2.28],
  // Return slalom and distant terraces.
  [-192, 7, 39, 76, 2.7], [-334, -24, 37, 58, .43], [-244, 58, 14, 18],
  [-403, 112, 30, 30], [-309, 268, 31, 21], [-440, 38, 55, 65],
  [-45, -105, 52, 40], [17, -49, 25, 28], [405, 245, 78, 95, -2.48],
  [540, 170, 68, 128], [475, -170, 77, 84], [370, -420, 62, 123],
  [-63, -525, 120, 120], [-490, -390, 85, 105], [-594, -295, 68, 79],
  [-530, 285, 80, 99], [-221, 525, 95, 130], [216, 518, 138, 93],
];

export function environment() {
  const group = new THREE.Group();
  const ocean = sea((x, z) => {
    let shore = 120;
    for (const [cx, cz, r] of sites) {
      if (Math.abs(cx - x) < r + shore && Math.abs(cz - z) < r + shore) {
        shore = Math.min(shore, Math.hypot(x - cx, z - cz) - r);
      }
    }
    return -Math.max(.3, shore * .16 + Math.sin(x * .054 + Math.cos(z * .038) * 3));
  }, { size: 1600 });
  const { shallow, deep, sky } = ocean.material.uniforms;
  shallow.value.set(0x1bf3dc);
  deep.value.set(0x056ecc);
  sky.value.set(0xb4e6ff);
  group.add(ocean);
  return { group, groundAt: () => 0, update: ocean.userData.tick };
}

export function scenery(group, kit, T) {
  addIslands(group, T, sites, beacon);
  kit.chevrons(group, T, { minCurve: .015 });
  viaduct(group, T);
  cascadePass(group, T);
  flyBy(group, T);
  T.boostRings = launchRings(group, T);
  T.updateBoostTrails = boostTrails(group);
  const [x, z, , y] = beacon;
  put(group, finish(coastalLighthouse()), x, z, y, 1.53, 3.6);
}
