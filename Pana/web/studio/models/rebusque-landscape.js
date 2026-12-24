import * as THREE from 'three';

// A raised neighborhood, not gameplay collision or an authored movement graph.
export function groundHeight(x,z) {
  const hill=2.15*Math.exp(-((x+3.1)**2+(z+2.8)**2)/5.5);
  const edge=Math.max(0,Math.min(1,(6.65-Math.max(Math.abs(x),Math.abs(z)))/1.1));
  return .3+hill*edge;
}

export function createLandscape(root,k) {
  const terrain=new THREE.PlaneGeometry(13.3,13.3,64,64); terrain.rotateX(-Math.PI/2);
  const pos=terrain.attributes.position, colors=[];
  const low=new THREE.Color('#91a66d'),high=new THREE.Color('#b3af7e');
  for(let i=0;i<pos.count;i++) {
    const x=pos.getX(i),z=pos.getZ(i),h=groundHeight(x,z); pos.setY(i,h);
    const c=low.clone().lerp(high,Math.min(1,(h-.3)/2)); colors.push(c.r,c.g,c.b);
  }
  terrain.setAttribute('color',new THREE.Float32BufferAttribute(colors,3)); terrain.computeVertexNormals();
  const land=new THREE.Mesh(terrain,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,envMapIntensity:.2}));
  land.name='hillside'; land.receiveShadow=true; root.add(land);

  // Sampled ribbons follow the hillside and remain joined over changing slopes.
  function path(points,width=.55,color='#d5bd91') {
    const curve=new THREE.CatmullRomCurve3(points.map(([x,z])=>new THREE.Vector3(x,0,z)));
    const vertices=[],indices=[];
    for(let i=0;i<=80;i++) {
      const p=curve.getPoint(i/80),t=curve.getTangent(i/80);
      for(const sign of [-1,1]) {
        const x=p.x+t.z*width*.5*sign,z=p.z-t.x*width*.5*sign;
        vertices.push(x,groundHeight(x,z)+.035,z);
      }
      if(i<80) { const a=i*2; indices.push(a,a+2,a+1,a+1,a+2,a+3); }
    }
    const geometry=new THREE.BufferGeometry(); geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3)); geometry.setIndex(indices); geometry.computeVertexNormals();
    root.add(new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color,roughness:1,side:THREE.DoubleSide})));
  }
  path([[-4.8,4.8],[4.8,4.8],[4.8,-4.8],[-4.8,-4.8],[-4.8,4.8]],1.65,'#aaa38c');
  path([[0,4.8],[0,1.7],[0,0],[.5,-2.4],[0,-4.8]]);
  path([[-4.8,0],[-2,0],[0,0],[2.7,.1],[4.8,0]]);
  path([[-4.8,-3.2],[-3.2,-2.8],[-1.8,-1.7],[0,0]]);
  path([[3.2,4.8],[2.7,2.5],[2.7,.1],[3.2,-2.5],[3.2,-4.8]]);

  // Hilltop lookout, with a substantial retaining terrace and stair approach.
  const hx=-3.1,hz=-2.8,top=groundHeight(hx,hz)+.08;
  k.cylinder(.87,.3,'#b4a187',hx,top-.05,hz);
  k.cylinder(.91,.08,'#eed9b0',hx,top+.14,hz);
  for(const dx of [-.5,.5]) for(const dz of [-.45,.45]) k.cylinder(.04,.9,'#765b42',hx+dx,top+.63,hz+dz);
  const roof=new THREE.Mesh(new THREE.ConeGeometry(.95,.43,4),new THREE.MeshStandardMaterial({color:'#ab6753',roughness:1}));
  roof.position.set(hx,top+1.2,hz); roof.rotation.y=Math.PI/4; root.add(roof);
  for(let i=0;i<9;i++) {
    const x=-1.45-i*.16,z=-1.4-i*.13,y=groundHeight(x,z)+.09;
    k.box(.52,.13,.3,'#d5c4a1',x,y,z).rotation.y=-.6;
  }
  // A pond and elevated timber bridge make the lower neighborhood distinct.
  k.cylinder(1.22,.1,'#cfba91',2.7,.35,.1).scale.z=1.45;
  const water=k.cylinder(1.12,.025,'#4d9f9e',2.7,.41,.1); water.scale.z=1.45;
  water.name='pond';
  for(let i=0;i<15;i++) {
    const x=1.3+i*.2,y=.58+.2*Math.sin(i*Math.PI/14);
    k.box(.18,.08,.7,'#a77c51',x,y,.1);
    if(i%2===0) for(const z of [-.3,.5]) k.box(.035,.48,.035,'#745c43',x,y+.22,z);
  }
  for(const z of [-.3,.5]) {
    const points=Array.from({length:15},(_,i)=>new THREE.Vector3(1.3+i*.2,1.05+.2*Math.sin(i*Math.PI/14),z));
    root.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),28,.025,5,false),new THREE.MeshStandardMaterial({color:'#745c43'})));
  }
  const ripples=[];
  for(let i=0;i<3;i++) {
    const ring=new THREE.Mesh(new THREE.RingGeometry(.22,.235,32),new THREE.MeshBasicMaterial({color:'#b6ded0',transparent:true,opacity:.5,depthWrite:false}));
    ring.rotation.x=-Math.PI/2; ring.position.set(2.7,.43,1); root.add(ring); ripples.push(ring);
  }
  const boat=new THREE.Group(), hull=k.soft(.32,.13,.62,'#c47851',0,0,0);
  boat.name='pond-boat';
  root.remove(hull); boat.add(hull); boat.position.set(2.6,.51,-.55); root.add(boat);
  const sail=new THREE.Mesh(new THREE.ConeGeometry(.2,.42,3),new THREE.MeshStandardMaterial({color:'#f3d7a1'}));
  sail.position.y=.3; boat.add(sail);
  return time=>{
    boat.position.y=.51+Math.sin(time*1.8)*.025; boat.rotation.z=Math.sin(time*1.3)*.06;
    boat.rotation.y=Math.sin(time*.35)*.15;
    ripples.forEach((r,i)=>{const phase=(time*.22+i/3)%1;r.scale.setScalar(.4+phase*2.5);r.material.opacity=(1-phase)*.5;});
  };
}
