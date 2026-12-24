import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { disposeModel } from '/engine/models/props/game-table.js';
import { SHOPS } from './rebusque-definitions.js';
import { groundHeight, createLandscape } from './rebusque-landscape.js';

// Metres, Y up; all geometry and label textures belong to the returned model.
function kit(root) {
  const materials = new Map();
  function material(color) {
    if (!materials.has(color)) materials.set(color, new THREE.MeshStandardMaterial({ color: new THREE.Color(color).multiplyScalar(.72), roughness: .83, envMapIntensity: .3 }));
    return materials.get(color);
  }
  function mesh(geometry, color, x, y, z) {
    const m = new THREE.Mesh(geometry, material(color)); m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true; root.add(m); return m;
  }
  return {
    box: (w,h,d,c,x,y,z) => mesh(new THREE.BoxGeometry(w,h,d),c,x,y,z),
    soft: (w,h,d,c,x,y,z) => mesh(new RoundedBoxGeometry(w,h,d,2,.035),c,x,y,z),
    cylinder: (r,h,c,x,y,z) => mesh(new THREE.CylinderGeometry(r,r,h,20),c,x,y,z),
    ball: (r,c,x,y,z) => mesh(new THREE.IcosahedronGeometry(r,1),c,x,y,z),
  };
}
function label(root, text, width, x, y, z, flat = false, background = '#fff0cf', ink = '#344c47') {
  const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 128;
  const ctx = canvas.getContext('2d'); ctx.fillStyle = background; ctx.fillRect(0,0,512,128);
  ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 44px sans-serif'; ctx.fillText(text,256,66,478);
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(width,width/4),new THREE.MeshBasicMaterial({map}));
  m.position.set(x,y,z); if (flat) m.rotation.x = -Math.PI/2; root.add(m);
}
function tree(k,x,z,scale=1) {
  const ground=groundHeight(x,z);
  k.cylinder(.055*scale,.65*scale,'#856143',x,ground+.325*scale,z);
  for (const [dx,dy,dz,r] of [[0,.9,0,.33],[-.19,.77,.03,.24],[.18,.82,.04,.26]])
    k.ball(r*scale,'#6e9468',x+dx*scale,ground+dy*scale,z+dz*scale);
  k.cylinder(.3*scale,.07,'#d3b785',x,ground+.01,z);
}
function planter(k,x,y,z) {
  k.cylinder(.085,.14,'#b96e50',x,y,z); k.ball(.11,'#72966c',x,y+.13,z);
}

export function createRebusqueShop({shop='arepera',level=1}={}) {
  const index = SHOPS.findIndex(s=>s[0]===shop);
  if(index<0 || ![1,2,3].includes(level)) throw new Error('Invalid Rebusque preview options');
  const [,name,color]=SHOPS[index], root=new THREE.Group(), k=kit(root);
  root.name=name; root.userData.shop=shop; root.userData.level=level;
  const h=level===3?1.15:.88;
  k.soft(1.18,.08,1.06,'#dbccb0',0,.04,0);
  k.soft(1.04,h,.82,color,0,.08+h/2,-.05);
  k.box(1.1,.09,.9,'#f6e4bd',0,h+.1,-.05);
  k.box(.26,.52,.035,'#345b5a',-.27,.34,.375);
  k.box(.43,.34,.035,'#335559',.17,.42,.375);
  k.box(.025,.34,.035,'#f5e6c7',.17,.42,.4);
  k.box(.46,.035,.08,'#f5e6c7',.17,.24,.42);
  k.cylinder(.025,.035,'#d9b667',-.19,.34,.41).rotation.x=Math.PI/2;
  label(root,name,.94,0,.77,.37);
  if(level>=2) {
    for(let i=0;i<8;i++) {
      const awning=k.box(.125,.045,.38,i%2?'#f9e9c8':color,-.4375+i*.125,.65,.52);
      awning.rotation.x=.16;
      k.box(.125,.1,.035,i%2?'#f9e9c8':color,-.4375+i*.125,.57,.7);
    }
    planter(k,-.44,.16,.43); planter(k,.44,.16,.43);
  }
  if(level===3) {
    for(const x of [-.27,.27]) {
      k.box(.27,.2,.03,'#365a5b',x,.99,.38);
      k.box(.31,.035,.13,'#f4dfb6',x,.9,.42);
    }
    for(let i=0;i<7;i++) k.ball(.025,i%2?'#e4ad56':'#f7e4a3',-.45+i*.15,.84,.42);
    k.box(.68,.08,.5,'#bb7052',0,h+.18,-.12);
    label(root,'REBUSQUE',.55,0,h+.225,-.12,true);
  }
  // Distinct shop silhouettes and window displays, even at the first stage.
  if(index===0||index===1) for(let i=0;i<3;i++) k.ball(.065,'#e9bb70',.04+i*.12,.32,.44).scale.y=.5;
  if(index===2) { k.cylinder(.06,.15,'#d7aa76',.18,.35,.46); k.ball(.09,'#e6a6b3',.18,.47,.46); }
  if(index===3||index===8) for(let i=0;i<3;i++) k.box(.12,.12,.12,['#cf9561','#abc083','#e5c582'][i],i*.13,.3,.45);
  if(index===4) for(let i=0;i<3;i++) { planter(k,i*.16-.05,.3,.47); k.ball(.06,'#de8d9b',i*.16-.05,.51,.47); }
  if(index===5) for(let i=0;i<3;i++) k.box(.09,.21,.04,['#db9a79','#b5c49e','#ecd9b3'][i],i*.14,.43,.41);
  if(index===6) for(let i=0;i<6;i++) k.cylinder(.04,.05,i%2?'#e0e8df':'#b8584c',-.46,.36+i*.05,.43);
  if(index===7) { const tire=k.cylinder(.14,.09,'#394546',.24,.22,.54); tire.rotation.x=Math.PI/2; }
  if(index===9) { k.cylinder(.12,.04,'#a17651',.26,.31,.61); k.cylinder(.025,.22,'#435652',.26,.18,.61); }
  if(index===10) { k.box(.2,.32,.16,'#625a82',.18,.28,.45); k.box(.14,.11,.02,'#a9d9cf',.18,.34,.54); }
  if(index===11) { label(root,'CINE',.75,0,h+.2,.43,false,'#823e40','#ffe2a0'); k.box(.76,.22,.08,'#823e40',0,h+.2,.38); }
  root.userData.dispose=()=>disposeModel(root);
  return root;
}

export function createRebusqueBoard({level=2}={}) {
  if(![1,2,3].includes(level)) throw new Error('Invalid Rebusque preview stage');
  const root=new THREE.Group(), k=kit(root); root.name='Rebusque · La Cuadra';
  k.soft(14.4,.32,14.4,'#795c43',0,0,0);
  k.soft(14.25,.12,14.25,'#d5c196',0,.2,0);
  const landscapeTick=createLandscape(root,k),flags=[];
  // Twenty-four legible stations around four streets; the center is a diorama.
  const spaces=[]; let shopIndex=0;
  for(let side=0;side<4;side++) for(let n=0;n<6;n++) {
    const angle=side*Math.PI/2, local=new THREE.Vector3(-4.8+n*1.6,0,4.8).applyAxisAngle(new THREE.Vector3(0,1,0),angle);
    const id=side*6+n, business=n===1||n===3||n===4;
    const type=business?'business':n===0?'crossroads':n===2?'event':'location';
    // Horizontal lots sit above their highest terrain corner, never in the slope.
    const y=Math.max(...[-.75,.75].flatMap(dx=>[-.7,.7].map(dz=>groundHeight(local.x+dx,local.z+dz))))+.09;
    k.box(1.5,y-.3,1.4,'#b8a184',local.x,.3+(y-.3)/2,local.z).rotation.y=angle;
    const tile=k.soft(1.5,.055,1.4,business?'#f5e4bf':type==='event'?'#d6b97c':type==='location'?'#91b6aa':'#a5a394',local.x,y,local.z);
    tile.rotation.y=angle; tile.name=`space-${id}`; tile.userData.space={id,type}; spaces.push({id,type});
    if(business) {
      const shop=createRebusqueShop({shop:SHOPS[shopIndex++][0],level});
      shop.position.set(local.x,y+.035,local.z); shop.rotation.y=angle+Math.PI; root.add(shop);
    } else {
      const holder=new THREE.Group(); holder.position.set(local.x,y+.04,local.z); holder.rotation.y=angle; root.add(holder);
      label(holder,type==='event'?'SUCESO':type==='crossroads'?'CRUCE':['PLAZA','MERCADO','COOPERATIVA','ALCALDÍA'][side],1.05,0,.01,0,true);
    }
  }
  k.cylinder(1.45,.24,'#f0ddba',0,.46,.3);
  k.cylinder(.62,.16,'#b6ad91',0,.65,.3);
  k.cylinder(.53,.035,'#77aaa8',0,.745,.3);
  k.cylinder(.17,.35,'#d7c9a8',0,.87,.3);
  k.cylinder(.36,.07,'#ece0bf',0,1.07,.3);
  k.cylinder(.3,.02,'#84b8b5',0,1.115,.3);
  for(const [x,z,s] of [[-5.9,-2,1.7],[-5.9,1,1.4],[-5.9,3,1.6],[5.9,-3,1.4],[5.9,2.7,1.7],[-2,3,1.3],[-3.1,1,1.4],[1.5,-2.7,1.5],[3.6,-2.5,1.3],[-.8,-5.9,1.6],[2.3,-5.9,1.5]]) tree(k,x,z,s);
  // Flower gardens, rock outcrops and a market give the extra space purpose.
  for(let i=0;i<18;i++) {
    const x=-5.9+(i%6)*.24,z=-5.9+Math.floor(i/6)*.22;
    k.ball(.11,['#d58b9d','#e5b55f','#bda6c6'][i%3],x,groundHeight(x,z)+.13,z);
  }
  for(const [x,z,s] of [[-3.5,-1.5,.4],[-4.1,-2,.35],[-2,-3.8,.3],[-5.8,-4,.45]]) {
    const rock=k.ball(s,'#a69d87',x,groundHeight(x,z)+s*.35,z);rock.scale.y=.7;
  }
  for(const x of [-1.1,1.1]) for(const z of [-1.25,1.8]) {
    const y=Math.max(.5,groundHeight(x,z)+.1);
    k.box(.8,.08,.27,'#ad7850',x,y+.2,z);
    for(const dx of [-.28,.28]) k.box(.045,.2,.18,'#48615a',x+dx,y+.07,z);
    k.box(.8,.18,.045,'#ad7850',x,y+.33,z+.12);
  }
  for(const x of [-.8,.8]) {
    k.box(.8,.42,.55,'#b88b59',x,.55,3.25);
    for(const dx of [-.36,.36]) k.cylinder(.025,.7,'#82674c',x+dx,1.04,3.25);
    for(let i=0;i<6;i++) k.box(.15,.07,.8,i%2?'#ebd4a8':'#bc7f5b',x-.375+i*.15,1.4,3.25);
    for(let i=0;i<4;i++) k.ball(.08,i%2?'#e2b25d':'#93a568',x-.24+i*.16,.82,3.25);
  }
  for(const x of [-2.1,2.1]) for(const z of [-1.8,2.5]) {
    const y=groundHeight(x,z);
    k.cylinder(.035,1.4,'#42625c',x,y+.7,z);
    k.ball(.12,'#f7df9b',x,y+1.43,z);
  }
  if(level===3) for(const z of [1.9,3.9]) {
    for(const x of [-2.5,2.5]) k.cylinder(.025,1.6,'#82674c',x,1.07,z);
    const points=Array.from({length:25},(_,i)=>new THREE.Vector3(-2.5+i*5/24,1.9-.35*Math.sin(i*Math.PI/24),z));
    const wire=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),24,.012,4,false),new THREE.MeshStandardMaterial({color:'#635b45'}));root.add(wire);
    for(let i=1;i<12;i++) {
      const x=-2.5+i*5/12,y=1.9-.35*Math.sin(i*Math.PI/12);
      const flag=k.box(.16,.2,.018,['#ca8065','#e3bd64','#7caaa1'][i%3],x,y-.12,z); flags.push(flag);
    }
  }
  label(root,'REBUSQUE',3.7,0,.27,6.65,true,'#d5c196','#435e54');
  label(root,'LA CUADRA',1.8,0,.27,-6.8,true,'#d5c196','#795c43');
  root.userData.spaces=spaces; root.userData.stage=level;
  root.userData.previewBounds=[[-7.2,-.2,-7.2],[7.2,4.1,7.2]];
  root.userData.tick=time=>{landscapeTick(time);flags.forEach((flag,i)=>{flag.rotation.x=Math.sin(time*1.8+i*.7)*.2;flag.rotation.z=Math.sin(time+i)*.08;});};
  root.userData.tick(0);
  root.userData.dispose=()=>disposeModel(root); return root;
}
