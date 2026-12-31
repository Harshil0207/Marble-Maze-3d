import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
for(const fallback of [true,false]){
 const b=await chromium.launch({channel:'chrome',args:['--mute-audio',...fallback?['--disable-webgl']:[]]});
 try{
  const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
  await p.addInitScript(()=>{if(!localStorage.length)localStorage.setItem('marble-maze-3d.save',JSON.stringify({version:1,settings:{mute:true,reduced:true},coins:500}))});
  await p.goto('http://127.0.0.1:5197/');
  const tap=id=>p.locator('[data-act="'+id+'"]').last().tap();
  await tap('skins');await tap('inspect:8');
  const table=p.locator('.turntable'),angle=()=>table.getAttribute('data-rotation');
  const before=await angle();await p.waitForTimeout(400);assert.equal(before,await angle());
  const r=await table.boundingBox(),cdp=await p.context().newCDPSession(p);
  for(const [type,dx] of [['touchStart',0],['touchMove',32],['touchMove',55],['touchEnd',0]])
    await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:r.x+38+dx,y:r.y+62}]});
  assert.notEqual(before,await angle());
  await tap('buy:8');await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
  await p.context().setOffline(true);await p.reload();await tap('skins');
  assert.equal(await p.locator('.details strong').innerText(),'Galaxy');
  await tap('buy:0');await tap('inspect:1');await tap('buy:1');
  await p.waitForTimeout(500);
  await p.screenshot({path:'qa/'+(fallback?'canvas-':'')+'jewel-gold.png'});
  assert.equal(await p.locator('.details strong').innerText(),'Polished Gold');
  console.log('PASS touch rotation, reduced motion, offline equip '+await table.locator('canvas').getAttribute('data-kind'));
 }finally{await b.close()}
}

