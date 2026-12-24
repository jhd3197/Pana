// The plane follows the road solver. Check the visible response to real
// crossings, including a wrong-way pass and the reduced-motion preference.
import assert from 'node:assert/strict';
import { launch, openGame, waitFor } from '../../../tests/browser-kit.js';

const browser = await launch();
try {
  const page = await openGame(browser, 'carreritas', { query: 'debug&manual&auto&noghost&track=galipan' });
  await waitFor(page, () => !!window.garage?.car && !!window.getGates?.());
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.evaluate(() => startRace(0));
  const proof = await page.evaluate(async () => {
    const THREE = await import('three');
    const { placeOnTrack } = await import('./track-kit.js');
    const T = getActiveTrack(), p = race.player, run = getGates().runs[0], dt = 1 / 60;
    const market = T.group.getObjectByName('galipan-market');
    const show = T.group.getObjectByName('galipan-firework');
    const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, 1, 0));
    T.group.updateMatrixWorld(true);
    let clearance = Infinity;
    for (let i = 0; i < 7; i++) {
      ray.ray.origin.copy(placeOnTrack(T, T.TOTAL * .387 + i * 19));
      const hit = ray.intersectObject(market)[0];
      if (!hit) throw Error('missing lanterns');
      clearance = Math.min(clearance, hit.distance);
    }
    race.state = 'go'; race.count = 0;
    for (const c of race.cars) if (c !== p) { c.done = true; c.x += 800; }
    placeRacer(p, 0, (T.LINE - 9 - run.s0 + 42) / 8);
    Object.assign(p, { vf: 34, vx: 34 * Math.sin(p.h), vz: 34 * Math.cos(p.h) });
    let bursts = 0, landed = false;
    for (let i = 0; i < 1650; i++) {
      const was = show.visible;
      updateRace(dt);
      if (!was && show.visible) {
        bursts++;
        renderer.render(race.scene, race.camera);
      }
      if (T.paramOf(p.x, p.z) > run.s0 + run.len + 14) { landed = !p.plane; break; }
    }
    return { bursts, landed, clearance, expired: !show.visible };
  });
  assert.ok(proof.clearance > 6.5 && proof.bursts === 5 && proof.expired && proof.landed, JSON.stringify(proof));

  for (const mode of ['no-preference', 'reduce']) {
    await page.emulateMedia({ reducedMotion: mode });
    await page.waitForFunction(value => matchMedia('(prefers-reduced-motion: reduce)').matches === value, mode === 'reduce');
    const result = await page.evaluate(() => {
      // The first reduced-motion frame also cancels a burst in progress.
      presentRace(1 / 60);
      const T = getActiveTrack(), show = T.group.getObjectByName('galipan-firework');
      const ring = T.group.getObjectByName('flight-ring'), p = ring.position;
      const pose = side => ({ x: p.x + side * Math.sin(ring.rotation.y), z: p.z + side * Math.cos(ring.rotation.y),
        y: p.y - 5.5, inCorridor: true, isPlayer: true });
      T.constrainMotion(pose(-1), pose(1));
      const reverse = show.visible;
      T.constrainMotion(pose(1), pose(-1));
      return { reverse, forward: show.visible };
    });
    assert.deepEqual(result, { reverse: false, forward: mode === 'no-preference' });
  }
  assert.deepEqual(page.errors, []);
  console.log('Galipán night flight', proof);
} finally {
  await browser.close();
}
