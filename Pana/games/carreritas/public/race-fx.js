// Turbo embers, contact sparks and flecks from dropped coins in one draw.
// Collecting a coin only pulses the player's counter.
import { getSettings } from '/engine/settings.js';
import { createParticleField } from './particles.js';
import { statCount } from '/engine/stats.js';

// A hit counts toward El Chocón on the results (c.hits); the local player's
// hits also reach the stats pipe as carreritas.crashes.

const GOLD = [0xffe066, 0xffc629, 0xffffff, 0xffb000];
const HOT = [0xffffff, 0xfff1b8, 0xffb347, 0xff7a1a];

export function createRaceFx(scene) {
  const glow = createParticleField(scene, { capacity: 1600, streak: true, core: .72, name: 'race-glow' });
  const low = () => getSettings().detail === 'baja';
  const pick = list => list[Math.floor(Math.random() * list.length)];
  return {
    step: glow.step, clear: glow.clear,
    // The mesh jets provide the flame. Only shed a few short embers here.
    boost(c, colors, dt) {
      const heading = c.h + (c.driftYaw || 0);
      const fx = Math.sin(heading), fz = Math.cos(heading), rx = -fz, rz = fx;
      const pipe = !c.boat && !c.flyLift && c.car?.nozzle;
      const z0 = pipe ? pipe.z : -2.2, y0 = pipe ? pipe.y : .55;
      const carry = 0.85 * (c.vf || 0);
      c.boostCarry = (c.boostCarry || 0) + dt * (low() ? 20 : 32);
      const n = Math.floor(c.boostCarry);
      c.boostCarry -= n;
      for (const side of [-.5, .5]) {
        const x = c.x + fx * z0 + rx * side, z = c.z + fz * z0 + rz * side, y = c.y + y0 - z0 * Math.sin(c.pitch);
        for (let i = 0; i < n; i++) {
          const back = 7 + Math.random() * 7, out = side * (1 + Math.random() * 5);
          glow.emit(x, y, z, fx * (carry - back) + rx * out, Math.random() * 1.6, fz * (carry - back) + rz * out,
            { source: c, color: pick(colors), size: .52, life: .13, gravity: 3, drag: 1 });
        }
      }
    },
    // A hit: hot sparks sprayed from the contact side, more for harder hits.
    // side: -1 left, 1 right, 0 head-on.
    impact(c, power, side = 0) {
      c.hits = (c.hits || 0) + 1;
      if (c.isPlayer) statCount('carreritas.crashes', 1);
      const fx = Math.sin(c.h), fz = Math.cos(c.h), rx = -Math.cos(c.h), rz = Math.sin(c.h);
      const n = Math.min(80, Math.round(power * (low() ? 1.5 : 3)));
      const x = c.x + rx * side * 1.1 + (side ? 0 : fx * 1.8), z = c.z + rz * side * 1.1 + (side ? 0 : fz * 1.8);
      const carry = 0.6 * (c.vf || 0);
      for (let i = 0; i < n; i++) {
        const out = side || (Math.random() - 0.5) * 2, speed = 4 + Math.random() * 8;
        glow.emit(x, c.y + 0.6, z,
          fx * (carry + (Math.random() - 0.5) * 6) + rx * out * speed, 2 + Math.random() * 6, fz * (carry + (Math.random() - 0.5) * 6) + rz * out * speed,
          { source: c, color: pick(HOT), size: .52, life: .32, gravity: 22, drag: 1.8 });
      }
    },
    spill(pos, n) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, out = 2 + Math.random() * 4;
        glow.emit(pos.x, pos.y, pos.z, Math.cos(a) * out, 2 + Math.random() * 5, Math.sin(a) * out,
          { color: pick(GOLD), size: .34, life: .32, gravity: 14, drag: 1.5 });
      }
    },
  };
}
