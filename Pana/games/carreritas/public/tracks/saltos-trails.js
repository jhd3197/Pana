import * as THREE from 'three';

// A translucent band either side of the bright core falls off to zero.
// Draw both tyre trails in one strip mesh, following the rear axle in 3D.
function stream(group) {
  const rows = 22, width = [-.4, -.062, .062, .4], stride = 2 * width.length;
  const positions = new THREE.BufferAttribute(new Float32Array(rows * stride * 3), 3);
  const colors = new THREE.BufferAttribute(new Float32Array(rows * stride * 4), 4);
  const triangles = [];
  for (let i = 0; i < (rows - 1) * stride; i++) {
    if (i % width.length === width.length - 1) continue;
    triangles.push(i, i + 1, i + stride, i + 1, i + stride + 1, i + stride);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', positions.setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('color', colors.setUsage(THREE.DynamicDrawUsage));
  geo.setIndex(triangles);
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'saltos-turbo';
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.userData.dispose = () => mat.dispose();
  group.add(mesh);

  const ages = new Float32Array(rows), point = new THREE.Vector3(), last = new THREE.Vector3();
  let count = 0;
  return (p, dt) => {
    if (!p || p.boost <= 0 || p.vf < 12 || p.rescueT || p.spin > 0) {
      mesh.visible = false; count = 0;
      return;
    }
    const { root, tumble } = p.car;
    if (last.distanceToSquared(root.position) > 18 ** 2) count = 0;
    last.copy(root.position);
    count = Math.min(rows, count + 1);
    positions.array.copyWithin(stride * 3, 0, (count - 1) * stride * 3);
    for (let i = count - 1; i > 0; i--) ages[i] = ages[i-1] + dt;
    while (count > 1 && ages[count - 2] > .33) count--;
    for (let i = 0; i < stride; i++) {
      point.set((i < 4 ? -1 : 1) * 1.14 + width[i % 4], -.33, -1.76)
        .applyQuaternion(tumble.quaternion).add(tumble.position)
        .applyQuaternion(root.quaternion).add(root.position);
      positions.setXYZ(i, point.x, point.y, point.z);
    }
    for (let row = 0; row < count; row++) {
      const fade = Math.max(0, 1 - ages[row] / .33);
      for (let j = 0; j < stride; j++) {
        const core = j % 4 === 1 || j % 4 === 2;
        colors.setXYZW(row * stride + j, core ? .38 : 0, core ? 1 : .43, 1, core ? fade : 0);
      }
    }
    positions.needsUpdate = colors.needsUpdate = true;
    geo.setDrawRange(0, (count - 1) * (stride - 2) * 6);
    mesh.visible = count > 1;
  };
}

export function boostTrails(group) {
  const primary = stream(group);
  let second;
  return (p, race, enabled, dt) => {
    if (p === race.p2) (second ??= stream(group))(enabled && p, dt);
    else {
      primary(enabled && p, dt);
      if (!race.p2) second?.(null, dt);
    }
  };
}
