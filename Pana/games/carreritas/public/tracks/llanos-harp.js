// The two sides of the caño crossing are a pair of long, open llanera harps.
import { THREE, M, box, mesh, tube, put, finish, placeOnTrack, rng } from './world-kit.js';

const walnut = M(0x63271b), cedar = M(0xc7521c), honey = M(0xff9634), teal = M(0x007978);
const gold = M(0xffc437), shadow = M(0x331c27), red = M(0xdb3323), cream = M(0xffedb0);
const wave = t => .5+.5*Math.cos(t*Math.PI*2);
const neck = t => 16.9 + 4.4*wave(.05+1.37*t) + 1.7*(1-t);
const soundboard = t => 1.72 + (neck(1)-1.72)*t**1.85;

function curve(parts,points,radius,paint) {
  const line = new THREE.CatmullRomCurve3(points);
  parts.add(mesh(new THREE.TubeGeometry(line,points.length*2,radius,8),paint));
}

// A smaller open harp hangs in profile from the first arch. Its undulating
// crown and sloping sound box frame the staggered ends of the strings.
function emblem() {
  const body = new THREE.Group();
  function carve(outline, z, paint) {
    const shape = new THREE.Shape(outline.map(([x,y])=>new THREE.Vector2(x,y)));
    body.add(mesh(new THREE.ExtrudeGeometry(shape,{
      depth:.66, bevelSize:.075, bevelThickness:.07, bevelSegments:1,
    }),paint,0,0,z));
  }
  function cap(t) { return 5.66+.68*wave(.14+t*1.43)+.91*(1-t); }
  const row = Array.from({length:25},(_,i)=>[-3.26+6.52*i/24,cap(i/24)]);
  carve(row.concat(row.slice().reverse().map(([x,y])=>[x,y+.84])), -.43, walnut);
  curve(body,row.map(([x,y])=>new THREE.Vector3(x,y+.45,-.56)),.17,gold);
  carve([[-3.4,.3],[-3.18,6.94],[-2.6,6.6],[-2.61,1]],-.44,cedar);
  body.add(tube([-3,.36,-.56],[-2.89,6.9,-.56],.14,gold));
  carve([[-3.7,0],[-1.83,0],[3.7,6.17],[3.18,6.68],[-3.7,1.22]],-.56,honey);
  body.add(tube([-3.48,1.2,-.66],[3.4,6.59,-.66],.12,cream),
    box(2.42,.35,1.14,walnut,-2.8,.1,0));
  for (let i=1; i<21; i++) {
    const t=i/23, x=-2.7+t*5.66;
    body.add(tube([x,1.5+t*4.43,0],[x,cap((x+3.26)/6.52)+.1,0],.058,i%6?gold:red));
  }
  for (let i=0;i<4;i++) {
    const disc = mesh(new THREE.CylinderGeometry(.34-.046*i,.34-.046*i,.13,14),shadow,
      -2.46+1.33*i,.79+1.23*i,-.66);
    disc.rotation.x=Math.PI/2;
    body.add(disc);
  }
  return body;
}

// The five arches grow from the tuning rails. Bulbs hang below the two
// bands of inlaid wood, leaving the gaps between arches open to the sky.
function arch(parts,p,span,t,light) {
  const root = put(parts,new THREE.Group(),p.x,p.z,p.y,p.h);
  const h = neck(t);
  const crown = x=> h+2.07*(1-(x/span)**2)+.57*Math.cos(x*.47);
  const steps = Array.from({length:21},(_,i)=>span*(i/10-1));
  for (const [y,z,r,paint] of [[0,0,.68,walnut],[.06,-.4,.41,teal],[.49,-.49,.107,gold],[-.45,-.48,.12,honey]]) {
    curve(root,steps.map(x=>new THREE.Vector3(x,crown(x)+y,z)),r,paint);
  }
  for (const x of steps) {
    const y = crown(x)-.82;
    root.add(mesh(new THREE.OctahedronGeometry(.29),cream,x,y,0));
    light(p.x+x*Math.cos(p.h),p.y+y,p.z-x*Math.sin(p.h),2.4);
  }
  for (const side of [-1,1]) {
    const x = side*span;
    root.add(tube([x,h,0],[x,h+1.81,0],.38,teal),
      mesh(new THREE.OctahedronGeometry(.76),gold,x,h+2.1,0));
    if (!t) root.add(tube([side*3,21,0],[side*3,crown(3),0],.115,gold));
  }
  if (!t) put(root,emblem(),0,0,15.02);
}

function flank(parts,at,T,side,span,chord,light) {
  const off = side*span;
  const row = Array.from({length:33},(_,i)=>i/32);
  const line = (profile,dy,dx,r,paint)=>curve(parts,row.map(t=>{
    const p = at(t,off-side*dx);
    return new THREE.Vector3(p.x,p.y+profile(t)+dy,p.z);
  }),r,paint);
  // The broad sound box rises to meet the neck near the far shore.
  line(soundboard,-1.1,0,1.09,walnut);
  line(soundboard,-.7,.27,.88,cedar);
  line(soundboard,-1.2,1.01,.14,gold);
  line(soundboard,-.07,.59,.16,honey);
  line(neck,0,0,.84,walnut);
  line(neck,0,.53,.51,honey);
  line(neck,.48,.75,.17,gold);
  line(neck,-.42,.73,.19,teal);
  for (let i=0;i<=4;i++) {
    const t=i/4, p=at(t,off), ground=T.terrainAt(p.x,p.z)-p.y-.83, h=neck(t);
    const post = put(parts,new THREE.Group(),p.x,p.z,p.y,p.h);
    post.add(box(1.52,h-ground,1.49,walnut,0,(h+ground)/2,0),
      box(1.21,h-ground,1.54,cedar,0,(h+ground)/2,0),
      box(2.58,2.8,2.6,shadow,0,ground+1.4,0));
    for (const y of [1.24,h-2.27]) {
      post.add(box(1.86,1.55,1.86,teal,0,y,0),
        box(2,.21,2,gold,0,y-.73,0),box(2,.21,2,gold,0,y+.73,0),
        mesh(new THREE.OctahedronGeometry(.48),gold,0,y,-.98));
    }
  }
  for (let i=0;i<32;i++) {
    const t=(i+.5)/32, p=at(t,off), lo=soundboard(t), hi=neck(t);
    chord(p,lo,hi,t,i);
    const peg=at(t,off-side*.96);
    parts.add(mesh(new THREE.OctahedronGeometry(.29),i%7?cream:red,peg.x,p.y+hi,peg.z));
    light(p.x,p.y+lo+.33,p.z,2.9,t);
    light(peg.x,p.y+hi,peg.z,1.9,t);
    if (i%4===1) {
      const q = at(t,off-side*1.09);
      const rosette = put(parts,new THREE.Group(),q.x,q.z,q.y+lo-.6,q.h);
      const hole = mesh(new THREE.CylinderGeometry(.46,.46,.21,16),shadow);
      const rim = mesh(new THREE.TorusGeometry(.47,.09,6,16),gold);
      hole.rotation.z=rim.rotation.y=Math.PI/2;
      rosette.add(hole,rim);
    }
  }
}

// One instanced string per tuning peg. Passing the bridge sends a moving
// highlight along both harps and sets the individual strings vibrating.
function strings(root,pulse) {
  const geo=new THREE.CylinderGeometry(.083,.083,1,6,8,true);
  const values=new THREE.InstancedBufferAttribute(new Float32Array(64*2),2);
  geo.setAttribute('key',values);
  const mat=new THREE.ShaderMaterial({
    uniforms:{pulse},
    vertexShader:`
      uniform vec2 pulse;
      attribute vec2 key;
      varying vec3 tint;
      void main(){
        vec2 offsets = pulse-key.x;
        float gap = abs(offsets.x)<abs(offsets.y)?offsets.x:offsets.y;
        float hit = 1.-smoothstep(.02,.22,abs(gap));
        vec3 v = position;
        v.xz *= 1.+1.4*hit;
        v.x += .16*hit*cos(position.y*3.14159)*sin(89.*gap);
        vec3 base = mix(vec3(1.,.6,.045),vec3(1.,.12,.03),key.y);
        tint = mix(base,vec3(.38,1.,.97),hit);
        gl_Position = projectionMatrix*modelViewMatrix*instanceMatrix*vec4(v,1.);
      }`,
    fragmentShader:`
      varying vec3 tint;
      void main(){
        gl_FragColor = vec4(tint,1.);
        #include <colorspace_fragment>
      }`,
  });
  const notes = new THREE.InstancedMesh(geo,mat,64);
  notes.name='llanos-harp-strings';
  notes.userData.dispose=()=>{notes.dispose();mat.dispose();};
  root.add(notes);
  const pin = new THREE.Object3D();
  let n=0;
  return (p,lo,hi,t,i)=>{
    pin.position.set(p.x,p.y+(hi+lo)/2,p.z);
    pin.scale.y=hi-lo;
    pin.updateMatrix();
    notes.setMatrixAt(n,pin.matrix);
    values.setXY(n++,t,i%7===0?1:0);
  };
}

// The same point field handles the bridge bulbs and drifting fireflies.
function lights(root,pulse,time,at) {
  const xyz=[],data=[],random=rng(627);
  const add = (x,y,z,size,t=-10,phase=0)=>{xyz.push(x,y,z);data.push(size,t,phase);};
  for (let i=0;i<166;i++) {
    const t=random(), p=at(t,(i%2?1:-1)*(12.6+random()*5.2));
    add(p.x,p.y+random()*9+.97,p.z,1+random()*1.38,t,.3+i*2.4);
  }
  function build() {
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
    geo.setAttribute('seed',new THREE.Float32BufferAttribute(data,3));
    const mat=new THREE.ShaderMaterial({
      uniforms:{pulse,time}, transparent:true, depthWrite:false,
      blending:THREE.AdditiveBlending,
      vertexShader:`
        uniform vec2 pulse;
        uniform float time;
        attribute vec3 seed;
        varying vec3 tint;
        void main() {
          vec2 d = abs(pulse-seed.y);
          float wave=1.-smoothstep(.05,.25,min(d.x,d.y));
          vec3 p=position;
          float k=seed.x;
          if (seed.z>0.) {
            float a=time*1.4+seed.z;
            p+=vec3(.61*sin(a),.73*cos(a*.8),.5*sin(a*1.3));
            k*=.75+.36*sin(a*2.3);
          }
          vec4 v=modelViewMatrix*vec4(p,1.);
          float size=k*470./max(1.,-v.z);
          gl_PointSize=clamp(size*(1.+wave*.84),1.,104.);
          tint=mix(vec3(1.,.56,.07),vec3(.29,1.,.84),wave)*min(1.,size*.33);
          gl_Position=projectionMatrix*v;
        }`,
      fragmentShader:`
        varying vec3 tint;
        void main(){
          float d=2.*length(gl_PointCoord-.5);
          float a=1.-smoothstep(.025,.17,d)+.52*pow(max(0.,1.-d),2.);
          gl_FragColor=vec4(tint,a);
          #include <colorspace_fragment>
        }`,
    });
    const bulbs=new THREE.Points(geo,mat);
    bulbs.userData.dispose=()=>mat.dispose();
    root.add(bulbs);
  }
  return {add,build};
}

export function harpBridge(group,T,reduced) {
  const root = new THREE.Group(), parts = new THREE.Group();
  root.name='llanos-harp';
  const start=.60*T.TOTAL, length=.027*T.TOTAL, span=T.HW+4.55;
  const at=(t,off=0)=>placeOnTrack(T,start+t*length,off);
  const pulse={value:new THREE.Vector2(-2,-2)}, time={value:0}, middle=at(.5);
  const chord=strings(root,pulse), bulbs=lights(root,pulse,time,at);
  for (const side of [-1,1]) flank(parts,at,T,side,span,chord,bulbs.add);
  for (let i=0;i<=4;i++) arch(parts,at(i/4),span,i/4,bulbs.add);
  bulbs.build();
  root.add(finish(parts,Infinity));
  group.add(root);
  // Read each local driver's progress separately for split screen.
  // Lead the car so lit strings stay visible from the follow camera.
  const previous=T.constrainMotion;
  T.constrainMotion=(car,from)=>{
    previous?.(car,from);
    if (!(car.isPlayer || car.human===2)) return;
    const near = Math.abs(car.x-middle.x)<90 && Math.abs(car.z-middle.z)<90;
    const progress = near && !reduced.matches ? (T.paramOf(car.x,car.z)-start+18)/length : -2;
    pulse.value.setComponent(car.human===2?1:0,progress);
  };
  root.userData.tick=t=>{
    time.value=reduced.matches?0:t;
    if (reduced.matches) pulse.value.setScalar(-2);
  };
}
