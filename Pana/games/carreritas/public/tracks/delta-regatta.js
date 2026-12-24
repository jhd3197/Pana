import { THREE, M, mesh, tube, finish, put, placeOnTrack, rng } from './world-kit.js';
import { hoopCrossing } from '../course-rules.js';
import { toninas } from './delta-toninas.js';
import { prepareRamp } from './stunt-ramp.js';

// A breaking wave that curls into a barrel as the boat crosses its lip.
// The opening is always the same size. Only the trailing foam moves.
function breaker(group,p,y,radius,reduced) {
  const wave = put(group,new THREE.Group(),p.x,p.z,y,p.h);
  wave.name = 'delta-breaker';
  const clock = {value:0}, hit = {value:0};
  const water = new THREE.ShaderMaterial({
    uniforms:{clock,hit, radius:{value:radius}}, side:THREE.DoubleSide, transparent:true, depthWrite:false,
    vertexShader:`
      uniform float clock,hit,radius;
      varying vec2 st;
      void main() {
        st = uv;
        float s = uv.y;
        float a = uv.x * 6.2831853;
        float lobe = sin(a*5. - clock*2. + s*3.) + .34*sin(a*11. + s*5. +clock*3.);
        float t = s*s;
        float r = radius + t*(2.6+lobe*.75) + hit*(.8+1.8*t);
        vec3 v = vec3(cos(a)*r, sin(a)*r, s*(5. + lobe*1.4 + 9.*hit));
        v.y -= t * 1.4;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(v,1.);
      }`,
    fragmentShader:`
      uniform float clock,hit;
      varying vec2 st;
      void main() {
        float a = st.x * 6.2831853;
        float s = st.y;
        float swirl = a*9. + s*7. - clock*3.;
        float wave = .5 + .5*sin(swirl + 1.2*sin(3.*a+clock) + sin(2.*swirl));
        float froth = sin(a*41.+s*12.-clock*4.)*sin(a*17.+s*34.+clock);
        vec3 c = mix(vec3(.002,.092,.45),vec3(.0,.89,.96),wave*.67+.33*(1.-s));
        float rim = 1.-smoothstep(.09,.14,s + .047*froth - .06*wave);
        float tips = smoothstep(.69,.98,s + froth*.15 + wave*.16);
        c = mix(c,vec3(.84,1.,1.),max(rim,tips));
        c += hit*vec3(.46,.33,.09);
        gl_FragColor = vec4(c,(1.-smoothstep(.82,1.,s))*(.94-.2*wave));
        #include <colorspace_fragment>
      }`,
  });
  const shell = new THREE.PlaneGeometry(1,1,112,16);
  // Give picking and visibility tests a hollow barrel as well.
  const { position, uv }=shell.attributes;
  for(let i=0;i<position.count;i++){
    const s=uv.getY(i), a=uv.getX(i)*2*Math.PI, r=radius+2.6*s*s;
    position.setXYZ(i,Math.cos(a)*r,Math.sin(a)*r-1.4*s*s,5*s);
  }
  shell.boundingSphere = new THREE.Sphere(new THREE.Vector3(0,0,7),17);
  const arc = new THREE.Mesh(shell,water);
  wave.add(arc);
  // Bright spray breaks off the wave. Keep it off the boat's sightline.
  const random = rng(571), dots = [], attr = [];
  for(let i=0;i<330;i++) {
    const a = random()*Math.PI*2;
    dots.push(Math.cos(a),Math.sin(a),random());
    attr.push(random(),random());
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(dots,3));
  geo.setAttribute('drift',new THREE.Float32BufferAttribute(attr,2));
  const foam = new THREE.ShaderMaterial({
    uniforms:{clock,hit,radius:{value:radius}}, depthWrite:false,transparent:true,
    vertexShader:`
      uniform float clock,hit,radius;
      attribute vec2 drift;
      varying float fade;
      void main(){
        float t=fract(position.z+clock*(.4+.3*drift.x));
        float r=radius + (.4+2.*drift.y)*t + hit*(.8+3.*drift.x);
        vec3 v=vec3(position.xy*r,t*(6.*drift.x+hit*12.));
        v.y -= t*t*1.9;
        vec4 view=modelViewMatrix*vec4(v,1.);
        gl_Position=projectionMatrix*view;
        gl_PointSize=clamp((80.+75.*drift.y)/max(1.,-view.z),1.5,12.);
        fade=sin(t*3.14159);
      }`,
    fragmentShader:`
      varying float fade;
      void main(){
        gl_FragColor=vec4(.78,1.,1.,fade*(1.-smoothstep(.28,.5,length(gl_PointCoord-.5))));
      }`,
  });
  const spray = new THREE.Points(geo,foam);
  geo.boundingSphere=shell.boundingSphere.clone();
  wave.add(spray);
  let life=0;
  wave.userData.tick = (t,dt=0) => {
    clock.value = reduced.matches ? 0 : t;
    life=Math.max(0,life-dt);
    hit.value=reduced.matches ? 0 : Math.sin(life*Math.PI);
    spray.visible=!reduced.matches;
  };
  wave.userData.dispose=()=>{water.dispose();foam.dispose();};
  return ()=>{life=1;};
}

// Taper the marker floats in toward the takeoff. Outbound floats point
// around the bend toward the return ramp, away from the fishing boats.
function buoyRun(group,T,lip) {
  const dark=M(0x0e425a), pink=M(0xf23f68), gold=M(0xffab14), pearl=M(0xfff3d3);
  const parts=new THREE.Group();
  for(const side of [-1,1]) {
    for(const d of [-48,-37,-26,-15,-4,44,56,68,80,92,104,116]) {
      const p=placeOnTrack(T,lip+d,side*(d<0?10.5-d*.11:11.8));
      if(T.openWater.surfaceAt(p.x,p.z)==null)continue;
      const body=new THREE.Group(), color=side===1?pink:gold;
      body.add(mesh(new THREE.CylinderGeometry(.81,.95,.6,10),dark,0,.19,0),
        mesh(new THREE.CylinderGeometry(.56,.82,.69,10),color,0,.82,0),
        mesh(new THREE.CylinderGeometry(.69,.74,.22,10),pearl,0,.87,0));
      if(d===-15||d===-48||d===56||d===104){
        body.add(tube([0,1,0],[0,5.4,0],.072,dark));
        const sail=new THREE.BufferGeometry();
        sail.setAttribute('position',new THREE.Float32BufferAttribute([0,5.25,0,0,2.75,0,-side*1.85,4.4,0],3));
        sail.computeVertexNormals();
        body.add(mesh(sail,M(color.color.getHex(),{side:THREE.DoubleSide})));
      }
      put(parts,body,p.x,p.z,0,p.h);
    }
  }
  const markers=finish(parts,Infinity);
  markers.name='delta-buoys';
  group.add(markers);
}

export function regatta(group,T) {
  const ramp=T.ramps[0], lip=ramp.s0+ramp.len;
  const p=placeOnTrack(T,lip+17), radius=6, y=6.25;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  prepareRamp(T,{deck:'#03537e',trim:'#f4436a',arrow:'#98fff5',emission:0x053b51,planks:true});
  buoyRun(group,T,lip);
  const breach=toninas(group,p,reduced);
  const flash=breaker(group,p,y,radius,reduced);
  T.boostRings=[{seconds:1.95,crossed:hoopCrossing(p,y,radius),flash}];
  // Trigger on approach, so the dolphins surface before the boat takes
  // off. The player may take a wide line anywhere in the open lagoon.
  const approach=hoopCrossing(placeOnTrack(T,lip-31),1.25,13);
  const previous=T.constrainMotion;
  T.constrainMotion=(c,from)=>{
    previous(c,from);
    if ((c.isPlayer || c.human===2) && c.boat && !c.done && approach(from,c)) breach();
  };
}
