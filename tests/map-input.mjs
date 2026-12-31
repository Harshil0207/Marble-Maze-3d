import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const b=await chromium.launch({channel:'chrome',args:['--mute-audio','--disable-webgl']});
try{
 const p=await b.newPage({hasTouch:true,viewport:{width:360,height:740},reducedMotion:'reduce'});
 await p.addInitScript(()=>localStorage.setItem('marble-maze-3d.save',JSON.stringify({version:1,unlocked:12,settings:{mute:true,reduced:true}})));
 await p.goto('http://127.0.0.1:5197/');
 const tap=id=>p.locator('[data-act="'+id+'"]').tap();
 await tap('levels');await tap('layout:map');
 await p.locator('.here').focus();
 await p.keyboard.press('ArrowUp');
 assert.equal(await p.evaluate(()=>document.activeElement.dataset.act),'level:11');
 await p.keyboard.press('Home');
 assert.equal(await p.evaluate(()=>document.activeElement.dataset.act),'level:1');
 await p.keyboard.press('End');
 assert.equal(await p.evaluate(()=>document.activeElement.dataset.act),'level:12');
 await tap('next');await tap('prev');await tap('layout:grid');await tap('layout:map');
 console.log('PASS keyboard and touch navigation');
 await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
 await p.context().setOffline(true);await p.reload();
 await tap('levels');await tap('layout:map');await p.locator('.here').tap();
 await p.waitForSelector('#lives',{state:'visible'});
 console.log('PASS offline map and touch launch');
}finally{await b.close()}
