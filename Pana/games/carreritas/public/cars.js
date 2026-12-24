// Carreritas's garage: each car's stats and blurb (car-definitions.js) joined to
// its shared model builder in /engine/models/vehicles/cars.js.
import * as THREE from 'three';
import { CAR_BUILDERS, CAR_SPECS } from '/engine/models/vehicles/cars.js';
import { S, DARK, mesh, box, tube, batchParts, detachable } from '/engine/models/vehicles/car-kit.js';
import { CAR_DEFINITIONS } from './car-definitions.js';

// A recessed race light between the two exhaust positions. Set the lip
// under each model's bumper, including cars with the plate on that bumper.
function diffuser(car, bumper) {
  const { fit } = car;
  const z = fit.tailZ(bumper.y) - bumper.d, y = Math.min(fit.sill, bumper.y - bumper.h / 2 - .06);
  const housing = new THREE.Group(), carbon = DARK();
  const lamp = S('#c72820', { emissive: 0xa00900, emissiveIntensity: .65 });
  // The bumper can break away. Keep the tray anchored in the chassis.
  const bottom = y - .065, top = fit.sill + .065;
  housing.add(box(.65, top - bottom, .51, carbon, 0, (top + bottom)/2, z + .19));
  for (const side of [-1, 1]) {
    const vane = box(.044, .17, .45, carbon, side * .28, y - .058, z + .147);
    vane.rotation.z = side * .28;
    housing.add(vane);
  }
  for (let i = -1; i <= 1; i++) housing.add(box(.125, .092, .024, lamp, i * .15, y, z - .064));
  car.brakeLamp = { y, z: z - .081 };
  car.chassis.add(...batchParts(housing).children.slice());
}

// A swept foil with folded tips. Consecutive sections share their edges
// but carry separate colours, keeping the three bands sharp in one draw.
function macawFoil(half, accent) {
  const positions = [], colors = [];
  const section = [[-.05,-.22],[-.055,.09],[-.01,.22],[.045,.19],[.09,-.1],[.055,-.22]];
  const carbon = new THREE.Color('#1c243a'), stripe = new THREE.Color(accent ?? '#effbff');
  // Span fraction, rise, sweep, chord scale, upper colour of the next panel.
  const stations = [
    [0, 0, 0, 1, carbon], [.48, 0, 0, 1, stripe],
    [.59, .01, -.02, 1, new THREE.Color('#ffbf0c')],
    [.81, .09, -.08, .98, new THREE.Color('#1374ff')],
    [.94, .23, -.16, .89, new THREE.Color('#ff2733')],
    [1, .44, -.24, .48],
  ];
  function triangle(a, b, c, ink) {
    positions.push(...a, ...b, ...c);
    for (let k = 0; k < 3; k++) colors.push(ink.r, ink.g, ink.b);
  }
  for (const sign of [-1, 1]) {
    const rows = stations.map(([span, rise, sweep, chord]) =>
      section.map(([h, z]) => [sign * span * half, rise + h, sweep + chord * z]));
    for (let i = 1; i < rows.length; i++) {
      const [a, b] = sign > 0 ? [rows[i-1], rows[i]] : [rows[i], rows[i-1]];
      for (let j = 0; j < section.length; j++) {
        const k = (j + 1) % section.length;
        const ink = i === 1 && j === 5 ? stripe : stations[i-1][4];
        triangle(a[j], b[j], b[k], ink);
        triangle(a[j], b[k], a[k], ink);
      }
    }
    const cap = rows.at(-1);
    if (sign > 0) cap.reverse();
    for (let i = 2; i < cap.length; i++) triangle(cap[0], cap[i-1], cap[i], carbon);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return mesh(geo, S(0xffffff, { vertexColors: true, roughness: .33 }));
}

function macaw(car, accent) {
  const { fit } = car, group = new THREE.Group();
  group.name = 'guacamaya-wing';
  // Hatchbacks have almost no deck. Bracket their roof's rear edge so
  // cargo, the rear glass and any spare wheel stay clear of the foil.
  const roof = fit.cabin.zR - fit.zR < .8 && fit.roof;
  // On an open jeep the roof entry describes the roll bar itself.
  const baseZ = !roof ? fit.zR + .14 : fit.cabin.open ? (roof.zF + roof.zR)/2 : roof.zR + .055;
  const baseY = roof ? roof.y(baseZ) : fit.topOf(baseZ);
  const y = baseY + (roof ? .26 : .55), z = baseZ - .5;
  const x = roof ? roof.half * .62 : fit.width * .31;
  for (const side of [-1, 1]) {
    const foot = [side*x, baseY-.08, baseZ];
    group.add(tube(foot, [side*x, y, z+.115], .051, DARK()),
      tube(foot, [side*x, y, z-.13], .035, DARK()));
  }
  batchParts(group);
  const wing = macawFoil(fit.width * .59, accent);
  wing.position.set(0, y, z);
  group.add(wing);
  detachable(car, group);
}

// Continue the shared twin pipes past the bumper with flared titanium
// sleeves, a recessed dark bore and a glowing rim.
function rocket(car, bumper) {
  const { fit } = car, group = new THREE.Group();
  group.name = 'cohete-exhaust';
  const titanium = S('#8491ba', { roughness: .28, metalness: .53 });
  const halo = S('#baffff', { emissive: 0x10dfff, emissiveIntensity: 1.4 });
  const y = fit.sill + .05, z = fit.tailZ(y + .1) - bumper.d - (bumper.guards ? .25 : .16);
  car.nozzle = { y, z: z - .025 };
  for (const x of [-.5, .5]) {
    const sleeve = mesh(new THREE.CylinderGeometry(.105, .172, .32, 12), titanium, x, y, z+.16);
    sleeve.rotation.x = Math.PI/2;
    const bore = mesh(new THREE.CircleGeometry(.142, 12), DARK(), x, y, z-.003);
    bore.rotation.y = Math.PI;
    group.add(sleeve, bore,
      mesh(new THREE.TorusGeometry(.129, .022, 5, 12), halo, x, y, z-.019),
      mesh(new THREE.TorusGeometry(.15, .024, 5, 12), DARK(), x, y, z+.08));
  }
  car.chassis.add(batchParts(group));
}

export const CARS = CAR_DEFINITIONS.map(def => ({
  ...def,
  build(avatar, wheel, cfg = {}) {
    const wing = cfg?.aleron === 'guacamaya', exhaust = cfg?.motor === 'cohete';
    const kit = { ...cfg };
    if (wing) kit.aleron = 'ninguno';
    if (exhaust) kit.motor = 'afinado';
    const car = CAR_BUILDERS[def.id](avatar, wheel, kit);
    const bumper = CAR_SPECS[def.id].bumpers.rear;
    diffuser(car, bumper);
    if (wing) macaw(car, cfg.acento);
    if (exhaust) rocket(car, bumper);
    return car;
  },
}));
