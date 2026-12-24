// Skid marks: fading dark quads a drifting car leaves on the road under its
// rear wheels. One InstancedMesh is a ring buffer of marks: past the cap a
// new mark overwrites the oldest, so a whole race costs one draw call and no
// allocation. Marks never move once laid; they only fade.
import * as THREE from 'three';
import { getSettings } from '/engine/settings.js';
import { DRIFT_MIN_SPEED } from './drive-rules.js';
import { clearDriftParticles, createDriftRibbons, rearPatches } from './drift-fx.js';

const MARK_LIFE = 5;      // seconds a mark stays visible, fading out
const MARK_GAP = 0.05;    // seconds between stamps while drifting
const MAX_MARKS = 400;    // ring buffer size (quality baja uses half)
const NEAR = 70;          // other cars lay marks only this close to the panas
const DARKNESS = .41;

const geo = new THREE.PlaneGeometry(0.53, 1);   // tyre width × unit length
geo.rotateX(-Math.PI / 2);
const mat = new THREE.MeshBasicMaterial({ color: 0x17120e, transparent: true, depthWrite: false });
// Fade the tyre shoulders and leave two lighter grooves in the rubber.
// Per-instance fade uses the same shader trick as the Puffs in engine/fx.js.
mat.onBeforeCompile = (shader) => {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float instanceOpacity;\nvarying vec2 tread;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\ntread = vec2(uv.x - .5, instanceOpacity);');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec2 tread;')
    .replace('#include <alphamap_fragment>', `#include <alphamap_fragment>
      float edge = abs(tread.x);
      float groove = smoothstep(.01,.056,abs(edge-.18));
      diffuseColor.a *= tread.y * (1.-smoothstep(.34,.5,edge)) * (.61 + .39*groove);`);
};
mat.customProgramCacheKey = () => 'carreritas-skid-marks';
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const angles = new THREE.Euler(0, 0, 0, 'YXZ');

export class SkidMarks {
  // focus(): the car far-away rivals are culled against (the local player).
  constructor(scene, { focus } = {}) {
    this.scene = scene;
    this.focus = focus || (() => null);
    const mesh = new THREE.InstancedMesh(geo, mat, MAX_MARKS);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.geometry = geo.clone();   // the fade attribute is per mesh; the shape is shared data
    this.opacity = new THREE.InstancedBufferAttribute(new Float32Array(MAX_MARKS), 1).setUsage(THREE.DynamicDrawUsage);
    mesh.geometry.setAttribute('instanceOpacity', this.opacity);
    mesh.frustumCulled = false;   // marks spread over the whole track
    mesh.count = 0;
    this.mesh = mesh;
    this.age = new Float32Array(MAX_MARKS);
    this.head = 0;
    this.count = 0;
    this.last = new WeakMap();
    this.ribbons = new Map();
    scene.add(mesh);
  }

  // Join successive contact patches. This keeps both tyres connected even
  // on slopes, through changes of yaw and when low detail halves the rate.
  lay(c, dt, comfort = false) {
    const local = c.isPlayer || c.human === 2;
    if (local) {
      let pair = this.ribbons.get(c);
      if (!pair && c.drift) {
        pair = createDriftRibbons(this.scene);
        this.ribbons.set(c, pair);
      }
      pair?.update(c, dt, comfort);
    }
    c.markT = (c.markT || 0) - dt;
    if (!c.drift || !c.onGround || c.boat || c.plane || Math.abs(c.vf) < DRIFT_MIN_SPEED * 0.75) {
      this.last.delete(c);
      return;
    }
    const stamp = c.markT <= 0;
    if (!stamp && !local) return;
    const low = getSettings().detail === 'baja';
    if (stamp) c.markT = low ? MARK_GAP * 2 : MARK_GAP;
    if (!local) {
      const f = this.focus();
      if (f && (f.x - c.x) ** 2 + (f.z - c.z) ** 2 > NEAR * NEAR) {
        this.last.delete(c);
        return;
      }
    }
    const at = rearPatches(c), last = this.last.get(c);
    if (!last) {
      this.last.set(c, at.map(p => ({ start: p.clone(), slot: -1 })));
      return;
    }
    const cap = low ? MAX_MARKS / 2 : MAX_MARKS;
    // The generated road sits .03 or .12 m above the physics surface.
    // Authored roads already include their deck height in the suspension.
    this.roadLift ??= this.scene.getObjectByName('track-road')?.position.y ?? 0;
    for (let i = 0; i < 2; i++) {
      const segment = last[i], a = segment.start, b = at[i];
      const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
      const length = Math.hypot(dx, dy, dz);
      if (length < .025) continue;
      if (length > 12) { a.copy(b); segment.slot = -1; continue; } // rescue or seek
      _p.lerpVectors(a, b, .5);
      _p.y += this.roadLift + .035;
      _q.setFromEuler(angles.set(-Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(dx, dz), c.roll));
      _s.set(1, 1, length + .08);
      // Stretch the newest piece to the tyre between stamps. Reuse its slot
      // until the next stamp, so even at half-rate the track never lags.
      if (segment.slot < 0 || segment.slot >= cap) segment.slot = this.head++ % cap;
      const n = segment.slot;
      this.mesh.setMatrixAt(n, _m.compose(_p, _q, _s));
      this.age[n] = 0;
      this.opacity.array[n] = DARKNESS;
      this.count = Math.min(cap, Math.max(this.count, n + 1));
      if (stamp) { a.copy(b); segment.slot = -1; }
    }
    this.mesh.count = this.count;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  update(dt) {
    const fade = this.opacity.array;
    for (let n = 0; n < this.count; n++) {
      this.age[n] += dt;
      fade[n] = DARKNESS * Math.max(0, 1 - this.age[n] / MARK_LIFE);
    }
    this.opacity.needsUpdate = true;
  }

  clear() {
    this.roadLift = null;
    this.last = new WeakMap();
    for (const pair of this.ribbons.values()) pair.dispose();
    this.ribbons.clear();
    clearDriftParticles();
    this.head = 0;
    this.count = 0;
    this.mesh.count = 0;
    this.age.fill(0);
    this.opacity.array.fill(0);
    this.opacity.needsUpdate = true;
  }
}
