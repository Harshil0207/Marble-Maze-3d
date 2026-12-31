import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const url='http://127.0.0.1:5197/';
const b=await chromium.launch({channel:'chrome',args:['--mute-audio']});
try{
 const page=await b.newPage({viewport:{width:390,height:844},serviceWorkers:'block'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route(url,async route=>{
   const r=await route.fetch();
   await route.fulfill({response:r,body:(await r.text()).replace('this.stage.id="stage"','window.qaGame=this,this.stage.id="stage"')});
 });
 await page.addInitScript(()=>{
   const key='marble-maze-3d.save';
   if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({version:1,settings:{mute:true,vibrate:false}}));
 });
 await page.goto(url);await page.locator('.play').click();
 const driver=fs.readFileSync('tests/daily-driver.js','utf8');
 const solver=driver.slice(driver.indexOf('function solve('),driver.indexOf('async function win('));
 await page.evaluate('(()=>{const g=window.qaGame,day=0,verify=(v,m)=>{if(!v)throw Error(m)};'+solver+';solve(true)})()');
 await page.locator('[data-act=vault]').waitFor();
 await page.reload();await page.locator('.play').waitFor();
 await page.evaluate(()=>window.qaGame.start(1,'classic'));
 await page.getByText('Ghost race',{exact:true}).waitFor();
 await page.keyboard.down('ArrowLeft');
 await page.waitForTimeout(220);await page.keyboard.up('ArrowLeft');
 await page.waitForFunction(()=>window.qaGame.sim.ghost && window.qaGame.session.time>1.2);
 await page.screenshot({path:'qa/ghost-race.png'});
 await page.evaluate(()=>{const g=window.qaGame;g.s.ghost=false;g.start(1,'classic')});
 assert.equal(await page.evaluate(()=>window.qaGame.session.replay),'');
 await page.evaluate(()=>{const g=window.qaGame;g.s.ghost=true;g.s.reduced=true;g.start(1,'classic')});
 assert.equal(await page.evaluate(()=>window.qaGame.session.replay),'');
 assert.deepEqual(errors,[]);
 console.log('PASS ghost persisted after real roll, reload and replay. Off and reduced motion hide it.');
}finally{await b.close()}