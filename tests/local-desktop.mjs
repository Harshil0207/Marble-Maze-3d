import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const fallback=process.argv.includes('--no-gl');
const browser=await chromium.launch({channel:'chrome',args:fallback?['--mute-audio','--disable-webgl']:['--mute-audio']});
const kind=fallback?'canvas2d':'webgl2';
const label=process.argv.includes('--compatible')?'compatible':kind;
try {
 const p=await browser.newPage({viewport:{width:1412,height:648}});
 if(process.argv.includes('--compatible'))await p.addInitScript(()=>{
   const original=HTMLCanvasElement.prototype.getContext;
   HTMLCanvasElement.prototype.getContext=function(type,attrs){
     if(type==='webgl2' && attrs?.antialias)return null;
     return original.call(this,type,attrs);
   };
 });
 const errors=[];
 p.on('pageerror', e=>errors.push(e.message));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))});
 p.on('response',r=>{if(r.status()>=400)console.log(r.status(),r.url())});
 p.on('requestfailed',r=>console.log('failed',r.url().slice(0,100),r.failure()));
 await p.goto(process.argv.find(a=>a.startsWith('http')) ?? 'http://127.0.0.1:5197/');
 console.log(await p.evaluate(()=>[document.title,getComputedStyle(document.body).backgroundColor,document.styleSheets.length,document.documentElement.scrollHeight]));
 await p.locator('[data-act="start"]').waitFor({timeout:45000});
 assert.equal(await p.locator('#view').getAttribute('data-renderer'),kind);
 await p.waitForTimeout(1200);
 console.log('Layout',await p.evaluate(()=>['.menu','#stage','.actions','nav','.play'].map(sel=>{
   const r=document.querySelector(sel).getBoundingClientRect();return [sel,r.x,r.y,r.right,r.bottom]})));
 await p.screenshot({path:'qa/local-'+label+'-home.png'});
 if(fallback) {
   await p.locator('[data-act="settings"]').click();
   await p.locator('[data-act="retry3d"]').click();
   await p.locator('[data-act="start"]').waitFor();
 }
 await p.locator('[data-act="start"]').click();
 await p.locator('#lives').waitFor();
 await p.waitForTimeout(1500);
 await p.keyboard.down('ArrowDown');
 await p.waitForTimeout(1350);
 await p.keyboard.up('ArrowDown');
 await p.screenshot({path:'qa/local-'+label+'-play.png'});
 const clock=await p.locator('#watch').innerText();
 assert.notEqual(clock,'00:00');
 console.log('Playing',kind,clock,await p.locator('#lives .full').count());
 await p.keyboard.down('c');
 await p.waitForTimeout(850);
 await p.screenshot({path:'qa/local-'+label+'-board.png'});
 await p.keyboard.up('c');
 await p.keyboard.press('Escape');
 await p.getByRole('button',{name:'Resume'}).waitFor();
 await p.reload();
 await p.locator('[data-act="start"]').waitFor();
 console.log('Reloaded',await p.evaluate(()=>navigator.serviceWorker.controller?.scriptURL));
 assert.deepEqual(errors,[]);
} finally {await browser.close()}