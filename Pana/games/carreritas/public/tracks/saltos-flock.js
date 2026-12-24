import { scarletMacaw } from '/engine/models/fauna/birds/scarlet-macaw.js';
import { birdFlock } from '/engine/models/animation/bird-flock.js';

// A pair riding the updraft at each bend, with a third straggler on
// medium and high. One instanced body and two articulated wings for all four.
const thermals = [
  // Lap fraction, angular speed and starting angle from the inside rail.
  [.151, .83, .5], [.216, -.76, 2.4], [.284, .91, -1.1], [.784, -.82, .3],
];

export function flyBy(group, T) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const routes = [];
  // Order by rank so reducing the instance count keeps every encounter.
  // Even the outermost wingtip (9.2 + 2.8 m) stays inside the 13 m
  // exclusion radius used by the island builder.
  for (const [r, lag] of [[9.2, 0], [7.4, .93], [8.9, 1.88]]) {
    for (const [u, speed, angle] of thermals) {
      const s = u * T.TOTAL, p = T.pointAt(s), q = T.pointAt(s + 1);
      const heading = Math.atan2(q.x - p.x, q.y - p.y);
      const phase = angle - heading - Math.sign(speed) * lag;
      routes.push({ cx: p.x, cz: p.y, cy: T.heightAtS(s), s, r, phase, speed, heading });
    }
  }
  const flock = birdFlock(scarletMacaw({ detail: 'low' }), { routes, size: 1, seed: 417, scale: 1.22 });
  flock.name = 'saltos-macaws';
  const animate = flock.userData.tick;
  flock.userData.tick = t => {
    flock.visible = !reduced.matches;
    if (!flock.visible) return;
    // Tilt the orbit with the road. Each bird swoops low over the inside
    // rail, then gains height as it turns back across the raised shoulder.
    for (const route of routes) {
      const a = route.phase + route.heading + t * route.speed;
      const s = route.s + route.r * Math.sin(a), off = -route.r * Math.cos(a);
      route.cy = T.heightAtS(s) + T.def.crossfall(s, off, T) + 6.8;
    }
    animate(t);
  };
  flock.userData.setMapDetail = detail => {
    for (const mesh of flock.children) mesh.count = detail ? routes.length : thermals.length * 2;
  };
  // The rig releases geometry and materials. Release instance buffers too.
  for (const mesh of flock.children) mesh.userData.dispose = () => mesh.dispose();
  flock.userData.tick(0);
  group.add(flock);
}
