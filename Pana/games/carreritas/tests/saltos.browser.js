// The low straight and the climbing spiral share a footprint. Check real
// triangles and a moving car on both branches, including the banked lanes.
import assert from 'node:assert/strict';
import { launch, openGame, waitFor } from '../../../tests/browser-kit.js';

const browser = await launch();
try {
  const page = await openGame(browser, 'carreritas', { query: 'debug&manual&auto&noghost&track=saltos' });
  await waitFor(page, () => !!window.garage?.car && !!window.getActiveTrack);
  await page.evaluate(() => startRace(0));
  const road = await page.evaluate(async () => {
    const THREE = await import('three');
    const { placeOnTrack } = await import('/g/carreritas/track-kit.js');
    const T = getActiveTrack(), mesh = T.group.getObjectByName('track-road');
    T.group.updateMatrixWorld(true);
    const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0), 0, 1);
    let error = 0, turn = 0, heading, glass = 0;
    for (let i = 0; i < 200; i++) {
      const s = i / 200 * T.TOTAL;
      for (const lane of [-7, 0, 7]) {
        const { x, y, z, h } = placeOnTrack(T, s, lane);
        if (lane === 0 && s >= T.TOTAL * .09 && s <= T.TOTAL * .35) {
          if (heading != null) turn += Math.atan2(Math.sin(h - heading), Math.cos(h - heading));
          heading = h;
        }
        const deck = T.surfaceAt(x, z, T.heightAtS(s));
        ray.ray.origin.set(x, deck + .5, z);
        const hit = ray.intersectObject(mesh, false)[0];
        if (!hit) throw Error(`No road at ${s} m, lane ${lane}`);
        if (mesh.material[hit.face.materialIndex].name === 'saltos-glass') glass++;
        error = Math.max(error, Math.abs(hit.point.y - deck - .12), Math.abs(y - deck));
      }
    }
    const edge = off => placeOnTrack(T, T.TOTAL * .2, off).y;
    const bank = Math.atan2(edge(7) - edge(-7), 14) * 180 / Math.PI;
    const signs = T.group.getObjectsByProperty('name', 'bend-chevron-board');
    const outside = signs.length && signs.every(sign => {
      const { x, y, z } = sign.position, { s } = sign.userData;
      const bend = placeOnTrack(T, s + 18).h - placeOnTrack(T, s).h;
      return T.offsetOf(x, z, y) * Math.sin(bend) > 0;
    });
    ray.ray.origin.set(-62, 100, 210);
    ray.far = 100;
    // A ray on the shared centre seam can hit both triangles of one deck.
    const decks = ray.intersectObject(mesh, false).map(hit => hit.point.y)
      .filter((y, i, hits) => !i || Math.abs(y - hits[i - 1]) > .001);
    const vaults = T.group.getObjectByName('saltos-vaults');
    const clearance = (u, lane) => {
      const { x, y, z } = placeOnTrack(T, T.TOTAL * u, lane);
      ray.ray.origin.set(x, y, z);
      ray.ray.direction.set(0, 1, 0);
      return ray.intersectObject(vaults, false)[0]?.distance ?? null;
    };
    const roof = [.47, .491].flatMap(u => [-7, 0, 7].map(lane => clearance(u, lane)));
    return { error, bank, decks, outside, glass, roof, skylight: clearance(.481, 0), turn: turn * 180 / Math.PI };
  });
  assert.ok(road.error < .05, `lane heights agree with the asphalt within 5 cm: ${road.error}`);
  assert.ok(road.turn > 360, `spiral winds through a full turn: ${road.turn}°`);
  assert.ok(road.outside, 'chevrons sit outside the turn and point into the bend');
  assert.ok(Math.abs(road.bank - 19) < .5, `outside of spiral banked up: ${road.bank}°`);
  assert.ok(road.decks.length === 2 && road.decks[0] - road.decks[1] > 45, `crossing clearance: ${road.decks}`);
  assert.ok(road.glass >= 90 && road.glass <= 105, `glass spans cover about a sixth of the lap: ${road.glass}`);
  assert.ok(road.roof.every(h => h > 10 && h < 21) && road.skylight === null, `vault clearance: ${road.roof}`);

  // Isolate the driver's own steering and physics from random rival attacks.
  const run = await page.evaluate(() => {
    const T = getActiveTrack(), c = race.player;
    let s = T.paramOf(c.x, c.z, c.y), step = 0, low = Infinity, high = -Infinity;
    for (let i = 0; i < 3000 && s < T.TOTAL * .38; i++) {
      stepCar(c, aiInput(c), 1 / 60);
      const next = T.paramOf(c.x, c.z, c.y);
      step = Math.max(step, Math.abs(next - s));
      s = next;
      if (Math.hypot(c.x + 62, c.z - 210) < 9 && c.onGround) {
        low = Math.min(low, c.y);
        high = Math.max(high, c.y);
      }
    }
    return { step, low, high, progress: s / T.TOTAL };
  });
  assert.ok(run.progress >= .38 && run.step < 2, `continuous climb: ${JSON.stringify(run)}`);
  assert.ok(run.low < 16 && run.high > 55, `drove both decks: ${JSON.stringify(run)}`);

  const jump = await page.evaluate(() => {
    const T = getActiveTrack(), c = race.player, dt = 1 / 60;
    const hoop = T.group.getObjectByName('saltos-boost-ring');
    const ramp = T.ramps[0], lip = ramp.s0 + ramp.len;
    const lane = off => {
      const start = ramp.s0 - 65;
      placeRacer(c, off, (T.LINE - 9 - start) / 8);
      Object.assign(c, { vx: Math.sin(c.h) * 36, vz: Math.cos(c.h) * 36, vf: 36, boost: 0, steer: 0 });
      race.items.clear();
      let air = 0, distance = 0, pad = false, cyan = false, gold = false;
      for (let i = 0; i < 360 && T.paramOf(c.x, c.z, c.y) < lip + 125; i++) {
        stepCar(c, { throttle: 1, steer: 0 }, dt);
        race.items.update(dt, [c], true);
        if (c.onGround) {
          if (c.boost > 1.1 && !air) pad = true;
          continue;
        }
        air += dt;
        distance = T.paramOf(c.x, c.z, c.y) - lip;
        if (distance < 30 && c.boost > 1.7 && c.boost < 1.9 &&
          Math.hypot(c.x - hoop.position.x, c.z - hoop.position.z, c.y + 1.25 - hoop.position.y) < 4) cyan = true;
        if (distance > 40 && c.boost > 2.2) gold = true;
      }
      return { air, pad, cyan, gold, distance, landed: c.onGround };
    };
    const center = lane(0), shoulders = [-6.75, 6.75].map(lane);
    // A diagonal approach into the raised side must slide past the lip.
    const sides = [-1, 1].map(side => {
      placeRacer(c, side * (ramp.hw + .06), (T.LINE - 9 - (lip - .85)) / 8);
      c.h += side * .45;
      Object.assign(c, { vx: Math.sin(c.h) * 36, vz: Math.cos(c.h) * 36, vf: 36, steer: 0, boost: 0 });
      for (let i = 0; i < 5; i++) stepCar(c, { throttle: 1, steer: 0 }, dt);
      return c.onGround && Math.abs(c.vy) < 3 && T.paramOf(c.x, c.z, c.y) > lip;
    });
    const low = race.items.coins.find(coin => Math.abs(coin.x + 62) < 3 && coin.y < 16);
    Object.assign(c, { x: low.x, z: low.z, y: T.groundAt(low.x, low.z, 62) });
    race.items.update(dt, [c], true);
    return { center, shoulders, sides, lowCoin: low.down, highRoad: c.y };
  });
  assert.ok(jump.center.pad && jump.center.cyan && jump.center.gold && jump.center.landed, JSON.stringify(jump));
  assert.ok(jump.center.air > 1 && jump.center.distance > 60 && jump.center.distance < 115, JSON.stringify(jump));
  assert.ok(jump.shoulders.every(c => !c.air && !c.cyan && !c.gold) && jump.sides.every(Boolean), JSON.stringify(jump));
  assert.ok(jump.highRoad > 55 && !jump.lowCoin, 'a car on the high road cannot take a coin from below');

  const flight = await page.evaluate(async () => {
    const { addItem } = await import('./item-rules.js');
    const T = getActiveTrack(), owner = race.player, leader = race.cars.find(c => c !== owner);
    race.items.clear();
    for (const [car, height] of [[owner, 10], [leader, 65]]) {
      const s = T.paramOf(-62, 210, height);
      placeRacer(car, 0, (T.LINE - 9 - s) / 8);
      car.inventory = [null, null];
    }
    leader.lap = 2;
    addItem(owner, 'chancleta', 0);
    race.items.use(owner);
    const shot = race.items.projectiles[0], start = shot.s;
    for (let i = 0; i < 600 && !shot.diving && !shot.dead; i++) race.items.update(1 / 60, [owner, leader], true);
    return { aimed: shot.target === leader, dive: shot.diving, path: shot.s - start };
  });
  assert.ok(flight.aimed && flight.dive && flight.path > 500, `chancleta follows the spiral before diving: ${JSON.stringify(flight)}`);

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const trails = () => page.evaluate(() => {
    const c = race.player;
    c.boost = 1; c.vf = 42;
    presentRace(1 / 60);
    c.x += .7;
    presentRace(1 / 60);
    const world = getActiveTrack().group;
    return ['saltos-turbo', 'saltos-macaws'].map(name => world.getObjectByName(name).visible);
  });
  assert.deepEqual(await trails(), [true, true], 'turbo draws a trail and the macaws fly past');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  assert.deepEqual(await trails(), [false, false], 'reduced motion hides the trail and birds');

  const rebuilt = await page.evaluate(() => {
    const cliffs = () => getActiveTrack().group.getObjectByName('world-terrain').geometry.attributes.position.array;
    const before = cliffs();
    toGarage();
    buildTrack('estadio');
    buildTrack('saltos');
    const after = cliffs();
    return before !== after && before.length > 0 && before.length === after.length
      && before.every((value, i) => Math.abs(value - after[i]) < .001);
  });
  assert.ok(rebuilt, 'the islands rebuild in the same places after a track switch');
  assert.deepEqual(page.errors, []);
  console.log('Salto Turquesa', { road, run, jump });
} finally {
  await browser.close();
}
