import { THREE, M, box, mesh, finish, placeOnTrack } from './world-kit.js';
import { prepareRamp } from './stunt-ramp.js';
import { hoopCrossing } from '../course-rules.js';

// Both side lanes bypass the ramp and pass beneath the rings.
export function launchRings(group, T) {
  prepareRamp(T);
  const ramp = T.ramps[0], lip = ramp.s0 + ramp.len;
  return [
    hoop(group, placeOnTrack(T, lip + 22), 8.7, 4.55, 1.8, 0x50ffed, 'saltos-boost-ring'),
    hoop(group, placeOnTrack(T, lip + 46), 7.6, 3.9, 2.3, 0xffc63a, 'saltos-gold-ring'),
  ];
}

function hoop(group, p, lift, radius, seconds, color, name) {
  const center = p.y + lift;
  const frame = new THREE.Group(), trim = new THREE.Group();
  frame.position.set(p.x, center, p.z);
  frame.rotation.y = p.h;
  frame.name = name;
  const shell = M(0x124456), copper = M(0xff9622);
  const glow = new THREE.MeshBasicMaterial({ color });
  const rim = mesh(new THREE.TorusGeometry(radius + .15, .21, 8, 64), glow, 0, 0, -.43);
  trim.add(mesh(new THREE.TorusGeometry(radius + .5, .5, 10, 64), shell));
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    const marker = mesh(new THREE.TorusGeometry(radius + .79, .19, 6, 8, .43), copper, 0, 0, -.39);
    marker.rotation.z = a;
    trim.add(marker);
    const fin = box(.55, .76, .85, copper, -Math.sin(a) * (radius + 1), Math.cos(a) * (radius + 1), 0);
    fin.rotation.z = a;
    trim.add(fin);
  }
  frame.add(finish(trim), rim);
  group.add(frame);
  let burst = 0;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  frame.userData.tick = (time, dt = 0) => {
    burst = Math.max(0, burst - dt * 2);
    rim.scale.setScalar(reduced.matches ? 1 : 1 + burst * .34);
    glow.color.set(burst ? 0xfff8bc : color);
  };
  frame.userData.dispose = () => glow.dispose();

  return {
    seconds,
    crossed: hoopCrossing(p, center, radius),
    flash() { burst = 1; },
  };
}
