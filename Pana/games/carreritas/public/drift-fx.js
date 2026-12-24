// Drift presentation: the charge sparks under the rear wheels and the smoke
// plume behind them. Colours escalate with the charge: dust, blue, orange,
// purple. game.js calls driftSparks from syncCar; what only shows on screen
// lives here, never in game.js.
//
// The two particle fields serve every racer. Local drivers also see a pair
// of short ribbons peeling off the contact patches as they spend a charge.
import * as THREE from 'three';
import { getSettings } from '/engine/settings.js';
import { driftLevel, overheatWarn } from './drive-rules.js';
import { createParticleField } from './particles.js';

// Sparks under the rear wheels show the drift charge: dust, then blue,
// orange and purple. A stalled engine coughs black smoke instead.
export const SPARKS = [0xd8c6a8, 0x4fb6ff, 0xff9a1f, 0xc45bff];
const RED = 0xff3b2f;
const RATE = [22, 68, 78, 88];   // sparks per second per rear tyre, by charge level
const RELEASE = .28;   // seconds of light at the rear wheels after spending a charge

let field = null, smoke = null;
const sparkField = (scene) => field ??= createParticleField(scene, { capacity: 900, streak: true, core: .68, name: 'drift-sparks' });
const smokeField = (scene) => smoke ??= createParticleField(scene, { capacity: 700, additive: false, opacity: .13, core: 0, name: 'drift-smoke' });
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

export function clearDriftParticles() {
  field?.clear();
  smoke?.clear();
}

export function stepSparks(dt) {
  field?.step(dt);
}

// The body yaws farther than the direction of travel in a slide. Find the
// two patches in race coordinates before mirroring the scene. The wheels
// rotate around the tumble pivot, independently of body suspension.
const patches = [new THREE.Vector3(), new THREE.Vector3()];
export function rearPatches(c) {
  const { root, tumble, wheels } = c.car;
  for (const wheel of wheels) {
    if (wheel.front) continue;
    const {x, z} = wheel.steer.position;
    const p = patches[x < 0 ? 0 : 1];
    p.set(x, 0, z).sub(tumble.position).applyQuaternion(tumble.quaternion).add(tumble.position);
    p.applyQuaternion(root.quaternion).add(root.position);
  }
  return patches; // scratch: consume or copy before the next racer
}

export function driftSparks(puffs, c, dt) {
  const fx = Math.sin(c.h), fz = Math.cos(c.h), rx = -Math.cos(c.h), rz = Math.sin(c.h);
  if (c.drift && c.onGround && !c.boat && !c.plane) {   // on a river stretch transform-gates.js throws spray instead
    const level = c.remote ? c.driftLvl || 0 : driftLevel(c.driftT);
    emitSparks(sparkField(puffs.scene), c, level, dt, fx, fz, rx, rz);
  }
  // A burn: black smoke billowing off the rear for a moment.
  if (c.burnT > 0) {
    c.burnPuffT = (c.burnPuffT || 0) - dt;
    if (c.burnPuffT <= 0) {
      c.burnPuffT = 0.06;
      puffs.spawn(new THREE.Vector3(c.x - fx * 2, c.y + 0.5, c.z - fz * 2), { color: 0x26262b, count: 2, size: 1.3, rise: 1.8, life: 1.1, spread: 1.2 });
    }
  }
  c.sparkT = (c.sparkT || 0) - dt;
  if (c.sparkT > 0) return;
  c.sparkT = 0.05;
  if (c.drift && c.onGround && !c.boat && !c.plane) driftSmoke(smokeField(puffs.scene), c, c.remote ? c.driftLvl || 0 : driftLevel(c.driftT), fx, fz);
  if (c.stall > 0) puffs.spawn(new THREE.Vector3(c.x - fx * 2.2, c.y + 0.7, c.z - fz * 2.2), { color: 0x3a3a40, count: 1, size: 0.8, rise: 1.6, life: 0.8 });
  if (c.draft > 0.2 && c.isPlayer) {
    puffs.spawn(new THREE.Vector3(c.x + fx * 2 + rx * (Math.random() * 4 - 2), c.y + 1 + Math.random(), c.z + fz * 2 + rz * (Math.random() * 4 - 2)),
      { color: 0xf4f8ff, count: 1, size: 0.25, rise: 0, life: 0.25, spread: 0.2 });
  }
}

// Each tread throws its own fan with a small bias toward the sliding side.
function emitSparks(sparks, c, level, dt, fx, fz, rx, rz) {
  const low = getSettings().detail === 'baja';
  const warn = !c.remote && overheatWarn(c.driftT);
  c.sparkCarry = (c.sparkCarry || 0) + RATE[level] * (low ? .85 : 1) * dt;
  const n = Math.floor(c.sparkCarry);
  c.sparkCarry -= n;
  if (!n) return;
  const hue = warn && (reduced.matches || Math.sin(performance.now() / 45) > 0) ? RED : SPARKS[level];
  for (const {x:wx, y:wy, z:wz} of rearPatches(c)) {
    const side = (wx - c.x) * rx + (wz - c.z) * rz > 0 ? 1 : -1;
    for (let i = 0; i < n; i++) {
      const back = 8 + Math.random() * 9, lateral = side * (2 + Math.random() * 7) + c.drift;
      const up = .5 + Math.random() ** 2 * 4;
      const color = !level || (!warn && Math.random() < .2) ? 0xffb539 : hue;
      sparks.emit(wx - fx * .16, wy + .24, wz - fz * .16,
        (c.vx ?? 0) - fx * back + rx * lateral, up, (c.vz ?? 0) - fz * back + rz * lateral,
        { source: c, color, size: .54 + level * .09, life: level ? .2 : .12, gravity: 22, drag: 1 });
    }
  }
}

// Low-contrast tyre haze behind the sparks, half rate on quality baja.
function driftSmoke(smoke, c, level, fx, fz) {
  const low = getSettings().detail === 'baja', carry = .64 * (c.vf || 0);
  for (const p of rearPatches(c)) for (let i = 0; i < (low ? 1 : 2); i++) {
    // Keep the opaque middle of each sprite above even the raised asphalt.
    const size = .68 + level * .05;
    smoke.emit(p.x - fx * .35, p.y + .16 + size * .56, p.z - fz * .35,
      fx * carry + (Math.random() - 0.5) * 2, 0.6 + Math.random() * 0.8, fz * carry + (Math.random() - 0.5) * 2,
      { color: 0xc5c4c1, size, life: .3 + level * .02, gravity: -1.2, drag: 1.4 });
  }
}

// Both rear tyres in one draw per local driver. The short tapered trails
// follow the velocity vector and brighten briefly on a paid release.
export function createDriftRibbons(scene) {
  const vertices = [], indices = [];
  for (const side of [-1, 1]) for (let i = 0; i <= 16; i++) {
    const n = vertices.length / 3;
    vertices.push(side, -1, i / 16, side, 1, i / 16);
    if (i) indices.push(n-2, n-1, n, n, n-1, n+1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setIndex(indices);
  const u = {
    a: { value: new THREE.Vector3() }, b: { value: new THREE.Vector3() },
    travel: { value: new THREE.Vector3() }, color: { value: new THREE.Color() },
    tier: { value: 0 }, flare: { value: 0 }, opacity: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    forceSinglePass: true, toneMapped: false,
    vertexShader: `
      uniform vec3 a, b, travel;
      uniform float tier, flare;
      varying vec2 ribbon;
      void main() {
        float side = position.x, t = position.z;
        vec3 across = vec3(travel.z, 0., -travel.x);
        float width = (.22 + .025*tier + .05*flare)*(1.-.88*t);
        float open = t*t*(.06 + .2*flare);
        vec3 p = side < 0. ? a : b;
        p -= travel * (.72 + .18*tier + .64*flare)*t;
        p += across*side*(open + position.y*width);
        p.y += .19 + t*(.08 + .12*flare);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
        ribbon = vec2(position.y,t);
      }`,
    fragmentShader: `
      uniform vec3 color;
      uniform float flare, opacity;
      varying vec2 ribbon;
      void main() {
        float t = ribbon.y;
        float d = abs(ribbon.x);
        float core = 1.-smoothstep(0.,.28,d);
        float glow = exp(-4.2*d*d);
        float fade = smoothstep(0.,.1,t)*(1.-smoothstep(.2,1.,t));
        gl_FragColor = vec4(mix(color,vec3(1.),core*(.22+.16*flare)), opacity*fade*glow);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'drift-ribbons';
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 2;
  scene.add(mesh);
  let release, remaining = 0;
  return {
    update(c, dt, comfort) {
      remaining = Math.max(0, remaining - dt);
      if (c.driftRelease !== release) {
        release = c.driftRelease;
        remaining = release ? RELEASE : 0;
      }
      if (comfort || reduced.matches || !c.onGround || c.boat || c.plane || c.spin > 0 || c.rescueT > 0) {
        remaining = 0;
        mesh.visible = false;
        return;
      }
      if (c.drift || !(c.boost > 0)) remaining = 0;
      const level = remaining ? release.level : c.drift ? driftLevel(c.driftT) : 0;
      mesh.visible = level > 0;
      if (!mesh.visible) return;
      const [a, b] = rearPatches(c);
      u.a.value.copy(a);
      u.b.value.copy(b);
      const speed = Math.max(1, Math.hypot(c.vx, c.vz));
      u.travel.value.set(c.vx / speed, -Math.sin(c.pitch), c.vz / speed);
      u.color.value.set(overheatWarn(c.driftT) ? RED : SPARKS[level]);
      u.tier.value = level;
      u.flare.value = Math.sin(.8 * Math.PI * remaining / RELEASE);
      u.opacity.value = remaining ? .48 * THREE.MathUtils.smoothstep(remaining, 0, RELEASE * .7) : .26;
    },
    dispose() { mesh.removeFromParent(); geo.dispose(); mat.dispose(); },
  };
}
