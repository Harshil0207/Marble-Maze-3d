import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const url='http://127.0.0.1:5197/';
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--disable-webgl']});
try {
 const p=await browser.newPage({viewport:{width:390,height:844}});
 const errors=[];
 p.on('pageerror',err=>errors.push(err.message));
 await p.goto(url);
 await p.locator('.play').waitFor();
 const schema=JSON.parse(await p.locator('script[type="application/ld+json"]').textContent());
 assert.equal(schema['@type'],'VideoGame');
 assert.equal(schema.name,'Marble Maze 3D');
 assert.ok(await p.locator('meta[name="description"]').getAttribute('content'));
 await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
 const sizes=await p.evaluate(async()=>{
   const c=await caches.open((await caches.keys()).find(k=>k.startsWith('marble-')));
   return await Promise.all((await c.keys()).map(async r=>(await (await c.match(r)).blob()).size));
 });
 assert.equal(sizes.length,1);
 console.log('Local precache bytes',sizes[0]);
 await p.context().setOffline(true);
 for(const path of ['?offline=1','index.html?offline=2']){
   await p.goto(url+path);
   await p.locator('.play').waitFor();
   await p.locator('[data-act=settings]').click();
   await p.getByRole('dialog',{name:'Settings'}).waitFor();
   await p.getByRole('button',{name:'How to play'}).click();
   const guide=p.getByRole('dialog',{name:/How to play/});
   await guide.waitFor();
   assert.ok(await guide.evaluate(d=>d.scrollTop<5),'Guide opens at the beginning');
   assert.ok((await guide.innerText()).includes('100 coins'));
   await p.screenshot({path:'qa/guide.png'});
   await p.keyboard.press('Escape');
   await guide.waitFor({state:'hidden'});
   await p.evaluate(()=>window.dispatchEvent(new KeyboardEvent('keydown',{code:'Escape'})));
   await p.locator('.play').waitFor();
 }
 assert.deepEqual(errors,[]);
 const raw=await browser.newPage({javaScriptEnabled:false});
 await raw.goto(url);
 await raw.locator('#guide').waitFor();
 assert.ok((await raw.locator('#guide').innerText()).includes('500 levels'));
 console.log('PASS no-script guide, metadata, modal keyboard and Android Back event, both offline entry URLs');
} finally {await browser.close()}