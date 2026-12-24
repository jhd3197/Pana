// A riverside market on either side of the slipway. The canopy starts
// after the vessel has returned to its wheels, keeping the exit in view.
import { THREE, M, box, tube, mesh, put, placeOnTrack, finish, clear } from './world-kit.js';
import { landingShelter, palafitoHouse } from '/engine/models/props/delta.js';
import { fishCrates, fishingNetRack } from '/engine/models/props/coastal.js';

const paint = [0xef5848,0xffb222,0x138e9d,0x00b884,0xf97f97];
const wood = M(0x765037), cream = M(0xffe8b8);

function stall(tint) {
  const booth = landingShelter({width:7,depth:5,deck:.85,height:3.8,color:tint});
  booth.add(box(6.85,.2,1.1,wood,0,2,1.7),box(6.55,1.18,.3,M(tint),0,1.44,1.94));
  for(let i=0;i<12;i++){
    const cloth = box(.58,.09,1.9,i%2?cream:M(tint),i*.58-3.19,3.79,3);
    cloth.rotation.x=.34;
    booth.add(cloth,box(.58,.27,.08,cloth.material,i*.58-3.19,3.36,3.89));
  }
  for(let i=0;i<3;i++)put(booth,fishCrates(),i*2.05-2,1.57,2.1,0,.62);
  return booth;
}

function bunting(root, T, s, row) {
  const p = placeOnTrack(T,s), rope = new THREE.Group();
  for(const side of [-1,1]){
    const a=placeOnTrack(T,s,side*12.65);
    const ground=T.terrainAt(a.x,a.z)-p.y-.5;
    rope.add(tube([side*12.65,ground,0],[side*12.65,12.75,0],.13,wood));
  }
  const at = x=>[x,9.5+.018*x*x,.52*Math.cos(x*.13+row)];
  for(let j=0;j<22;j++){
    const a=at((j-11)*1.15), b=at((j-10)*1.15);
    rope.add(tube(a,b,.045,wood));
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute([
      ...a,...b,a[0]+.73,a[1]-1.5-.2*Math.cos(j),a[2]+.47,
    ],3));
    geo.computeVertexNormals();
    rope.add(mesh(geo,M(paint[(j+row)%5],{side:THREE.DoubleSide})));
  }
  put(root,rope,p.x,p.z,p.y,p.h);
}

export function riverMarket(root,T,ground,occupied) {
  const buildings = new THREE.Group();
  for (const side of [-1,1]) {
    for (let i=0;i<8;i++) {
      const pier=i<2||i%3===0;
      const p=placeOnTrack(T,T.TOTAL*.635+i*16,side*(pier?24:20.5));
      const {x,z}=p, y=ground(x,z);
      if (!clear(T,x,z,4)||y<.45||occupied.some(([a,b,r])=>Math.hypot(a-x,b-z)<r+3)) continue;
      const color=paint[(i+side+1)%5], h=p.h+side*Math.PI/2;
      if (pier) {
        const house=palafitoHouse({color,variant:i});
        // The timber feet extend below all four sloping corners.
        for(const a of [-3.5,3.5]) for(const b of [-4,4]) house.add(box(.24,5,.24,wood,a,-.15,b));
        for(let j=0;j<4;j++) house.add(box(1.84,2.6,.44,wood,0,.49-j*.19,8.39+j*.41));
        put(buildings,house,x,z,y-1.6,h,1.3);
      } else {
        put(buildings,stall(color),x,z,y,h,1.36);
        if (i%2) put(buildings,fishingNetRack(),x+5*Math.cos(h),z-5*Math.sin(h),y,h,1.2);
      }
      occupied.push([x,z,7]);
    }
  }
  for(let i=0;i<5;i++)bunting(buildings,T,T.TOTAL*.66+i*15,i);
  const market=finish(buildings,120);
  market.name='delta-river-market';
  root.add(market);
}
