import * as THREE from 'three';

// A second, nearer district connects the shared Caracas lights to the
// western turn. The valley floor in Galipán's layout is at -704 metres.
export function skyline(group, light, random) {
  const towers = [], floor = -704;
  function tower(x, z, w, h, color) {
    towers.push({ x, z, w, h, color });
    if (h > 235) {
      for (const side of [-1, 1]) light(x + side * w * .43, floor + h + 2, z - w * .45, 0xff435b, 29);
    }
  }
  const colors = [0xffbd65, 0xffe2a4, 0x68ceff, 0xff9789];
  for (let row = 0; row < 18; row++) {
    for (let col = -34; col <= 30; col++) {
      const x = col * 80, z = 780 + row * 98;
      const d = Math.sin(x * .004 + row * .26);
      if (random() < .28 || row === 5 || col % 9 === 0) continue;
      const height = 40 + random() * (95 + 275 * d ** 6);
      tower(x, z, 32 + random() * 28, height, colors[Math.floor(random() * colors.length)]);
    }
  }
  const material = new THREE.ShaderMaterial({
    vertexShader: `
      varying vec3 glow;
      varying vec2 wall;
      varying float side;
      varying float seed;
      void main() {
        seed = instanceMatrix[3].x + instanceMatrix[3].z;
        glow = instanceColor;
        wall = uv * vec2(7., ceil(instanceMatrix[1].y / 9.));
        side = normal.y > .5 ? 0. : abs(normal.x) > .5 ? .66 : 1.;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec3 glow;
      varying vec2 wall;
      varying float side;
      varying float seed;
      void main() {
        vec2 q = floor(wall);
        float room = fract(sin(dot(q, vec2(13.1, 78.2)) + seed) * 4783.);
        vec2 cell = abs(fract(wall) - .5);
        float w = step(max(cell.x, cell.y), .32);
        float windowLight = mix(w, .38, smoothstep(.25, .85, fwidth(wall.y)));
        vec3 dusk = vec3(.012,.018,.055) + side * vec3(.018,.009,.03);
        gl_FragColor = vec4(dusk + glow * side * windowLight * smoothstep(.56, .96, room), 1.);
        #include <colorspace_fragment>
      }`,
  });
  const city = new THREE.InstancedMesh(new THREE.BoxGeometry(), material, towers.length);
  const matrix = new THREE.Matrix4(), tint = new THREE.Color();
  towers.forEach(({ x, z, w, h, color }, i) => {
    matrix.makeScale(w, h, w).setPosition(x, floor + h / 2, z);
    city.setMatrixAt(i, matrix);
    city.setColorAt(i, tint.set(color));
  });
  city.name = 'galipan-valley';
  city.userData.dispose = () => { city.dispose(); material.dispose(); };
  group.add(city);
  // Paired traffic lanes and the feeder streets between tower blocks.
  for (let x = -2860; x < 2520; x += 9) {
    for (const side of [-1, 1]) {
      light(x, -690, 1270 + side * 12, side < 0 ? 0xff9b49 : 0xffebba, 13);
      light(x, -683, 712 + Math.sin(x / 220) * 36 + side * 8, side < 0 ? 0xff653d : 0xffe093, 15);
    }
  }
  for (let x = -2160; x <= 2160; x += 720) {
    for (let z = 705; z < 2500; z += 12) light(x, -687, z, 0xffbc64, 16);
  }
  // A broad, cool moon over the canyon mouth, with a soft halo.
  const moon = new THREE.Mesh(new THREE.SphereGeometry(92, 32, 20), new THREE.MeshBasicMaterial({ color: 0xfff3d3, fog: false }));
  moon.position.set(-390, 384, 2380);
  moon.name = 'galipan-moon';
  moon.userData.dispose = () => moon.material.dispose();
  group.add(moon);
  light(-390, 384, 2380, 0x79bcff, 780);
  for (let i = 0; i < 1300; i++) {
    const a = random() * Math.PI * 2;
    light(2370 * Math.sin(a), 154 + random() * 1020, 2370 * Math.cos(a), random() > .8 ? 0xffedba : 0xacceff, 3 + random() * 9);
  }
}
