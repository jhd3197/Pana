// The sunflower terrace lends its colours to the route over Caracas.
import { THREE, placeOnTrack, rng } from './world-kit.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { skyline } from './galipan-valley.js';
import { celebration } from './galipan-sparks.js';
import { hoopCrossing } from '../course-rules.js';

const gold = 0xffb92e, honey = 0xff7b22, ice = 0x56edff, rose = 0xff5184;
const tau = Math.PI * 2;

// One point field carries the airborne markers, valley lights, and pools
// around the reflector posts. A crossing sends a pulse around the next bend.
function beacons(root) {
  const coords = [], colors = [], data = [], tint = new THREE.Color();
  const add = (x, y, z, color, size, along = -1000) => {
    coords.push(x, y, z);
    tint.set(color).toArray(colors, colors.length);
    data.push(size, along);
  };
  function build() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(coords, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setAttribute('beacon', new THREE.Float32BufferAttribute(data, 2));
    const pulse = { value: -500 };
    const mat = new THREE.ShaderMaterial({
      uniforms: { pulse }, vertexColors: true, transparent: true,
      depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute vec2 beacon;
        uniform float pulse;
        varying vec3 tint;
        void main(){
          vec4 p = modelViewMatrix * vec4(position, 1.);
          float wave = 1. - smoothstep(0., 13., abs(beacon.y - pulse));
          float size = beacon.x * 680. / max(1., -p.z);
          tint = mix(color, vec3(.42,1.,1.), wave) * (.75 + wave * 1.5) * min(1., size / 2.);
          gl_PointSize = clamp(size * (1. + wave * .8), 2., 126.);
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: `
        varying vec3 tint;
        void main(){
          float d = length(gl_PointCoord - .5) * 2.;
          float a = 1. - smoothstep(.04, .2, d) + .43 * pow(max(0., 1. - d), 2.);
          gl_FragColor = vec4(tint, a);
          #include <colorspace_fragment>
        }`,
    });
    const field = new THREE.Points(geo, mat);
    field.name = 'galipan-beacons';
    root.add(field);
    field.userData.dispose = () => mat.dispose();
    return pulse;
  }
  return { add, build };
}

// Ring pieces are baked once, then all five use the same geometry. The
// twenty tapered petals alternate in depth like the two rows of a sunflower.
function sunflower(radius) {
  const parts = [];
  function add(geo, color) {
    const c = new THREE.Color(color), values = new Float32Array(geo.attributes.position.count * 3);
    for (let i = 0; i < values.length; i += 3) c.toArray(values, i);
    geo.setAttribute('color', new THREE.BufferAttribute(values, 3));
    parts.push(geo);
  }
  add(new THREE.TorusGeometry(radius, .55, 8, 64), gold);
  add(new THREE.TorusGeometry(radius - .3, .17, 5, 64).translate(0, 0, -.43), 0xfff8c4);
  add(new THREE.TorusGeometry(radius + .74, .31, 6, 64), 0x6a234e);
  for (let i = 0; i < 20; i++) {
    const a = tau * i / 20, long = i % 2 === 0;
    const petal = new THREE.SphereGeometry(1, 6, 4).scale(1.36, long ? 2.2 : 1.55, .42);
    add(petal.rotateZ(-.26).translate(0, radius + 2.25, long ? 0 : .27).rotateZ(a), long ? gold : honey);
    add(new THREE.SphereGeometry(.31, 6, 4).translate(0, radius + .8, -.31).rotateZ(a), 0xfff1b2);
  }
  const geometry = mergeGeometries(parts);
  parts.forEach(g => g.dispose());
  return geometry;
}

function blossoms(root, T, run, light) {
  const radius = T.HW + 1, geometry = sunflower(radius);
  const list = [.18, .36, .54, .72, .88].map(f => {
    const distance = f * run.len;
    const p = placeOnTrack(T, run.s0 + distance);
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true });
    const ring = new THREE.Mesh(geometry, mat);
    ring.position.set(p.x, p.y + run.lift + 2.5, p.z);
    ring.rotation.y = p.h;
    ring.name = 'flight-ring';
    ring.userData.dispose = () => mat.dispose();
    root.add(ring);
    const sin = Math.sin(p.h), cos = Math.cos(p.h);
    for (let i = 0; i < 20; i++) {
      const a = tau * i / 20, x = (radius + .8) * Math.sin(a);
      light(p.x + cos * x - sin * .5, ring.position.y + (radius + .8) * Math.cos(a), p.z - sin * x - cos * .5, gold, 5.6, distance);
    }
    const crossed = hoopCrossing(p, ring.position.y - run.lift, radius);
    return { ring, distance, sin, cos, crossed, burst: 0 };
  });
  return list;
}

function guidance(T, run, light) {
  for (const side of [-1, 1]) {
    // Curved pairs float below the wings. The final approach tightens to
    // follow the landing terrace and the turn immediately after touchdown.
    for (let d = -153; d < run.len + 84; d += 3) {
      const air = d > 30 && d < run.len - 5;
      const p = placeOnTrack(T, run.s0 + d, side * (air ? T.HW - 1.5 : T.HW - .94));
      const color = d < 0 ? rose : d > run.len - 60 ? gold : ice;
      light(p.x, p.y + (air ? .3 : .17), p.z, color, air ? 2.2 : 2.6, d);
    }
  }
  // On the forest switchbacks, light the outside of the curve. One bright
  // head and two smaller lights mark each post without covering the lane.
  for (const [from, to, paint] of [[.16, .36, ice], [.38, .449, rose], [.76, .945, gold]]) {
    for (let s = from * T.TOTAL; s < to * T.TOTAL; s += 5) {
      const a = placeOnTrack(T, s - 12), b = placeOnTrack(T, s + 12);
      const bend = Math.sin(b.h - a.h);
      if (Math.abs(bend) < .28) continue;
      const p = placeOnTrack(T, s, Math.sign(bend) * (T.HW - .65));
      for (let i = 0; i < 3; i++) light(p.x, p.y + .28 + i * .44, p.z, paint, i === 2 ? 3 : 1.5);
    }
  }
}

// Paper lanterns strung over the market at Boca de Tigre. Keep the lowest
// point above the chase camera and the posts out past the road shoulders.
function lanterns(root, T, light) {
  const colors = [0xff8356, 0xffdc65, 0xff6593, 0x63e4ee];
  const parts = [], tint = new THREE.Color();
  function add(geo, paint) {
    const values = new Float32Array(geo.attributes.position.count * 3);
    tint.set(paint);
    for (let i = 0; i < values.length; i += 3) tint.toArray(values, i);
    geo.setAttribute('color', new THREE.BufferAttribute(values, 3));
    parts.push(geo);
  }
  for (let i = 0; i < 7; i++) {
    const p = placeOnTrack(T, T.TOTAL * .387 + i * 19);
    const at = (x, y) => new THREE.Vector3(p.x + x*Math.cos(p.h), p.y + y, p.z - x*Math.sin(p.h));
    const cord = new THREE.CatmullRomCurve3([at(-11.5, 10), at(0, 8.4), at(11.5, 10)]);
    add(new THREE.TubeGeometry(cord, 12, .049, 4, false), 0x583648);
    for (const side of [-1, 1]) {
      const top = at(side * 11.5, 10.2);
      const height = Math.max(10.4, top.y - T.terrainAt(top.x, top.z) + .3);
      add(new THREE.CylinderGeometry(.09, .15, height, 6).translate(top.x, top.y - height/2, top.z), 0x633e37);
    }
    for (let j = 1; j <= 23; j++) {
      const t = j/24, q = cord.getPointAt(t);
      if (j % 4) {
        light(q.x, q.y, q.z, 0xffdb93, 1.38);
        continue;
      }
      const color = colors[(i + j/4) % 4];
      const body = new THREE.SphereGeometry(.52, 10, 6).scale(1, 1.22, 1).translate(q.x, q.y - .61, q.z);
      add(body, color);
      add(new THREE.CylinderGeometry(.16, .08, .37, 5).translate(q.x, q.y - 1.36, q.z), 0xffb740);
      light(q.x - Math.sin(p.h)*.52, q.y - .61, q.z - Math.cos(p.h)*.52, color, 5.5);
    }
  }
  const garlands = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshBasicMaterial({ vertexColors: true }));
  garlands.name = 'galipan-market';
  garlands.userData.dispose = () => garlands.material.dispose();
  parts.forEach(part => part.dispose());
  root.add(garlands);
}

export function lightTrail(group, T, run) {
  const root = new THREE.Group(), field = beacons(root);
  root.name = 'galipan-night';
  group.add(root);
  skyline(root, field.add, rng(53));
  lanterns(root, T, field.add);
  guidance(T, run, field.add);
  const rings = blossoms(root, T, run, field.add);
  const fireworks = celebration(root, rng(105));
  const pulse = field.build(), motion = matchMedia('(prefers-reduced-motion: reduce)');
  // The plane rides a hidden road, so the airborne jump trigger doesn't
  // apply. Observe the local sweep without modifying velocity or steering.
  const previous = T.constrainMotion;
  T.constrainMotion = (car, from) => {
    previous?.(car, from);
    if (!car.inCorridor || !(car.isPlayer || car.human === 2) || car.done) return;
    for (const gate of rings) {
      if (!gate.crossed(from, car)) continue;
      gate.burst = 1;
      pulse.value = gate.distance;
      if (!motion.matches) fireworks.launch(gate);
    }
  };
  root.userData.tick = (time, dt = 0) => {
    fireworks.update(dt, motion.matches);
    if (motion.matches || pulse.value > run.len + 110) pulse.value = -500;
    else if (pulse.value >= 0) pulse.value += dt * 96;
    for (const gate of rings) {
      if (!gate.burst) continue;
      gate.burst = Math.max(0, gate.burst - dt * 1.55);
      gate.ring.material.color.setRGB(1, 1 + gate.burst * 2, 1 + gate.burst * 5);
      gate.ring.scale.setScalar(motion.matches ? 1 : 1 + Math.sin(gate.burst * Math.PI) * .19);
    }
  };
}
