import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FURS, PALETTE } from '/engine/avatar.js';
import { ellipsoidGeometry } from '/engine/models/characters/pana/geometry.js';
import { rng } from '/engine/random.js';

// One little seated pana and one roof panel with its flag. Each stand draws
// two batches and shares their geometry with the other seven stands.
const teams = [PALETTE.yellow, PALETTE.coral, PALETTE.teal];
const white = 0xfff7dc;

function pattern(build) {
  const parts = [];
  build((geometry, x, y, z, tint, kit = 0, joint = 0) => {
    geometry.translate(x, y, z);
    const colors = [], partsAt = [], color = new THREE.Color(tint);
    const { normal, uv } = geometry.attributes;
    for (let i = 0; i < normal.count; i++) {
      // Soft light under the canopy, including when grandstand shadows are off.
      const light = .81 + normal.getY(i) * .18 + normal.getZ(i) * .09;
      colors.push(color.r * light, color.g * light, color.b * light);
      partsAt.push(typeof kit === 'function' ? kit(uv.getX(i), uv.getY(i)) : kit, joint);
    }
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setAttribute('fanPart', new THREE.Float32BufferAttribute(partsAt, 2));
    geometry.deleteAttribute('normal');
    geometry.deleteAttribute('uv');
    parts.push(geometry);
  });
  const geometry = mergeGeometries(parts);
  parts.forEach(part => part.dispose());
  return geometry;
}

// At racing distance the head spans a few pixels. The open rings join at
// the neck and brim, with no hidden faces or high-poly character skeletons.
function seatedFan(add) {
  const ring = (top, bottom, height) => new THREE.CylinderGeometry(top, bottom, height, 4, 1, true, Math.PI / 4)
    .scale(Math.SQRT2, 1, Math.SQRT2 * .75);
  const flat = (x, z) => new THREE.PlaneGeometry(x, z).rotateX(-Math.PI / 2);
  add(ring(.5, .416, .71), 0, .355, 0, white, 1);
  add(ring(.45, .5, .59), 0, 1.005, 0, FURS[2]);
  add(ellipsoidGeometry(.32, .215, .25, .58, 3), 0, 1, .44, PALETTE.cocoa);
  add(ring(.35, .45, .2), 0, 1.4, 0, white, 1);
  add(flat(.7, .525), 0, 1.5, 0, white, 1);
  add(flat(.82, .33), 0, 1.3, .48, white, 1);
  for (const side of [-1, 1]) {
    add(new THREE.PlaneGeometry(.17, .22).rotateZ(-side * .45), side * .46, 1.33, -.1, FURS[4]);
    add(new THREE.PlaneGeometry(.115, .16), side * .32, 1.12, .37, PALETTE.nightNavy);
    add(flat(.25, .35), side * .25, .075, .44, PALETTE.cocoa);
    // Raised sleeves ending in cream mitts. Their pivots stay at the shoulders.
    add(ellipsoidGeometry(.24, .54, .2, .57, 3), side * .54, .95, .08, white, (_, v) => v < .9 ? 1 : 0, side);
  }
}

function sectionFlag(add) {
  // The fascia is scaled to the section width. Two diagonal cream stripes
  // on the rippling jersey match the trim on the roof's leading edge.
  add(new THREE.BoxGeometry(17.94, 1.16, .23), 0, -.4, 0, white, 1, -2);
  add(new THREE.BoxGeometry(17.94, .14, .26), 0, -.8, 0, white, 0, -2);
  add(new THREE.CylinderGeometry(.085, .14, 5.6, 5), -3, 2.8, 0, white, 0, -2);
  add(new THREE.PlaneGeometry(6, 3.1, 16, 3), 0, 3.87, 0, white, (u, v) => {
    const stripe = u - v * .24;
    return Math.abs(stripe - .26) < .05 || Math.abs(stripe - .44) < .05 ? 0 : 1;
  }, 2);
}

// Only the clock changes each frame. Keep instance transforms static for
// culling, and turn the arms at the shoulders before the seated hop.
class Supporters extends THREE.MeshBasicMaterial {
  constructor() {
    super({ vertexColors: true, side: THREE.DoubleSide });
    this.userData.fanTime = { value: 0 };
  }
  customProgramCacheKey() { return 'stadium-fans'; }
  onBeforeCompile(shader) {
    shader.uniforms.fanTime = this.userData.fanTime;
    shader.vertexShader = `uniform float fanTime;
      attribute vec2 fanPart;
      ${shader.vertexShader}`
      .replace('#include <color_vertex>', `
        #include <color_vertex>
        vColor.rgb = mix(color.rgb, vColor.rgb, fanPart.x);
      `)
      .replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vec3 seat = instanceMatrix[3].xyz;
        if (fanPart.y > 1.5) {
          float u = position.x / 6. + .5;
          float gust = 3.8 * fanTime - u * 6. + seat.x;
          transformed.z += u * (.58 * sin(gust) + .21 * sin(gust * 1.8));
          transformed.y += u * (.22 * cos(gust) - .3 * u);
        } else if (fanPart.y > -1.5) {
          float phase = seat.x * 2.35 + seat.z * 4.1;
          float bounce = sin(5. * fanTime + phase);
          float cheer = smoothstep(.22, 1., cos(fanTime * 2.1 + seat.x * .117 + seat.z * .066 + .12 * bounce));
          if (abs(fanPart.y) > .5) {
            float angle = mix(2.18, .32, cheer) + .22 * bounce * fanPart.y;
            float c = cos(angle), s = sin(angle);
            vec2 pivot = vec2(.56, .08);
            transformed.yz = pivot + mat2(c, s, -s, c) * (position.yz - pivot);
            transformed.x += fanPart.y * .22 * cheer * (position.y - pivot.x);
          }
          transformed.y += .48 * cheer + .055 * (1. + bounce);
        }
      `);
  }
}

export function fillStands(group, T) {
  const root = new THREE.Group(), random = rng(1949), fans = pattern(seatedFan), flags = pattern(sectionFlag);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const material = new Supporters(), dummy = new THREE.Object3D(), color = new THREE.Color();
  const batches = [];
  root.name = 'stadium-supporters';
  group.add(root);
  function batch(stand, geometry, placements, name) {
    const mesh = new THREE.InstancedMesh(geometry, material, placements.length);
    mesh.name = name;
    for (const [i, p] of placements.entries()) {
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.y = p.turn || 0;
      dummy.scale.set(p.width || p.scale, p.scale, p.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, color.set(p.paint));
    }
    mesh.applyMatrix4(stand.matrixWorld);
    mesh.computeBoundingSphere();
    mesh.boundingSphere.radius += 1;
    mesh.userData.dispose = () => mesh.dispose();
    root.add(mesh);
    return mesh;
  }
  let section = 0;
  T.group.getObjectByName('track-environment').traverse(stand => {
    if (!stand.userData.stand) return;
    stand.updateWorldMatrix(true, false);
    const { length, rows } = stand.userData.stand;
    const blocks = Math.round(length / 18), width = length / blocks;
    const banners = [], crowd = [], extras = [];
    for (let i = 0; i < blocks; i++) {
      banners.push({ x: (i + .5) * width - length / 2, y: rows * .85 + 5, z: 2.1 + rows * .125,
        scale: 1, width: width / 18, paint: teams[section++ % teams.length] });
    }
    // Seat centres and seat-top heights from world-landmarks.grandstand.
    for (let row = 0; row < rows; row++) {
      for (let seat = 1; seat < length; seat += 2) {
        const occupancy = random();
        if (occupancy > .93 || seat % 18 === 17) continue;
        const team = banners[Math.floor(seat / width)].paint;
        const paint = random() < .13 ? PALETTE.cream : team;
        const list = row === 0 || occupancy < .4 ? crowd : extras;
        list.push({ x: seat - length / 2, y: 1.375 + row * .85, z: -row * 1.85,
          scale: .88 + random() * .2, turn: (random() - .5) * .62, paint });
      }
    }
    batches.push({ mesh: batch(stand, fans, crowd.concat(extras), 'stadium-fans'), low: crowd.length });
    batch(stand, flags, banners, 'stadium-jerseys');
  });
  root.userData.tick = t => { material.userData.fanTime.value = motion.matches ? 0 : t; };
  root.userData.setMapDetail = detail => {
    for (const { mesh, low } of batches) mesh.count = detail ? mesh.instanceMatrix.count : low;
  };
  root.userData.dispose = () => material.dispose();
}
