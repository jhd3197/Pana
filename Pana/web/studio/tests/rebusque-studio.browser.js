import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, base } from '../../../tests/browser-kit.js';

const browser=await launch();
try {
  const page=await browser.newPage({viewport:{width:1440,height:1000}}), errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(`${base}/studio/assets/rebusque-board`);
  await page.waitForFunction(()=>window.panaLibrary?.selected==='rebusque-board' && panaLibrary.current && document.querySelector('#preview-status').hidden);
  const ids=await page.evaluate(()=>panaLibrary.assets.filter(a=>a.pack==='rebusque').map(a=>a.id));
  assert.equal(ids.length,39);
  const counts=await page.evaluate(()=>panaLibrary.current.group.userData.spaces.reduce((all,s)=>({...all,[s.type]:(all[s.type]||0)+1}),{}));
  assert.deepEqual(counts,{crossroads:4,business:12,event:4,location:4});
  assert.equal(await page.evaluate(()=>new Set(panaLibrary.current.group.children.filter(o=>o.userData.space).map(o=>`${o.position.x.toFixed(3)},${o.position.z.toFixed(3)}`)).size),24);
  const landscape=await page.evaluate(()=>{
    const group=panaLibrary.current.group,positions=group.getObjectByName('hillside').geometry.attributes.position;
    let low=Infinity,high=-Infinity;
    for(let i=0;i<positions.count;i++){low=Math.min(low,positions.getY(i));high=Math.max(high,positions.getY(i));}
    const boat=group.getObjectByName('pond-boat'),before=boat.position.y;
    panaLibrary.current.update(1,1);
    const moved=Math.abs(boat.position.y-before)>.001;
    panaLibrary.current.update(0,0);
    return {relief:high-low,moved,repeatable:Math.abs(boat.position.y-before)<1e-8,width:group.userData.previewBounds[1][0]*2};
  });
  assert.ok(landscape.relief>2 && landscape.width>14 && landscape.moved && landscape.repeatable);
  await page.screenshot({path:join(tmpdir(),'rebusque-studio-desktop.png')});
  for(const id of ids) {
    await page.locator('#nav-library').click();
    await page.locator(`[data-asset="${id}"]`).click();
    await page.waitForFunction(id=>panaLibrary.selected===id && panaLibrary.current && document.querySelector('#preview-status').hidden,id);
    const state=await page.evaluate(()=>({perspective:panaLibrary.camera.isPerspectiveCamera,finite:Number.isFinite(panaLibrary.camera.position.length()),children:panaLibrary.current.group.children.length}));
    assert.ok(state.perspective && state.finite && state.children>5,id);
  }
  await page.goto(`${base}/studio/assets/rebusque-board-3`);
  await page.waitForFunction(()=>window.panaLibrary?.current && document.querySelector('#preview-status').hidden);
  await page.screenshot({path:join(tmpdir(),'rebusque-studio-festival.png')});
  await page.setViewportSize({width:390,height:844});
  await page.waitForFunction(()=>document.querySelector('#preview').clientWidth>0);
  await page.locator('#frame').click();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.screenshot({path:join(tmpdir(),'rebusque-studio-mobile.png')});
  await page.locator('#camera-view').selectOption('top');
  await page.locator('#wireframe').click();
  assert.equal(await page.locator('#wireframe').getAttribute('aria-pressed'),'true');
  await page.locator('#wireframe').click();
  await page.locator('#camera-view').selectOption('perspective');
  await page.reload();
  await page.waitForFunction(()=>window.panaLibrary?.current && document.querySelector('#preview-status').hidden);
  assert.deepEqual(errors,[]);
  console.log('PASS Rebusque: 39 previews, 24 spaces, perspective camera, direct reload and mobile layout');
} finally { await browser.close(); }
