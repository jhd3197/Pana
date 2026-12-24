// The car jumps through the nose ring of a carved rodeo bull.
import { THREE, M, box, mesh, tube, finish, put, rng } from './world-kit.js';

const ink = M(0x28152a), leather = M(0x632b22), cedar = M(0xb9471f), honey = M(0xf98729);
const teal = M(0x007677), jade = M(0x1bdbaf), red = M(0xe73729), ivory = M(0xffedb2);
const brass = M(0xffac16, { metalness: .28, roughness: .36 });

// Both axes of the cross-section follow the bend. Adjacent bands share
// their end profile, even where the tip turns almost vertical.
function horn(head, side) {
  // x, height above the nose, depth, local radius, paint on the next band
  const bands = [
    [6, 7, 2.8, 2.1, ink], [8.2, 7.4, 2.4, 2.12, brass],
    [8.66, 7.44, 2.3, 2.1, teal], [9.66, 7.58, 2.1, 1.96, brass],
    [10, 7.64, 2, 1.92, honey], [10.6, 7.74, 1.84, 1.69, ivory],
    [12.9, 8.25, 1, 1.42, ivory], [14.7, 9.3, .2, 1.14, ivory],
    [16, 11, -.32, .83, ivory], [16.64, 12.76, -.52, .5, honey],
    [16.74, 13.3, -.6, .4, ink], [16.8, 15.5, -.77, .015],
  ];
  const centers = bands.map(([x,y,z]) => new THREE.Vector3(side*x,y,z));
  const rings = centers.map((p,i) => {
    const forward = centers[Math.min(i+1, centers.length-1)].clone().sub(centers[Math.max(0,i-1)]).normalize();
    const u = new THREE.Vector3(-forward.y,forward.x,0).normalize();
    const v = new THREE.Vector3().crossVectors(forward,u), r = bands[i][3];
    return Array.from({length:12}, (_,j) => {
      const a = j * Math.PI/6;
      return p.clone().addScaledVector(u, r*Math.cos(a)).addScaledVector(v, r*Math.sin(a));
    });
  });
  for (let i=1; i<rings.length; i++) {
    const geo = new THREE.BufferGeometry().setFromPoints([...rings[i-1], ...rings[i]]);
    const indices = [];
    for (let j=0; j<12; j++) {
      const k = (j+1)%12;
      indices.push(j,k,j+12,k,k+12,j+12);
    }
    geo.setIndex(indices);
    geo.computeVertexNormals();
    head.add(mesh(geo,bands[i-1][4]));
  }
}

function carving(lamp) {
  const head = new THREE.Group();
  // Each piece is cut from a separate slab. The negative Z face looks
  // back along the ramp, toward the approaching driver.
  function slab(paint, outline, z, depth, bevel=.12, side=1) {
    const shape = new THREE.Shape(outline.map(([x,y]) => new THREE.Vector2(x*side,y)));
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1,
    });
    head.add(mesh(geo,paint,0,0,z));
  }
  function oval(paint, x,y,z, w,h,d, tilt=0) {
    const part = mesh(new THREE.SphereGeometry(1,14,8),paint,x,y,z);
    part.scale.set(w,h,d);
    part.rotation.z = tilt;
    head.add(part);
  }
  slab(leather, [[-4,.2],[-8.1,2.6],[-8.8,6.9],[-6.6,9.1],[-3,10.1],[3,10.1],
    [6.6,9.1],[8.8,6.9],[8.1,2.6],[4,.2]], 1.45,4.5,.36);
  slab(cedar, [[-4,.35],[-7.4,2.9],[-7.9,7],[-4.6,9.2],[4.6,9.2],[7.9,7],[7.4,2.9],[4,.35]], .9,.74,.23);
  slab(ivory, [[-1,2.1],[-1.1,5.1],[-3.2,8.9],[0,8],[3.2,8.9],[1.1,5.1],[1,2.1]], .65,.25);
  slab(teal, [[-2,8],[0,10.32],[2,8],[0,5.8]], .42,.62);
  slab(brass, [[-1.05,8],[0,9.43],[1.05,8],[0,6.59]], .2,.25);
  head.add(mesh(new THREE.OctahedronGeometry(.61),jade,0,8,.05));
  // A broad, bevelled muzzle overlaps the top of the brass ring.
  slab(ink, [[-4.35,.28],[-5.19,1.61],[-4.2,3.22],[-1,3.6],[1,3.6],[4.2,3.22],
    [5.19,1.61],[4.35,.28],[2,-.25],[-2,-.25]], -.28,2.4,.19);
  slab(honey, [[-4.13,.51],[-4.77,1.63],[-3.98,2.88],[-1,3.28],[1,3.28],[3.98,2.88],
    [4.77,1.63],[4.13,.51],[2,.01],[-2,.01]], -.64,.48,.18);
  for (const side of [-1,1]) {
    horn(head,side);
    // Long ears and hinged brass tags below the horns.
    slab(leather, [[7,4.85],[10,5.9],[14.12,5.55],[12,3.46],[9.88,3.12],[7,4]], 1.42,1,.2,side);
    slab(red, [[8.3,4.55],[10.25,5.45],[13,5.22],[11.4,3.92],[9.9,3.7]], 1.16,.29,.1,side);
    slab(brass, [[10.2,3],[10.9,3.93],[11.6,3],[11.6,1.97],[10.2,1.97]], .91,.28,.08,side);
    oval(ink,side*10.9,3.36,.81,.15,.15,.15);
    // Deep eye sockets, bright irises and overhanging brows.
    oval(ink,side*4.68,4.97,.33,2.43,1.86,.69,side*.27);
    oval(lamp,side*4.54,4.97,-.12,1.89,1.37,.53,side*.27);
    oval(ink,side*4.12,4.96,-.46,.88,1.02,.38);
    oval(ivory,side*3.82,5.21,-.79,.27,.27,.15);
    slab(ink, [[1.6,5.25],[2.45,6.85],[7.11,8.04],[7.71,7.13],[4.14,5.42]], -.66,1.7,.13,side);
    slab(honey, [[2.05,5.88],[2.72,6.64],[6.97,7.74],[7.18,7.36]], -.86,.2,.05,side);
    oval(brass,side*6.6,7.35,-.91,.21,.21,.15);
    oval(cedar,side*2.51,1.7,-.8,1.37,.87,.18,-side*.34);
    oval(ink,side*2.51,1.79,-.95,1.12,.68,.23,-side*.34);
    slab(teal, [[5.13,1.38],[7.87,3],[7.93,3.93],[5.38,2.54]], .21,1.4,.09,side);
    for (let j=0; j<3; j++) oval(brass,side*(5.92+.7*j),2.31+.42*j,.08,.14,.14,.1);
  }
  return head;
}

function supports(parts,T,p,y,sill) {
  for (const side of [-1,1]) {
    const x = side*(T.HW+4.5), z = 4.5;
    const c = Math.cos(p.h), s = Math.sin(p.h);
    const bottom = T.terrainAt(p.x+x*c+z*s,p.z-x*s+z*c)-y-.8;
    const top = sill+4.3;
    parts.add(box(2.35,top-bottom,2.6,leather,x,(top+bottom)/2,z),
      box(1.93,top-bottom,2.66,cedar,x,(top+bottom)/2,z),
      box(2.84,3,3.14,ink,x,bottom+1.5,z),
      box(2.6,1.2,3,brass,x,top-.6,z),
      tube([x,sill-3,z],[side*6.5,sill+3.8,z],1,leather));
    for (const h of [top-3.3,top-6.5,p.y-y+1.16]) {
      parts.add(box(2.73,1.17,3,teal,x,h,z),box(2.84,.21,3.11,brass,x,h+.46,z));
      for (const dx of [-.88,.88]) parts.add(mesh(new THREE.OctahedronGeometry(.29),brass,x+dx,h-.1,z-1.5));
    }
  }
}

// Only the top of the nose ring is solid. A loop of light closes the
// target while the road underneath stays clear for a low pass.
function lightLoop(root,radius) {
  const points = [];
  for (let i=0; i<144; i++) {
    const a = i*Math.PI/72;
    points.push(radius*Math.cos(a),radius*Math.sin(a),-.74);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(points,3));
  const mat = new THREE.ShaderMaterial({
    transparent:true, depthWrite:false, uniforms:{ hit:{ value:0 } },
    vertexShader:`
      varying float strength;
      void main(){
        vec4 v = modelViewMatrix * vec4(position,1.);
        float size = 515./max(1.,-v.z);
        gl_PointSize = clamp(size,1.,126.);
        strength = min(1.,size*.4);
        gl_Position = projectionMatrix*v;
      }`,
    fragmentShader:`
      uniform float hit;
      varying float strength;
      void main(){
        float d = 2.*length(gl_PointCoord-.5);
        vec3 hue = mix(vec3(1.,.28,.01),vec3(.01,.82,1.),hit);
        vec3 c = mix(hue,vec3(1.),1.-smoothstep(.05,.28,d));
        float alpha = 1.-smoothstep(.08,.36,d)+.47*pow(max(0.,1.-d),2.);
        gl_FragColor = vec4(c,min(1.,alpha)*strength);
        #include <colorspace_fragment>
      }`,
  });
  const loop = new THREE.Points(geo,mat);
  loop.name = 'llanos-nose-ring';
  loop.userData.dispose = () => mat.dispose();
  root.add(loop);
  return mat.uniforms.hit;
}

// Two jets of streamers run alongside the car, keeping the landing clear.
function streamers(root,radius) {
  const random = rng(114), dummy = new THREE.Object3D();
  const mat = new THREE.MeshBasicMaterial({ side:THREE.DoubleSide });
  const jets = new THREE.InstancedMesh(new THREE.PlaneGeometry(),mat,116);
  const colors = [0x00f6bf,0xff4230,0xffe32b,0xfffaf0,0x27cfff].map(c=>new THREE.Color(c));
  const seeds = Array.from({length:jets.count}, (_,i)=>{
    jets.setColorAt(i,colors[i%colors.length]);
    return [i%2?1:-1,random()*12-4,random()*21-11,random()*24+26,random()*9+7];
  });
  jets.visible=false;
  jets.frustumCulled=false;
  jets.userData.dispose=()=>{jets.dispose();mat.dispose();};
  root.add(jets);
  return t=>{
    jets.visible=t<1;
    if (!jets.visible) return;
    seeds.forEach(([side,vx,vy,vz,spin],i)=>{
      dummy.position.set(side*(radius+vx*t),vy*t-7*t*t,vz*t);
      dummy.rotation.set(t*spin+i,side*spin*t,spin*t);
      dummy.scale.set(.21*(1-t*t),(.72+i%3*.22)*(1-t*t),1);
      dummy.updateMatrix();
      jets.setMatrixAt(i,dummy.matrix);
    });
    jets.instanceMatrix.needsUpdate=true;
  };
}

export function bullGate(group,T,p,y,radius,reduced) {
  const root = put(group,new THREE.Group(),p.x,p.z,y,p.h);
  root.name='llanos-bull';
  const lamp = new THREE.MeshBasicMaterial({color:0xffdb3b,toneMapped:false});
  const parts = new THREE.Group(), head = carving(lamp), sill = radius+.62;
  head.position.y = sill;
  parts.add(head);
  supports(parts,T,p,y,sill);
  for (const [r,width,z,paint] of [[sill,.6,0,leather],[sill,.47,-.23,brass],[sill,.09,-.69,lamp]]) {
    const rim = mesh(new THREE.TorusGeometry(r,width,10,52,Math.PI),paint,0,0,z);
    parts.add(rim);
  }
  for (const side of [-1,1]) {
    const x = side*sill;
    parts.add(mesh(new THREE.CylinderGeometry(.79,.8,.74,12),brass,x,.07,-.13),
      mesh(new THREE.CylinderGeometry(.82,.82,.26,12),teal,x,-.17,-.13));
  }
  root.add(finish(parts,Infinity));
  const hit = lightLoop(root,radius), burst = streamers(root,radius);
  let elapsed=1;
  root.userData.tick = (_time,dt=0)=>{
    if (elapsed===1) return;
    elapsed = Math.min(1,elapsed+dt);
    hit.value = 1-THREE.MathUtils.smoothstep(elapsed,.34,.74);
    lamp.color.set(hit.value>.5?0x62fff2:0xffdb3b);
    burst(reduced.matches?1:elapsed);
  };
  root.userData.dispose=()=>lamp.dispose();
  return function flash(){ elapsed=0; };
}
