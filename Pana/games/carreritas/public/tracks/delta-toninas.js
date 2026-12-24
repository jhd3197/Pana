// The same pink river dolphins as Curiara. The player passes close enough
// here to see the melon, the smile along the rostrum and the flex of the tail.
import * as THREE from 'three';
import { tonina } from '/engine/models/fauna/aquatic/tonina.js';
import { bake } from '/engine/models/core/static-batch.js';
import { createSpray } from '/engine/play/spray.js';

function breachPose() {
  const source = tonina({ pink: 1 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xff96aa, roughness: .55 });
  const glint = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .55 });
  const lip = new THREE.MeshStandardMaterial({ color: 0x501b3d, roughness: .55 });
  function oval(x, y, z, a, b, c, material = skin) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), material);
    m.scale.set(a, b, c);
    m.position.set(x, y, z);
    source.add(m);
  }
  // Round out the forehead and tail stock of the little river model. Turn
  // the flukes aft and fit the eyes to the wider cheeks.
  source.traverse(o => {
    if (o.geometry?.type === 'ShapeGeometry') o.geometry.rotateY(Math.PI);
    if (o.isMesh && !o.material.vertexColors) {
      o.position.set(Math.sign(o.position.x) * .188, .038, .79);
      o.scale.setScalar(2.7);
      o.material.roughness = .55;
    }
  });
  oval(0, .012, .26, .23, .23, .61);
  oval(0, .027, .69, .207, .227, .33);
  oval(0, -.005, -.69, .109, .135, .36);
  oval(0, -.02, 1.465, .036, .036, .038);
  for (const s of [-1, 1]) {
    oval(.226*s, .055, .802, .013, .013, .013, glint);
    const smile = new THREE.CatmullRomCurve3([
      [.186,-.031,.81], [.147,-.052,.89], [.071,-.032,.98], [.052,-.031,1.22], [.035,-.022,1.47],
    ].map(([x,y,z]) => new THREE.Vector3(x*s,y,z)));
    source.add(new THREE.Mesh(new THREE.TubeGeometry(smile, 16, .008, 5), lip));
  }

  // Bake once for both dolphins. The only articulation at this distance
  // needs one tail bend, driven independently on each copy.
  const actor = bake(source, { tint: true });
  source.userData.dispose();
  actor.name = 'delta-tonina';
  const coral = new THREE.Color(0xff567f), belly = new THREE.Color(0xffe4cb);
  const shade = new THREE.Color();
  for (const mesh of actor.children) {
    const geo = mesh.geometry, { position, color } = geo.attributes;
    const flex = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i++) {
      const y = position.getY(i), z = position.getZ(i);
      if (color.getX(i) > .1 && color.getY(i) < .95) {
        shade.copy(coral).lerp(belly, THREE.MathUtils.smoothstep(-y, -.055, .17));
        color.setXYZ(i, shade.r, shade.g, shade.b);
      }
      position.setY(i, y + .07 - .15*z*z + .47*Math.max(0, z-.94)**2);
      flex[3*i+1] = .32 * Math.max(0, -z-.15)**2;
    }
    geo.computeVertexNormals();
    geo.morphTargetsRelative = true;
    geo.morphAttributes.position = [new THREE.BufferAttribute(flex, 3)];
    mesh.updateMorphTargets();
  }
  return actor;
}

export function toninas(group, p, reduced) {
  const pod = new THREE.Group();
  pod.name = 'delta-toninas';
  pod.position.set(p.x, 0, p.z);
  pod.rotation.y = p.h;
  group.add(pod);
  const left = breachPose(), right = left.clone();
  left.scale.setScalar(3.48);
  right.scale.setScalar(3.18);
  pod.add(left, right);
  const foam = createSpray(pod, { shape: 'drop', capacity: 112, gravity: 18 });
  const rings = createSpray(pod, { shape: 'ring', capacity: 10, additive: true, gravity: 0 });
  pod.userData.dispose = () => {
    left.userData.tinted.forEach(m => m.dispose());
    foam.dispose();
    rings.dispose();
  };

  function splash(x, z) {
    const at = { x, y: .055, z };
    foam.burst(at, { count: 26, color: 0x73e8ff, speed: 7, cone: 1.2, depth: 2, size: .21, spread: 1.35 });
    foam.burst(at, { count: 28, color: 0xf1ffff, speed: 12, cone: .59, depth: 1.4, size: .115, life: 1.4 });
    for (const size of [.3, 1.4]) rings.burst(at, { count: 1, color: 0x8efbff, speed: 0, size, grow: 4+size, life: 1.4 });
  }

  let age = Infinity;
  function pose(actor, side, t, dt) {
    const a = reduced.matches ? side * .084 : age - 1.25 - side * .069;
    const resting = Math.abs(a) > 1.26;
    actor.visible = !resting || age >= 4;
    if (!actor.visible) return;
    if (resting) {
      actor.position.set(side * 17.5, -.81 + .09 * Math.sin(t*2 + side), 6);
      actor.rotation.set(0, -side * .94, 0, 'YXZ');
    } else {
      // Point along the tangent to the parabola and bank towards the
      // other animal. The heads cross the surface before the flukes.
      actor.position.set(side * (13.65 - 4.5*a), 8.2 - 9.55*a*a, 9 + 3.3*a);
      actor.rotation.set(Math.atan2(19.1*a, 5.58), -side * .94, side * .36 * Math.cos(a*1.9), 'YXZ');
      if (!reduced.matches) for (const contact of [-.99, .83]) {
        if (a >= contact && a-dt < contact) splash(side * (13.65 - 4.5*contact), 9 + 3.3*contact);
      }
    }
    const bend = resting ? 0 : Math.sin(6*a - .7);
    for (const mesh of actor.children) mesh.morphTargetInfluences[0] = bend;
  }
  pod.userData.tick = (t, dt = 0) => {
    age += dt;
    if (reduced.matches) { foam.clear(); rings.clear(); }
    pose(left, -1, t, dt);
    pose(right, 1, t, dt);
    foam.update(dt, { water: 0 });
    rings.update(dt);
  };
  pod.userData.tick(0);
  return () => { if (age >= 3) age = 0; };
}
