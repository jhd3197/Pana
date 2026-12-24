// A new player can try both free parts, keep them and race with the same tune.
import assert from 'node:assert/strict';
import { launch, openGame, waitFor, waitPrepared } from '../../../tests/browser-kit.js';
import { menuStep, menuClick } from './menu-helpers.js';

const kit = { motor: 'cohete', aleron: 'guacamaya' };
const nodes = { motor: 'cohete-exhaust', aleron: 'guacamaya-wing' };
const browser = await launch();
try {
  const page = await openGame(browser, 'carreritas', { query: 'debug&manual&auto&track=estadio' });
  await menuStep(page, 'car');
  const balance = await page.evaluate(() => getWallet().coins);
  for (const [slot, id] of Object.entries(kit)) {
    await page.locator(`[data-tab="${slot}"]`).click();
    const option = page.locator(`#shop-${slot} [data-id="${id}"]`);
    await option.waitFor({ state: 'attached' });
    while (!await option.isVisible()) {
      const next = page.locator('.option-pages [data-page="next"]');
      assert.ok(await next.isEnabled(), `${slot} drawer reaches ${id}`);
      await next.click();
    }
    await option.hover();
    const preview = await page.evaluate(({ slot, node }) => {
      const wallet = getWallet();
      return !!garage.car.chassis.getObjectByName(node) && !wallet.parts[wallet.car]?.[slot];
    }, { slot, node: nodes[slot] });
    assert.ok(preview, `${id} previews on the body before equip`);
    await option.click();
    assert.equal(await option.getAttribute('aria-pressed'), 'true');
    await page.locator('#loadout-back').click();
  }
  await page.reload();
  await waitPrepared(page);
  await waitFor(page, () => window.garage?.car);
  assert.deepEqual(await page.evaluate(() => {
    const w = getWallet();
    return { balance: w.coins, kit: w.parts[w.car] };
  }), { balance, kit });

  await menuClick(page, '#play');
  await waitFor(page, () => race.state === 'count', null, 120_000);
  const proof = await page.evaluate(async nodes => {
    const { CARS } = await import('./cars.js');
    const { Box3 } = await import('three');
    const { composeTune, wheelById } = await import('./wheel-definitions.js');
    const { player } = race, drawn = new Set();
    for (const name of Object.values(nodes)) {
      player.car.chassis.getObjectByName(name).traverse(o => {
        if (o.isMesh) o.onAfterRender = () => drawn.add(name);
      });
    }
    presentRace(1 / 60);
    renderer.render(race.scene, race.camera);

    // Race construction includes cosmetic validation, batching and wheel lift.
    // Bounds use the unplaced car's axes, with the tail facing negative Z.
    const fits = CARS.map((def, index) => {
      const c = makeRacer(index, true, 'Pana', index % 2 ? 'barro' : 'calle', null, player.cosmetics);
      try {
        const { chassis, detachables, fit, root } = c.car;
        root.updateMatrixWorld(true);
        const wing = chassis.getObjectByName(nodes.aleron), pipes = chassis.getObjectByName(nodes.motor);
        const rear = (part, halfSpan) => {
          const { min, max } = new Box3().setFromObject(part, true);
          return min.x < -halfSpan && max.x > halfSpan && min.y > 0 && min.z < -.5 && max.z < 0;
        };
        return { id: def.id, wing: detachables.includes(wing) && rear(wing, fit.width * .4),
          exhaust: rear(pipes, fit.width * .16), tune: c.tune, stock: composeTune(def.tune, wheelById(c.wheel).profile) };
      } finally { disposeRacer(c); }
    });
    return { drawn: [...drawn], kit: player.cosmetics.parts, fits };
  }, nodes);
  assert.deepEqual(proof.kit, kit);
  assert.deepEqual(proof.drawn.sort(), Object.values(nodes).sort());
  for (const { id, wing, exhaust, tune, stock } of proof.fits) {
    assert.ok(wing && exhaust, `${id}: wing ${wing}, exhaust ${exhaust}`);
    assert.deepEqual(tune, stock, `${id}: both parts keep stock handling`);
  }
  assert.deepEqual(page.errors, []);
  console.log(`Free wing and exhaust saved, rendered and fitted to ${proof.fits.length} bodies`);
} finally { await browser.close(); }
