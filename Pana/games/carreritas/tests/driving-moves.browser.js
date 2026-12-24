// Drive a full S, then take the Llanos ramp using the normal drift button.
import assert from 'node:assert/strict';
import { launch, openGame, waitFor } from '../../../tests/browser-kit.js';

const browser = await launch();
try {
  const page = await openGame(browser, 'carreritas', { query: 'debug&manual&noghost&track=estadio' });
  await waitFor(page, () => window.garage?.car && window.startRace);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const turn = await page.evaluate(async () => {
    getWallet().parts.chamo = { aleron: 'guacamaya', motor: 'cohete' };
    await startRace(0, 'calle');
    const T = getActiveTrack(), c = race.player;
    for (const r of race.cars) if (r !== c) { r.x += 1500; r.done = true; }
    race.state = 'go'; race.count = 0; race.items.clear();
    placeRacer(c, 0, (T.LINE - 9 - 1240) / 8);
    Object.assign(c, { vf:32, vx:32*Math.sin(c.h), vz:32*Math.cos(c.h), lap:1 });
    let first = false, change = false, slip = 0, off = 0, drops = 0, charge = 0;
    for (let i = 0; i < 172; i++) {
      race.keys = { w:true, shift:true, d:i < 100, a:i >= 100 };
      updateRace(1/60);
      first ||= c.drift === -1;
      if (first && c.drift === 1) change = true;
      if (c.driftT < charge) drops++;
      charge = c.driftT;
      slip = Math.max(slip, Math.abs(c.vr));
      off = Math.max(off, Math.abs(T.offsetOf(c.x,c.z,c.y)));
    }
    const pair = race.scene.getObjectByName('drift-ribbons');
    const lit = pair?.visible && pair.material.uniforms.tier.value === 3;
    race.keys = { w:true };
    updateRace(1/60);
    const boost = c.boost, flare = pair?.material.uniforms.flare.value;
    const jets = c.car.jets.visible;
    for (let i = 0; i < 30; i++) updateRace(1/60);
    return { first, change, drops, slip, clear:off < T.HW-1.6, charge, boost, lit, flare, jets,
      settled:Math.abs(c.vr), released:!pair?.visible && !c.drift };
  });
  assert.ok(turn.first && turn.change && turn.clear && !turn.drops, JSON.stringify(turn));
  assert.ok(turn.slip > 2 && turn.settled < .5 && turn.charge >= 3.2 && turn.boost > 1, JSON.stringify(turn));
  assert.ok(turn.lit && turn.flare > 0 && turn.jets && turn.released, JSON.stringify(turn));
  await page.evaluate(async () => { toGarage(); buildTrack('llanos'); await startRace(0, 'calle'); });
  for (const reduced of [false,true]) {
    await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
    const flights = await page.evaluate(() => {
      const c = race.player, T = getActiveTrack(), ramp = T.ramps[0], lip = ramp.s0 + ramp.len;
      for (const r of race.cars) if (r !== c) { r.x += 1500; r.done = true; }
      race.state = 'go'; race.count = 0;
      return [-1, 0, 1].map(dir => {
        race.items.clear();
        placeRacer(c,0,(T.LINE-9-(lip-3))/8);
        Object.assign(c,{vx:52*Math.sin(c.h),vz:52*Math.cos(c.h),vf:52,steer:0,boost:.6,lap:1,coins:0});
        let air=false, roll=0, bonus=0, ring=false, before=0;
        for(let i=0;i<130;i++){
          const tap = dir === -1 ? i===1 : air && c.airTime >= .12 && !c.trick;
          race.keys={w:true,shift:tap,a:tap && dir>0,d:tap && dir<0};
          before=c.boost;
          updateRace(1/60);
          if(!c.onGround) {
            air=true;
            ring ||= c.boost > 1.9;
            const delta = c.car.tumble.rotation.z - c.roll;
            if (Math.abs(delta) > Math.abs(roll)) roll=delta;
          } else if(air) {
            bonus=c.boost-before;
            break;
          }
        }
        return {dir, roll, bonus, ring, upright:c.onGround && !c.trick && Math.abs(c.roll)<.1,
          move:c.trickMove?.direction, ground:Math.abs(c.y-T.groundAt(c.x,c.z,c.y))};
      });
    });
    for (const f of flights) {
      assert.ok(f.ring && f.upright && f.ground<.05 && f.move===f.dir, JSON.stringify(f));
      assert.ok(reduced || !f.dir ? Math.abs(f.roll)<.01 : f.roll*f.dir < -6, JSON.stringify(f));
      assert.ok(f.dir ? f.bonus > .22 && f.bonus <= .25 : f.bonus <= 0, JSON.stringify(f));
    }
    console.log({reduced,flights});
  }
  assert.deepEqual(page.errors, []);
} finally { await browser.close(); }
