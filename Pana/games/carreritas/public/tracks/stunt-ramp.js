import { THREE, placeOnTrack } from './world-kit.js';
import { canvasMat } from '/engine/models/core/primitives.js';

// Paint the actual ramp so its arrow tips stay on the driving surface.
export function prepareRamp(T, { deck = '#13526b', trim = '#ff6b18', arrow = '#53fff2', emission = 0x0d5555, planks = false } = {}) {
  rampSides(T, T.ramps[0]);
  const ramp = T.group.getObjectByName('fort-jump-ramp');
  const material = canvasMat(256, 512, g => {
    g.fillStyle = deck;
    g.fillRect(0, 0, 256, 512);
    if (planks) {
      for (let i = 0; i < 16; i++) {
        const y = i * 32;
        g.fillStyle = i % 3 ? '#ffdc7a21' : '#341a2718';
        g.fillRect(0, y, 256, 32);
        g.fillStyle = '#21162a99';
        g.fillRect(0, y, 256, 2);
        for (const x of [23, 233]) {
          g.beginPath(); g.arc(x, y + 16, 2.5, 0, 2 * Math.PI); g.fill();
        }
      }
    }
    for (const x of [0, 240]) {
      g.fillStyle = trim;
      g.fillRect(x, 0, 16, 512);
      for (let y = 0; y < 512; y += 128) {
        g.fillStyle = '#fff1bc';
        g.fillRect(x, y, 16, 64);
      }
    }
    for (let y = 28; y < 480; y += 128) {
      g.strokeStyle = arrow;
      g.lineWidth = 38;
      g.beginPath(); g.moveTo(32, y + 58); g.lineTo(128, y); g.lineTo(224, y + 58); g.stroke();
    }
  });
  material.transparent = false;
  material.side = THREE.DoubleSide;
  material.emissive.set(emission);
  material.map.repeat.set(8 / (2 * T.ramps[0].hw), 8 / T.ramps[0].len);
  ramp.material = material;
  ramp.userData.dispose = () => { material.map.dispose(); material.dispose(); };
}

// A car entering through the tall side of the wedge would gain the full
// ramp height as vertical velocity in a single tick. Slide along that face
// instead. The low end, the air above the ramp and the exit stay open.
function rampSides(T, ramp) {
  const lip = ramp.s0 + ramp.len, end = T.pointAt(lip);
  const previous = T.constrainMotion;
  T.constrainMotion = (car, from) => {
    previous?.(car, from);
    if (Math.abs(car.x - end.x) > ramp.len + ramp.hw || Math.abs(car.z - end.y) > ramp.len + ramp.hw) return;
    const s = T.paramOf(car.x, car.z, car.y);
    if (s < ramp.s0 || s > lip || T.groundAt(car.x, car.z, car.y) <= car.y + .4) return;
    const off = T.offsetOf(from.x, from.z, car.y);
    const side = Math.abs(off) >= ramp.hw ? Math.sign(off) : 0;
    if (!side && T.paramOf(from.x, from.z, car.y) <= lip) return;
    const edge = side ? placeOnTrack(T, s, side * (ramp.hw + .02)) : placeOnTrack(T, lip + .02, off);
    const nx = side ? -Math.cos(edge.h) * side : Math.sin(edge.h);
    const nz = side ? Math.sin(edge.h) * side : Math.cos(edge.h);
    const inward = Math.min(0, car.vx * nx + car.vz * nz);
    car.x = edge.x; car.z = edge.z;
    car.vx -= inward * nx; car.vz -= inward * nz;
  };
}
