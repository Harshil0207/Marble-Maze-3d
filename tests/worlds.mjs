import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import assert from 'node:assert/strict';
const server=await createServer({server:{host:'127.0.0.1',port:5289,hmr:false}});
await server.listen();
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
try {
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(server.resolvedUrls.local[0]+'?debug');
  await page.waitForFunction(()=>window.mazeGame);
  await page.evaluate(()=>{
    mazeGame.renderer.thumbnail=()=>{throw Error('Preview touched live game canvas')};
    mazeGame.handle('levels');
    window.parts=['.overlay','.levels','.heading','.sub','.world','.progress','.tiles','#view'].map(s=>document.querySelector(s));
    window.saveBefore=JSON.stringify(mazeGame.save);
  });
  await page.evaluate(()=>Promise.all(document.querySelector('.overlay').getAnimations({subtree:true}).map(a=>a.finished)));
  const state=()=>page.evaluate(()=>{
    const grid=document.querySelector('.tiles');
    const rect=document.querySelector('.heading').getBoundingClientRect();
    return {world:mazeGame.world,top:grid.scrollTop,stable:parts.every(p=>p?.isConnected),
      heading:[rect.x,rect.y],count:grid.children.length,first:grid.firstElementChild.textContent,
      preview:getComputedStyle(document.querySelector('.world-art')).backgroundPosition};
  });
  const first=await state();
  await page.screenshot({path:'qa/world-oak.png'});
  const click=id=>page.locator('[data-act="'+id+'"]').click();
  await page.evaluate(()=>document.querySelector('.tiles').scrollTop=120);
  const top=(await state()).top;
  assert.ok(top>0);
  await click('next');
  const second=await state();
  assert.equal(second.world,1);
  assert.equal(second.top,0);
  assert.notEqual(second.preview,first.preview);
  assert.deepEqual(second.heading,first.heading);
  await page.waitForTimeout(320);
  await page.screenshot({path:'qa/world-walnut.png'});
  await click('prev');
  assert.equal((await state()).top,top);
  for (const dir of ['next','prev']) {
    await page.evaluate(dir=>{
      for(let n=0;n<14;n++){
        document.querySelector('[data-act="'+dir+'"]').click();
        if(document.querySelectorAll('.tiles button').length!==50)throw Error('Missing tiles');
        if(document.querySelector('.preview').getAnimations().length>1)throw Error('Animation queued');
      }
    },dir);
    const result=await state();
    assert.equal(result.world,dir==='next'?9:0);
    assert.equal(result.first,dir==='next'?'451':'1');
    assert.ok(result.stable);
    assert.deepEqual(result.heading,first.heading);
    assert.ok(await page.locator('[data-act="'+dir+'"]').isDisabled());
  }
  await page.emulateMedia({reducedMotion:'reduce'});
  await click('next');
  assert.equal(await page.evaluate(()=>document.querySelector('.tiles').getAnimations().length),0);
  for (const [width,height] of [[320,568],[740,360]]) {
    await page.setViewportSize({width,height});
    await page.waitForTimeout(350);
    await page.screenshot({path:'qa/world-'+width+'.png'});
    assert.ok(await page.evaluate(()=>{
      const grid=document.querySelector('.tiles');
      grid.scrollTop=grid.scrollHeight;
      return grid.lastElementChild.getBoundingClientRect().bottom<=innerHeight;
    }));
  }
  assert.ok(await page.evaluate(()=>JSON.stringify(mazeGame.save)===saveBefore));
  assert.deepEqual(errors,[]);
  console.log('PASS stable dialog, previews, arrows, rapid taps, bounds, scrolling, reduced motion and saves');
}finally{await browser.close();await server.close()}