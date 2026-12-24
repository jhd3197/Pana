// The same pair of drivers loads both stunt circuits in one room. Only
// simulation is stepped manually. The countdown and poses use the real relay.
import assert from 'node:assert/strict';
import { launch, openGame, waitFor } from '../../../tests/browser-kit.js';

const browser = await launch();
const room = 'stunts-' + Date.now().toString(36);
async function join(name, lead = false) {
  const page = await openGame(browser, 'carreritas', {
    name, room, query: 'debug&auto&manual&pana-shadows=off&pana-resolution=0.75' + (lead ? '&lead=1' : ''),
  });
  await waitFor(page, () => window.getNet?.()?.id && window.garage?.car);
  return page;
}

try {
  const host = await join('Carmen', true), guest = await join('Andrés');
  const both = fn => Promise.all([host, guest].map(fn));
  await both(page => waitFor(page, () => getNet().state.players.length === 2));
  assert.ok(await host.evaluate(() => getNet().isHost));

  for (const track of ['llanos', 'delta']) {
    await host.evaluate(id => {
      const net = getNet();
      net.mode('race');
      net.bots(false);
      net.track(id);
    }, track);
    await both(page => waitFor(page, id => getNet().state.track === id && !getNet().state.bots, track));
    // Build both landscapes before the room's load deadline starts. The
    // countdown, car preparation, grid and pose relay still use the room.
    await both(page => page.evaluate(id => buildTrack(id), track));
    await host.evaluate(() => getNet().start());
    await both(page => waitFor(page, () => race.state === 'count' &&
      getNet().state.phase === 'race' && getNet().now() >= getNet().state.startAt, null, 120_000));

    const drives = await both(page => page.evaluate(() => {
      const T = getActiveTrack(), car = race.player;
      const { x, z } = car;
      const distance = () => Math.hypot(car.x - x, car.z - z);
      updateRace(0, false);
      for (let i = 0; i < 300 && distance() < 60; i++) updateRace(1 / 60, false);
      sendPoses();
      return {
        track: T.id, rings: T.boostRings?.map(r => r.seconds), drivers: race.cars.length,
        state: race.state, speed: car.vf, dns: car.dns,
        distance: distance(), onRoad: Math.abs(T.offsetOf(car.x, car.z, car.y)) < T.HW + 1,
        pose: { id: car.netId, x: car.x, y: car.y, z: car.z },
      };
    }));
    for (const run of drives) {
      assert.equal(run.track, track);
      assert.equal(run.drivers, 2, JSON.stringify(run));
      assert.ok(run.rings?.length && run.rings.every(s => s > 0), `${track}: active turbo target`);
      assert.ok(run.onRoad && run.distance >= 60, `${track}: driver left the grid on the road: ${JSON.stringify(run)}`);
    }
    assert.deepEqual(drives[0].rings, drives[1].rings);
    await both((page, i) => waitFor(page, ({ id, x, y, z }) => {
      const peer = race.cars.find(c => c.remote && c.netId === id);
      const pose = peer?.buf.at(-1)?.p;
      return pose && Math.hypot(pose[0] - x, pose[1] - y, pose[2] - z) < .05;
    }, drives[1 - i].pose));

    if (track === 'llanos') {
      // Hold the sending client at mid-roll. The remote car should roll
      // visually without changing the physical attitude in its snapshots.
      const sent = await host.evaluate(() => {
        const T = getActiveTrack(), c = race.player, ramp = T.ramps[0];
        placeRacer(c, 0, (T.LINE - 9 - (ramp.s0 + ramp.len - 3)) / 8);
        Object.assign(c, { vx: 52 * Math.sin(c.h), vz: 52 * Math.cos(c.h), vf: 52, steer: 0, boost: .6 });
        for (let i = 0; i < 40 && c.trickT < .27; i++) {
          stepCar(c, { throttle: 1, steer: i === 1 ? -1 : 0, drift: i === 1 }, 1 / 60);
        }
        presentRace(1 / 60);
        race.poseAt = -Infinity;
        sendPoses();
        return { id: c.netId, angle: c.car.tumble.rotation.z, roll: c.roll };
      });
      assert.ok(Math.abs(sent.angle) > 2 && Math.abs(sent.roll) < .1, JSON.stringify(sent));
      await waitFor(guest, ({ id, angle }) => {
        updateRace(1 / 60, false);
        const peer = race.cars.find(c => c.remote && c.netId === id);
        return peer && Math.abs(peer.roll) < .1 && Math.abs(peer.remoteRoll - angle) < .06;
      }, sent);
      const rendered = await guest.evaluate(id => {
        presentRace(1 / 60);
        return race.cars.find(c => c.netId === id).car.tumble.rotation.z;
      }, sent.id);
      assert.ok(Math.abs(rendered - sent.angle) < .06, 'guest sees the same barrel roll');
      console.log('Guest sees the roll with an upright physical car', sent, rendered);
    }

    // The room accepts the host's lobby request only after both retire.
    await both(page => page.evaluate(() => toGarage()));
    await waitFor(host, () => getNet().state.phase === 'results');
    await host.evaluate(() => getNet().lobby());
    await both(page => waitFor(page, () => getNet().state.phase === 'lobby'));
    console.log(`${track}: both drivers loaded the rings and exchanged poses 60 m from the grid`);
  }
  assert.deepEqual([...host.errors, ...guest.errors], []);
} finally {
  await browser.close();
}
