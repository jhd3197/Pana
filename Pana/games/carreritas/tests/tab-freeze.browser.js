// A hidden tab stops its frames but keeps its socket. Two real clients: the
// page driving the bots freezes mid-race, the other takes them over and they keep
// moving, and it comes back on the room's clock with a finish that counts.
import assert from 'node:assert/strict';
import { launch, openGame, waitFor } from '../../../tests/browser-kit.js';

const browser = await launch();
const room = 'freeze' + Math.random().toString(36).slice(2, 8);
const query = 'debug&auto&noghost';
try {
  const host = await openGame(browser, 'carreritas', { name: 'Ana', room, query });
  const guest = await openGame(browser, 'carreritas', { name: 'Beto', room, query });
  for (const page of [host, guest]) {
    await page.setViewportSize({ width: 480, height: 300 });
    await waitFor(page, () => getNet()?.state.players.length === 2);
  }
  // Holding frames back is what a hidden tab does; a headless page never hides.
  for (const page of [host, guest]) await page.evaluate(() => {
    const raf = window.requestAnimationFrame.bind(window), held = [];
    let frozen = false;
    window.requestAnimationFrame = fn => raf(t => { if (frozen) held.push(fn); else fn(t); });
    window.freeze = on => { frozen = on; if (!on) for (const fn of held.splice(0)) raf(fn); };
  });
  await host.evaluate(() => getNet().start());
  for (const page of [host, guest]) await waitFor(page, () => race.state === 'go' && race.clock > 1, null, 120_000);
  // Usually the host, but a slow start can already have handed the bots over.
  const hostDrives = await host.evaluate(() => race.cars.filter(c => c.bot).every(c => !c.remote));
  const [driver, awake] = hostDrives ? [host, guest] : [guest, host];

  await driver.evaluate(() => { freeze(true); window.frozenAt = race.clock; });
  await waitFor(awake, () => race.cars.filter(c => c.bot).every(c => !c.remote), null, 20_000);
  const before = await awake.evaluate(() => race.cars.filter(c => c.bot).map(c => [c.x, c.z]));
  await waitFor(awake, from => race.cars.filter(c => c.bot).every((c, i) => Math.hypot(c.x - from[i][0], c.z - from[i][1]) > 15), before, 30_000);
  console.log('· the other player drives the bots while their driver is frozen');

  // Past the five seconds of slack the room allows a finish time.
  await waitFor(driver, () => getNet().now() - getNet().state.startAt > (frozenAt + 8) * 1000);
  await driver.evaluate(() => freeze(false));
  await waitFor(driver, () => race.clock > (getNet().now() - getNet().state.startAt) / 1000 - 1);
  assert.ok(await driver.evaluate(() => race.cars.filter(c => c.bot).every(c => c.remote)), 'the bots stay with the player who took them');
  console.log('· the old driver is back on the room clock');

  const id = await driver.evaluate(() => getNet().id);
  await driver.evaluate(() => { race.player.lap = race.laps; });
  await waitFor(awake, id => getNet().state.racers.find(r => r.id === id)?.lap === race.laps, id);
  await driver.evaluate(() => { race.player.lap = race.laps + 1; });
  await waitFor(awake, id => getNet().state.racers.find(r => r.id === id)?.done, id, 15_000);
  console.log('· the room accepts the finish');

  assert.deepEqual([...host.errors, ...guest.errors], []);
  console.log('carreritas tab freeze: all good');
} finally {
  await browser.close();
}
