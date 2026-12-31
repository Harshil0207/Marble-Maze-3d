import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const b=await chromium.launch({channel:'chrome',args:['--mute-audio','--disable-webgl']});
try{
 const ctx=await b.newContext({viewport:{width:390,height:844},hasTouch:true});
 await ctx.addInitScript(()=>{
   const day=20815;Date.now=()=>day*86400000+45;
   if(!localStorage.getItem('marble-maze-3d.save'))localStorage.setItem('marble-maze-3d.save',JSON.stringify({version:1,missions:{day,counts:[2,2,1]},settings:{mute:true,reduced:false}}))
 });
 const pages=await Promise.all([ctx.newPage(),ctx.newPage()]);
 await Promise.all(pages.map(async p=>{await p.goto('http://127.0.0.1:5197/');await p.locator('[data-act="missions"]').tap()}));
 const [p,q]=pages;
 const storage=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('marble-maze-3d.save')));
 const claim=(page,i)=>page.evaluate(n=>document.querySelector('[data-act="collect:20815-'+n+'"]').click(),i);
 const wait=async coins=>{await p.waitForFunction(n=>JSON.parse(localStorage.getItem('marble-maze-3d.save')).coins===n,coins,{timeout:6000});await p.waitForTimeout(300);assert.equal((await storage()).coins,coins)};
 await Promise.all([claim(p,0),claim(q,0)]);await wait(10);
 await Promise.all([claim(p,1),claim(q,2)]);await wait(45);
 assert.equal((await storage()).missions.weekly,3);
 await Promise.all([claim(p,4),claim(q,4)]);await wait(105);
 assert.equal((await storage()).owned.filter(x=>x==='trail6').length,1);
 console.log('PASS concurrent same, different, chest');
 await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
 await p.bringToFront();await ctx.setOffline(true);await p.reload();await p.locator('[data-act="missions"]').tap();
 await claim(p,3);await wait(115);
 assert.equal((await storage()).missions.xp,170);
 await p.waitForSelector('.paid i',{state:'attached',timeout:1000});
 await p.evaluate(()=>{for(const anim of document.querySelector('.overlay').getAnimations({subtree:true})){if(anim.effect.target.matches('.payout i')){anim.pause();anim.currentTime=180}else if(anim.effect.target.matches('.overlay,.dialog'))throw Error('Dialog restarted')}});await p.screenshot({path:'qa/missions-payout.png'});
 await p.reload();await p.locator('[data-act="missions"]').tap();
 assert.equal(await p.locator('.ledger button:enabled').count(),0);
 console.log('PASS offline claim + reload, animation');
}finally{await b.close()}

