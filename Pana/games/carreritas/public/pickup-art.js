import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const enamel = [0x088ce0, 0x153c91, 0x23f8e4].map(color =>
  new THREE.MeshStandardMaterial({ color, roughness: .45, flatShading: true }));
const gold = new THREE.MeshStandardMaterial({ color: '#ffc83e', roughness: 0.35, metalness: 0.5, emissive: '#5b3000', flatShading: true });
const face = new THREE.MeshStandardMaterial({ color: '#ffe999', roughness: 0.45, metalness: 0.25, emissive: '#4a2800', flatShading: true });

// One enamel panel wraps all six faces. The light rim and large mango stay
// legible against the road in shadow, at night and on the smallest screens.
function supplyPanel() {
  const panel = document.createElement('canvas');
  panel.width = panel.height = 256;
  const g = panel.getContext('2d');
  function block(x, y, w, h, paint) {
    g.fillStyle = paint;
    g.fillRect(x, y, w, h);
  }
  function gradient(top, bottom, y0 = 0, y1 = 256) {
    const paint = g.createLinearGradient(0, y0, 0, y1);
    paint.addColorStop(0, top); paint.addColorStop(1, bottom);
    return paint;
  }
  g.fillStyle = '#0b3971'; g.fillRect(0, 0, 256, 256);
  block(6, 6, 244, 244, gradient('#95ffff', '#15decf'));
  block(21, 21, 214, 214, '#06196c');
  block(29, 29, 198, 198, gradient('#169dff', '#2922a8'));
  // Corner cleats and the glint on the face are part of the same texture.
  for (let i = 0; i < 4; i++) {
    block(92, 7, 72, 12, '#ffffff');
    g.fillStyle = '#ffaf11';
    g.beginPath(); g.moveTo(0, 0); g.lineTo(62, 0); g.lineTo(0, 62); g.fill();
    block(11, 11, 18, 18, '#fff6c5');
    g.translate(256, 0); g.rotate(Math.PI / 2);
  }
  g.fillStyle = '#ffffff30';
  g.beginPath(); g.moveTo(30, 91); g.lineTo(139, 30); g.lineTo(196, 30); g.lineTo(30, 126); g.fill();
  g.lineJoin = 'round';
  const fruit = new Path2D('M113 78 C161 61 199 101 186 155 C176 199 113 220 79 185 C47 152 64 96 113 78Z');
  const leaf = new Path2D('M119 82 Q129 42 186 54 Q174 94 119 82Z');
  for (const [width, paint] of [[22, '#09195d'], [12, '#fcfff4']]) {
    g.strokeStyle = paint; g.lineWidth = width;
    g.stroke(fruit); g.stroke(leaf);
  }
  g.fillStyle = gradient('#fff431', '#ff7105', 100, 192); g.fill(fruit);
  g.fillStyle = '#ffffff';
  g.beginPath(); g.ellipse(97, 119, 10, 21, .62, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#11714c'; g.fill(leaf);
  g.fillStyle = '#90f934'; g.fill(new Path2D('M119 82 Q129 42 186 54Z'));
  const map = new THREE.CanvasTexture(panel);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export function crateArt() {
  const map = supplyPanel();
  const material = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff,
    emissiveIntensity: .64, roughness: .38, metalness: .08 });
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(1.7, 1.7, 1.7, 1, .16), material);
  mesh.castShadow = mesh.receiveShadow = true;
  const visual = new THREE.Group();
  visual.add(mesh);
  visual.name = 'mango-item-crate';

  // Only the short-lived burst needs individual panels and corner posts.
  const pieces = new THREE.Group();
  function board(w, h, d, x, y, z, paint) {
    const part = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), paint);
    part.position.set(x, y, z);
    pieces.add(part);
  }
  for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
    board(1.6, .45, .11, 0, -.49 + i * .49, side * .75, enamel[i]);
    board(.11, .45, 1.4, side * .75, -.49 + i * .49, 0, enamel[i]);
  }
  for (const x of [-.74, .74]) for (const z of [-.74, .74]) board(.14, 1.6, .14, x, 0, z, gold);
  for (let i = 0; i < 3; i++) board(.5, .1, 1.6, -.52 + i * .52, .77, 0, enamel[2]);
  return { visual, pieces, disposePaint() { map.dispose(); material.dispose(); } };
}

// A single instanced draw for the entire race. As a taken supply recharges,
// its empty socket fills clockwise. No world-space markers on thrown traps.
export function crateSockets(scene, boxes, T, respawn) {
  const geo = new THREE.PlaneGeometry(3.24, 3.24).rotateX(-Math.PI / 2);
  const fill = new THREE.InstancedBufferAttribute(new Float32Array(boxes.length).fill(1), 1);
  geo.setAttribute('charge', fill);
  const paint = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `
      attribute float charge;
      varying float ready;
      varying vec2 v;
      void main() {
        ready = charge;
        v = 2. * uv - 1.;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying float ready;
      varying vec2 v;
      void main() {
        float r = length(v);
        float a = atan(v.x, v.y) / 6.2831853;
        float line = 1. - smoothstep(.025, .085, abs(r - .8));
        float tick = step(.88, cos(a * 25.13274)) * (1. - smoothstep(.04, .08, abs(r - .95)));
        float light = max(tick, line) * step(fract(a), ready);
        float alpha = max(.52 * (1. - smoothstep(.32, 1., r)), .54 * line);
        vec3 color = ready < 1. ? vec3(1., .52, .06) : vec3(.14, 1., .95);
        gl_FragColor = vec4(mix(vec3(.01, .085, .17), color, light), max(alpha, light));
        #include <colorspace_fragment>
      }`,
  });
  const sockets = new THREE.InstancedMesh(geo, paint, boxes.length);
  sockets.name = 'supply-sockets';
  const pose = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0);
  boxes.forEach(({ x, y, z }, i) => {
    const ground = (dx, dz) => T.groundAt(x + dx, z + dz, y);
    const normal = new THREE.Vector3(ground(-1, 0) - ground(1, 0), 2, ground(0, -1) - ground(0, 1));
    pose.quaternion.setFromUnitVectors(up, normal.normalize());
    pose.position.set(x, y + (T.def.environment ? .18 : .09), z);
    pose.updateMatrix();
    sockets.setMatrixAt(i, pose.matrix);
  });
  scene.add(sockets);
  return {
    sync() {
      for (let i = 0; i < boxes.length; i++) {
        const v = Math.fround(1 - boxes[i].down / respawn);
        if (fill.getX(i) === v) continue;
        fill.setX(i, v); fill.needsUpdate = true;
      }
    },
    dispose() { sockets.removeFromParent(); sockets.dispose(); geo.dispose(); paint.dispose(); },
  };
}

export function coinArt() {
  const g = new THREE.Group();
  const edge = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.16, 12), gold);
  edge.rotation.x = Math.PI / 2;
  g.add(edge);
  for (const side of [-1, 1]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.045, 4, 12), face);
    ring.position.z = side * 0.09;
    g.add(ring);
    const mark = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.46, 0.025), face);
    mark.position.z = side * 0.09;
    g.add(mark);
  }
  g.name = 'collectible-coin';
  return g;
}
