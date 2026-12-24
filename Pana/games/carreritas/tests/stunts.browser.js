// Test the actual race loop across the lip. In the lagoon a car must
// finish transforming before climbing the ramp and stay a boat in flight.
import assert from 'node:assert/strict';
import { launch, openGame, waitFor } from '../../../tests/browser-kit.js';

const browser = await launch();
try {
  const page = await openGame(browser,'carreritas',{query:'debug&manual&auto&noghost&track=llanos'});
  await waitFor(page,()=>window.garage?.car && !!window.getActiveTrack);
  for (const id of ['llanos','delta']) {
    await page.emulateMedia({reducedMotion:'no-preference'});
    const run = await page.evaluate(async id=>{
      const THREE = await import('three');
      const {placeOnTrack} = await import('./track-kit.js');
      if(id==='delta'){toGarage();buildTrack(id);}
      await startRace(0);
      const c=race.player, T=getActiveTrack(), dt=1/60, water=id==='delta';
      const ramp=T.ramps[0], lip=ramp.s0+ramp.len;
      const deck=T.group.getObjectByName('fort-jump-ramp');
      T.group.updateMatrixWorld(true);
      const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0),0,2);
      let error=0;
      for (const lane of [-3,0,3]) for (let i=1;i<20;i++) {
        const p=placeOnTrack(T,ramp.s0+ramp.len*i/20,lane);
        const y=T.groundAt(p.x,p.z,p.y);
        ray.ray.origin.set(p.x,y+1,p.z);
        const hit=ray.intersectObject(deck,false)[0];
        if(!hit) throw Error('Missing ramp face');
        error=Math.max(error,Math.abs(hit.point.y-y));
      }
      const onSides=[-1,1].every(side=>{
        const along=ramp.s0+ramp.len*.8;
        const a=placeOnTrack(T,along,side*(ramp.hw+.1)), b=placeOnTrack(T,along,side*(ramp.hw-.1));
        const car={...b,y:T.groundAt(a.x,a.z),vx:0,vz:0};
        T.constrainMotion(car,a);
        return Math.abs(T.offsetOf(car.x,car.z))>=ramp.hw && Math.abs(T.groundAt(car.x,car.z)-car.y)<.1;
      });
      const base=water?0:T.heightAtS(lip);
      const bypass=[-6.7,6.7].every(lane=>{
        const p=placeOnTrack(T,lip-.05,lane);
        return Math.abs(T.groundAt(p.x,p.z)-base)<.1;
      });
      const dolphins=T.group.getObjectsByProperty('name','delta-tonina');
      const bull=T.group.getObjectByName('llanos-nose-ring');
      const wave=T.group.getObjectByName('delta-breaker');
      const cue=water?wave.children[0]:bull;
      const trigger=T.boostRings[0];
      const p=placeOnTrack(T,lip+(water?17:19));
      const center=water?wave.position:T.group.getObjectByName('llanos-bull').position;
      const point=(d,o)=>({x:p.x+d*Math.sin(p.h)-o*Math.cos(p.h),z:p.z+d*Math.cos(p.h)+o*Math.sin(p.h),y:center.y-1.25});
      const reverse=trigger.crossed(point(3,0),point(-3,0)),miss=trigger.crossed(point(-3,7),point(3,7));
      const start=T.TOTAL*(water ? .45:.093);
      for(const other of race.cars) if(other!==c){other.done=true;other.x=2000;other.z=2000;}
      placeRacer(c,0,(T.LINE-9-start)/8);
      Object.assign(c,{vx:35*Math.sin(c.h),vz:35*Math.cos(c.h),vf:35,skill:1,lap:1});
      race.state='go';race.count=0;
      let tookOff=false, boat=true, jumped=false, apex=0, arc=0, flash=false, landing=null, wet=false, splashes=0;
      if (water) {
        const splash=T.openWater.splashdown;
        T.openWater.splashdown=c=>{splashes++;splash(c);};
      }
      for(let i=0;i<750;i++){
        updateRace(dt);
        const s=T.paramOf(c.x,c.z,c.y);
        if(s>lip && !landing && !c.onGround) {
          tookOff=true;
          apex=Math.max(apex,c.y-base);
          jumped ||= c.boost>1.85;
          if (water) boat &&= !!c.boat && c.morph>.99;
        }
        if (water && dolphins.every(d=>d.position.y>6)) wet=true;
        flash ||= cue.material.uniforms.hit.value>.6;
        if(tookOff && c.onGround && !landing) {
          arc=s-lip;
          landing={height:Math.abs(c.y-T.groundAt(c.x,c.z)),offset:Math.abs(T.offsetOf(c.x,c.z)),boost:c.boost};
        }
        if(s>T.TOTAL*(water ? .675:.22))break;
      }
      return {id:T.id,error,onSides,bypass,reverse,miss,boat,jumped,apex,arc,flash,landing,wet,splashes,
        dolphins:dolphins.length,road:!c.boat && c.onGround,clean:water?!bull:!wave};
    },id);
    console.log(JSON.stringify(run));
    assert.equal(run.id,id);
    assert.ok(run.error<.06 && run.onSides && run.bypass && !run.reverse && !run.miss);
    assert.ok(run.jumped && run.flash && run.clean && run.apex>4 && run.arc>20 && run.arc<80);
    assert.ok(run.landing?.height<.1 && run.landing.offset<6 && run.landing.boost>0);
    assert.ok(run.road);
    if(id==='delta')assert.ok(run.boat && run.wet && run.dolphins===2 && run.splashes===1);
    // Start just below the lip, already lined up. Exercise different
    // launch speeds and headings without assistance from the AI.
    const samples = await page.evaluate(()=>{
      const T=getActiveTrack(), c=race.player, ramp=T.ramps[0], lip=ramp.s0+ramp.len;
      const dt=1/60, results=[];
      for(const speed of [27,35,52]) for(const lane of [-1.2,0,1.2]) for(const yaw of [-.035,.035]){
        placeRacer(c,lane,(T.LINE-9-(lip-2.3))/8);
        c.h+=yaw;
        Object.assign(c,{vx:speed*Math.sin(c.h),vz:speed*Math.cos(c.h),vf:speed,vr:0,
          boost:speed>40?.6:0,boat:T.id==='delta',steer:0,coins:0,spin:0,lap:1});
        race.items.clear();
        let air=false,hit=false;
        for(let i=0;i<130;i++){
          stepCar(c,{throttle:1,steer:0},dt);
          race.items.update(dt,[c],true);
          if(!c.onGround)air=true;
          if(air&&c.boost>1.85)hit=true;
          if(air&&c.onGround)break;
        }
        const off=Math.abs(T.offsetOf(c.x,c.z));
        const gap=Math.abs(c.y-T.groundAt(c.x,c.z));
        results.push({speed,lane,yaw,air,hit,off,gap,landed:c.onGround});
      }
      return results;
    });
    const bad=samples.filter(s=>!s.air||!s.hit||!s.landed||s.off>8.5||s.gap>.1);
    console.log(id, samples.length, 'launches, max landing offset (m)', Math.max(...samples.map(s=>s.off)));
    assert.deepEqual(bad,[],id+' jump matrix '+JSON.stringify(bad));
    if (id==='llanos') {
      const harp=await page.evaluate(()=>{
        const T=getActiveTrack(),strings=T.group.getObjectByName('llanos-harp-strings');
        for(const [human,u] of [[1,.60],[2,.61]]){
          const q=T.pointAt(u*T.TOTAL),car={x:q.x,z:q.y,isPlayer:human===1,human};
          T.constrainMotion(car,car);
        }
        return {count:strings.count, pulse:strings.material.uniforms.pulse.value.toArray()};
      });
      assert.equal(harp.count,64);
      assert.ok(harp.pulse[0]>0 && harp.pulse[1]>harp.pulse[0]);
    }
    await page.emulateMedia({reducedMotion:'reduce'});
    const still=await page.evaluate(()=>{
      const T=getActiveTrack();
      T.boostRings[0].flash();
      const dolphins=T.group.getObjectsByProperty('name','delta-tonina');
      const wave=T.group.getObjectByName('delta-breaker');
      const bull=T.group.getObjectByName('llanos-bull');
      const positions=()=>{
        race.clock+=1;presentRace(1/60);
        return dolphins.map(d=>d.position.toArray());
      };
      const poses=[positions(),positions()];
      return {poses,quiet:wave?!wave.children[1].visible:!bull.children.some(o=>o.isInstancedMesh && o.visible)};
    });
    assert.deepEqual(still.poses[0],still.poses[1]);
    assert.ok(still.quiet);
  }
  assert.deepEqual(page.errors,[]);
} finally { await browser.close(); }
