import { THREE, M, box, mesh, placeOnTrack, tube } from './world-kit.js';

// The deck and the actual driving triangles use the same windows. Leave
// enough opaque road at the landing for a driver to judge the next turn.
const spans = [[.279, .398], [.686, .731]];
export const glassAt = u => spans.some(([a, b]) => u >= a && u < b);

function windowMaterial() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 768; // 18 m across, 24 m along the road
  const g = canvas.getContext('2d');
  const sheen = g.createLinearGradient(0, 0, 512, 0);
  sheen.addColorStop(0, '#06648bd9');
  sheen.addColorStop(.22, '#18bada80');
  sheen.addColorStop(.54, '#65e2fc68');
  sheen.addColorStop(.78, '#20bbe480');
  sheen.addColorStop(1, '#026496da');
  g.fillStyle = sheen;
  g.fillRect(0, 0, 512, 768);
  // Rubber seals, inset stainless trim and a catch of light on each pane.
  for (let y = 0; y < 768; y += 384) {
    g.fillStyle = '#104b63'; g.fillRect(0, y, 512, 7);
    g.fillStyle = '#abfbff'; g.fillRect(0, y + 7, 512, 3);
    for (const x of [26, 182, 330, 486]) {
      g.fillStyle = '#0b537da8'; g.fillRect(x - 2, y, 5, 384);
      g.fillStyle = '#cdffffcc'; g.fillRect(x, y, 2, 384);
      for (const dx of [-6, 6]) {
        g.fillStyle = '#f4ffff'; g.fillRect(x + dx - 1, y + 13, 3, 3);
      }
    }
    g.fillStyle = '#ccffff37';
    g.beginPath(); g.moveTo(0, y + 305); g.lineTo(512, y + 40);
    g.lineTo(512, y + 83); g.lineTo(0, y + 348); g.fill();
  }
  for (const x of [18, 486]) {
    g.fillStyle = '#edffff'; g.fillRect(x, 0, 8, 768);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const mat = new THREE.MeshStandardMaterial({ map, transparent: true, side: THREE.DoubleSide,
    roughness: .24, metalness: .08, emissive: 0x054558, depthWrite: false });
  mat.name = 'saltos-glass';
  mat.forceSinglePass = true;
  return mat;
}

// Paint over the shared aggregate without paying for another texture.
function paint(asphalt) {
  const canvas = asphalt.map.image, g = canvas.getContext('2d');
  const { width: w, height: h } = canvas;
  for (const side of [-1, 1]) {
    g.save();
    if (side === -1) { g.translate(w, 0); g.scale(-1, 1); }
    g.fillStyle = '#17334c'; g.fillRect(0, 0, 22, h);
    g.fillStyle = '#09bfd2'; g.fillRect(6, 0, 14, h);
    g.fillStyle = '#f2fffa'; g.fillRect(20, 0, 3, h);
    // Paired slashes read at the edge of the eye as the road speeds up.
    for (const y of [85, 154, 597, 666]) {
      g.fillStyle = '#e5ffff';
      g.beginPath(); g.moveTo(6, y + 50); g.lineTo(20, y);
      g.lineTo(20, y + 28); g.lineTo(6, y + 78); g.fill();
    }
    g.restore();
  }
  asphalt.map.needsUpdate = true;
}

// Raked hoops frame the turbo on the crest. The sockets straddle the
// parapets, and the top of each hoop leans into the next one.
function crest(T, furniture, steel) {
  const enamel = M(0xff6121), ivory = M(0xfff5d8);
  for (const [i, height] of [16, 14, 12, 14, 16].entries()) {
    const s = T.TOTAL * .355 + (i - 2) * 18;
    const point = (side, up, ahead) => {
      const p = placeOnTrack(T, s + ahead, side);
      return new THREE.Vector3(p.x, p.y + up, p.z);
    };
    for (const side of [-1, 1]) {
      const p = placeOnTrack(T, s, side * (T.HW + .84));
      const socket = new THREE.Group();
      socket.position.set(p.x, p.y, p.z);
      socket.rotation.y = p.h;
      socket.add(box(1.8, 3.8, 2.9, steel, 0, 1.15, 0),
        box(1.87, .21, 2.98, enamel, 0, 2.94, 0),
        box(1.85, .12, 2.96, ivory, 0, 2.56, 0),
        box(.38, .88, .09, ivory, 0, 1.66, -1.45));
      furniture.add(socket);
      const shoulder = point(side * 11.9, height * .53, 3);
      for (const ahead of [-7, 8]) {
        const foot = point(side * (T.HW + .58), 0, ahead);
        furniture.add(tube(foot.toArray(), shoulder.toArray(), .086, ivory));
      }
    }
    function arch(radius, depth, material) {
      const points = [];
      for (let j = 0; j <= 20; j++) {
        const a = j * Math.PI / 20, rise = Math.sin(a);
        points.push(point((T.HW + .84 + 7.7 * rise) * Math.cos(a), height * rise, 6 * rise + depth));
      }
      const curve = new THREE.CatmullRomCurve3(points);
      furniture.add(mesh(new THREE.TubeGeometry(curve, 36, radius, 8), material));
    }
    arch(.72, 0, enamel);
    arch(.22, -.69, ivory);
  }
}

export function skyBridge(T, furniture, steel) {
  const road = T.group.getObjectByName('track-road'), geo = road.geometry;
  const glass = windowMaterial(), asphalt = road.material;
  paint(asphalt);
  // Split draw ranges on the original ribbon. Both the glass and tarmac
  // keep the exact projection, height, banking and picking of the road.
  const columns = 3, stride = (columns - 1) * 6;
  const n = geo.index.count / stride;
  let start = 0, glazed = false;
  for (let i = 1; i <= n; i++) {
    const next = glassAt(i / n);
    if (glazed !== next || i === n) {
      geo.addGroup(start * stride, (i - start) * stride, glazed ? 1 : 0);
      start = i;
      glazed = next;
    }
  }
  // Cool pools of shade under the vaults, also when shadows are disabled.
  const colors = [], tint = new THREE.Color();
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const shade = Math.max(...[.469, .4925].map(c => 1 - THREE.MathUtils.smoothstep(Math.abs(u - c), .005, .009)));
    tint.setRGB(1 - .78 * shade, 1 - .55 * shade, 1 - .29 * shade);
    for (let j = 0; j < columns; j++) colors.push(tint.r, tint.g, tint.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  asphalt.vertexColors = true;
  road.material = [asphalt, glass];
  const dispose = road.userData.dispose;
  road.userData.dispose = () => { dispose(); glass.map.dispose(); glass.dispose(); };

  crest(T, furniture, steel);
  // Visible below the glass, transverse ribs connect both side beams.
  for (const [from, to] of spans) {
    for (let s = Math.ceil(from * T.TOTAL / 12) * 12; s < to * T.TOTAL; s += 12) {
      const ends = [-1, 1].map(k => {
        const p = placeOnTrack(T, s, k * T.HW);
        return [p.x, p.y - .47, p.z];
      });
      furniture.add(tube(ends[0], ends[1], .21, steel));
    }
  }
}
