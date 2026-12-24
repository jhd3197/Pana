// Check the optional high road independently of the bots' three-lap test.
import assert from 'node:assert/strict';
import { launch, openGame, waitFor } from '../../../tests/browser-kit.js';

const browser = await launch();
try {
  const page = await openGame(browser, 'carreritas', { query: 'debug&manual&noghost&track=estadio' });
  await waitFor(page, () => !!window.garage?.car && !!window.getActiveTrack);
  await page.evaluate(() => startRace(0));
  const course = await page.evaluate(async () => {
    const THREE = await import('three');
    const { placeOnTrack } = await import('./track-kit.js');
    const T = getActiveTrack(), world = T.group, sc = T.shortcuts[1];
    world.updateMatrixWorld(true);
    const fans = world.getObjectsByProperty('name', 'stadium-fans').map(f => f.count);
    const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, 1, 0), 0, 24);
    const clearance = (name, pos) => {
      ray.ray.origin.copy(pos);
      return ray.intersectObject(world.getObjectByName(name), true)[0]?.distance;
    };
    const finish = clearance('stadium-finish', placeOnTrack(T, T.LINE));
    const paddock = clearance('stadium-paddock', placeOnTrack(T, T.TOTAL * .441));
    const x = (sc.a.x + sc.b.x)/2, z = (sc.a.z + sc.b.z)/2;
    const tire = clearance('stadium-high-road', { x, y: T.plankAt(x, z), z });
    const [oldRoad, highRoad] = world.getObjectsByProperty('name', 'shortcut');
    const dx = sc.b.x - sc.a.x, dz = sc.b.z - sc.a.z, length = Math.hypot(dx, dz);
    const n = Math.round(length / 1.1);
    ray.ray.direction.set(0, -1, 0);
    let error = 0;
    // Probe board centres and both shoulders. The seams between planks are open.
    for (let i = 1; i < n; i += 3) for (const lane of [-3, 0, 3]) {
      const x = sc.a.x + dx*i/n + lane*dz/length;
      const z = sc.a.z + dz*i/n - lane*dx/length;
      const y = T.plankAt(x, z);
      ray.ray.origin.set(x, y + .5, z);
      const hit = ray.intersectObject(highRoad, true)[0];
      if (!hit || y == null) throw Error(`missing plank at ${i}, offset ${lane}`);
      error = Math.max(error, Math.abs(hit.point.y - y - .05));
    }
    // Sample both sides of the kerb and gravel where the high road merges.
    const shoulder = world.getObjectByName('road-shoulders');
    const road = world.getObjectByName('track-road');
    for (let s = 3; s < T.TOTAL; s += 31) {
      for (const off of [-11.5, -8.6, -7, 0, 7, 8.6, 11.5]) {
        const p = placeOnTrack(T, s, off), paved = Math.abs(off) < T.HW;
        ray.ray.origin.set(p.x, p.y + 1.5, p.z);
        const hit = ray.intersectObject(paved ? road : shoulder, false)[0];
        if (!hit) throw Error(`missing surface at ${s}, offset ${off}`);
        if (paved && Math.abs(hit.point.y - p.y - .12) > .001) throw Error(`uneven road at ${s}`);
      }
    }
    const balloons = world.getObjectByName('festive-roadside').userData.counts.balloons || 0;
    return { fans, finish, paddock, tire, error, balloons, original: !!oldRoad };
  });
  assert.ok(course.fans.length === 8 && course.fans.every(n => n > 0), JSON.stringify(course));
  assert.equal(course.balloons, 0, 'the runoff stays clear of balloon bunches');
  assert.ok(course.finish > 6 && course.paddock > 11 && course.tire > 11, JSON.stringify(course));
  assert.ok(course.original && course.error < .025, JSON.stringify(course));

  const crossing = await page.evaluate(async () => {
    const { placeOnTrack } = await import('./track-kit.js');
    const T = getActiveTrack(), c = race.player, sc = T.shortcuts[1], dt = 1 / 60;
    const dx = sc.b.x - sc.a.x, dz = sc.b.z - sc.a.z, len = Math.hypot(dx, dz);
    const start = sc.from[0] * T.TOTAL, exit = sc.to[0] * T.TOTAL;
    placeRacer(c, 3.5, (T.LINE - 9 - (start - 53)) / 8);
    Object.assign(c, { vx: 35 * Math.sin(c.h), vz: 35 * Math.cos(c.h), vf: 35 });
    let boost = false, peak = 0, air = 0, distance = 0;
    // Steer towards a point 16 m ahead. Only the initial pose is placed.
    for (let i = 0; i < 750; i++) {
      distance = ((c.x - sc.a.x) * dx + (c.z - sc.a.z) * dz) / len;
      if (distance > len + 20) break;
      const ahead = distance + 16;
      const aim = ahead < 0 ? placeOnTrack(T, T.paramOf(c.x, c.z) + 16, 4.65)
        : ahead < len ? { x: sc.a.x + ahead*dx/len, z: sc.a.z + ahead*dz/len }
        : placeOnTrack(T, exit + ahead - len, Math.max(0, 5.5 - (ahead - len)*.18));
      const angle = Math.atan2(aim.x - c.x, aim.z - c.z) - c.h;
      const steer = Math.max(-1, Math.min(1, Math.atan2(Math.sin(angle), Math.cos(angle)) * 3.5));
      stepCar(c, { throttle: 1, steer }, dt);
      race.items.update(dt, [c], true);
      if (c.outT || c.rescueT || c.impacts.length) throw Error('left the bridge or hit the wall');
      if (!c.onGround) air += dt;
      if (distance < 30 && c.boost > 0) boost = true;
      peak = Math.max(peak, c.y - sc.a.y);
    }
    const rewards = race.items.coins.filter(coin => coin.y > sc.a.y + 1 && coin.down > 0);
    return { air, boost, peak, collected: rewards.length, merged: distance > len + 20 && T.paramOf(c.x, c.z) > exit };
  });
  assert.ok(crossing.boost && crossing.merged && crossing.peak > 11.9 && crossing.air === 0, JSON.stringify(crossing));
  assert.equal(crossing.collected, 9, 'all nine coins follow the actual bridge slope');

  // The last boards overlap the road. A driver running wide on the
  // asphalt must still meet the outer wall where the two lines converge.
  const edge = await page.evaluate(() => {
    const T = getActiveTrack(), c = race.player, sc = T.shortcuts[1];
    const s = sc.to[0] * T.TOTAL - 3, limit = T.HW - 1.6;
    placeRacer(c, limit - .06, (T.LINE - 9 - s) / 8);
    c.h -= Math.PI / 2;
    c.vf = 22; c.vx = 22 * Math.sin(c.h); c.vz = 22 * Math.cos(c.h);
    stepCar(c, { throttle: 1, steer: 0 }, 1 / 60);
    return { onDeck: T.plankAt(c.x, c.z) != null, off: T.offsetOf(c.x, c.z), limit };
  });
  assert.ok(edge.onDeck && edge.off <= edge.limit + .03, JSON.stringify(edge));
  assert.deepEqual(page.errors, []);
  console.log('El Estadio', course, crossing);
} finally {
  await browser.close();
}
