import { THREE, M, box, mesh, tube, finish, placeOnTrack, put } from './world-kit.js';
import { bullGate } from './llanos-bull.js';
import { harpBridge } from './llanos-harp.js';
import { prepareRamp } from './stunt-ramp.js';
import { hoopCrossing } from '../course-rules.js';

// Tall festival standards taper into race flags along both paddocks.
// Put the foot of each standard below the low side of the embankment.
function pennants(group, T, lip) {
  const red = M(0xd93a20), teal = M(0x007777), gold = M(0xffb10e);
  const oak = M(0x713b26), white = M(0xfff1c4), ink = M(0x202538);
  const parts = new THREE.Group();
  for (const [start, count, step] of [[lip-98, 6, 14], [lip+60, 4, 15], [T.TOTAL*.53, 5, 16], [T.TOTAL*.928, 4, 16]]) {
    for (let i = 0; i < count; i++) for (const side of [-1,1]) {
      const p = placeOnTrack(T, start + i*step, side * 13.25);
      const post = new THREE.Group(), x = -side;
      const localGround = T.terrainAt(p.x, p.z) - p.y - .55;
      const high = 6.35 + i * .48;
      post.add(tube([0,localGround,0],[0,high,0],.135,oak),
        tube([0,high-.15,0],[x*2.65,high-.15,0],.09,gold),
        mesh(new THREE.OctahedronGeometry(.41),gold,0,high+.23,0));
      post.add(box(2.16,4,.075,i%2?teal:red,x*1.29,high-2.24,0));
      for (let j=0; j<2; j++) for (let k=0; k<4; k++) {
        post.add(box(.54,.54,.1,(j+k)%2?white:ink,x*(.48+k*.54),high-3.98+j*.54,0));
      }
      for (const d of [-1,1]) {
        const chevron = box(1.11,.31,.12,gold,x*1.29+d*.43,high-1.69,0);
        chevron.rotation.z = -.67*d;
        post.add(chevron);
      }
      put(parts,post,p.x,p.z,p.y,p.h);
    }
  }
  const poleGroup=finish(parts,150);
  poleGroup.name='llanos-rodeo-flags';
  group.add(poleGroup);
}

export function rodeo(group,T) {
  const ramp = T.ramps[0], lip = ramp.s0 + ramp.len;
  const p = placeOnTrack(T, lip + 19), y = p.y + 7.7, radius = 6.1;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  prepareRamp(T,{deck:'#8c4826',trim:'#d73313',arrow:'#fff37d',emission:0x46210a,planks:true});
  pennants(group,T,lip);
  harpBridge(group,T,reduced);
  T.boostRings = [{
    seconds:2.05, crossed:hoopCrossing(p,y,radius),
    flash:bullGate(group,T,p,y,radius,reduced),
  }];
}
