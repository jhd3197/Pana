import * as THREE from 'three';

// One short-lived firework over the valley per ring. The trail samples the
// same particle at four earlier instants. Only the clock changes each frame.
export function celebration(root, random) {
  const pos = [], samples = [], paint = [], c = new THREE.Color();
  for (let i = 0; i < 92; i++) {
    const phi = random() * Math.PI * 2, h = random() * 2 - 1, r = Math.sqrt(1 - h*h);
    const speed = 18 + random() * 23;
    c.set([0xffc94c, 0xff5184, 0x61edff, 0xffe6b2][i % 4]);
    for (let j = 0; j < 5; j++) {
      pos.push(speed * r * Math.sin(phi), speed * h, speed * r * Math.cos(phi));
      samples.push(j, i % 9);
      c.toArray(paint, paint.length);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(paint, 3));
  geo.setAttribute('sampleAt', new THREE.Float32BufferAttribute(samples, 2));
  const age = { value: 0 };
  const mat = new THREE.ShaderMaterial({
    uniforms: { age }, vertexColors: true, depthWrite: false, transparent: true,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      uniform float age;
      attribute vec2 sampleAt;
      varying vec4 glow;
      void main() {
        float t = max(0., age - .035 * sampleAt.x);
        vec3 p = position * (.72 * (1. - exp(-t * 1.65)));
        p.y -= 8. * t * t;
        float alpha = smoothstep(0., .18, t) * (1. - smoothstep(.57 + sampleAt.y * .042, 1.5, age));
        glow = vec4(color, alpha * (1. - .19 * sampleAt.x));
        vec4 view = modelViewMatrix * vec4(p, 1.);
        gl_PointSize = clamp(1200. / -view.z, 1., 14.);
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      varying vec4 glow;
      void main() {
        float d = length(gl_PointCoord - .5);
        gl_FragColor = vec4(glow.rgb, glow.a * pow(max(0., 1.-d*2.), 2.));
        #include <colorspace_fragment>
      }`,
  });
  const sparks = new THREE.Points(geo, mat);
  sparks.name = 'galipan-firework';
  sparks.visible = false;
  sparks.userData.dispose = () => mat.dispose();
  root.add(sparks);
  return {
    launch({ ring, sin, cos }) {
      const p = ring.position;
      sparks.position.set(p.x + sin * 128 + cos * 26, p.y + 23, p.z + cos * 128 - sin * 26);
      sparks.visible = true;
      age.value = 0;
    },
    update(dt, reduced) {
      if (!sparks.visible) return;
      age.value += dt;
      if (reduced || age.value >= 1.5) sparks.visible = false;
    },
  };
}
