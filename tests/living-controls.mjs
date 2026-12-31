import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const b=await chromium.launch({channel:'chrome',args:['--mute-audio','--disable-webgl']});
try{
 const p=await b.newPage({hasTouch:true,viewport:{width:320,height:568}});
 const errors=[];
 p.on('pageerror',err=>errors.push(err.message));
 await p.goto('http://127.0.0.1:5197/');
 const act=x=>p.locator('[data-act="'+x+'"]');
 await act('modes').tap();await act('living').tap();
 for(const [width,height] of [[320,568],[667,375],[390,844],[1412,648]]){
   await p.setViewportSize({width,height});
   const title=p.getByRole('heading',{name:'Living Labyrinth'});await title.waitFor();
   const menu=p.locator('.labyrinths');assert.ok(await menu.evaluate(d=>d.scrollWidth<=d.clientWidth+1));
   await act('lab:10').scrollIntoViewIfNeeded();
   assert.ok(await act('lab:10').isDisabled());
   await act('lab:1').scrollIntoViewIfNeeded();
 }
 await p.setViewportSize({width:390,height:844});
 await act('lab:1').tap();
 const time=p.locator('#watch span');
 await p.waitForTimeout(800);
 assert.equal(await time.textContent(),'00:00');
 await p.mouse.move(195,445);await p.mouse.down();await p.mouse.move(130,445,{steps:5});
 await p.waitForFunction(()=>document.querySelector('#watch span').textContent!=='00:00');
 await p.mouse.up();await act('pause').tap();await act('living').tap();
 await act('back').tap();await p.getByRole('button',{name:'Resume',exact:true}).tap();
 await act('restart').tap();await p.waitForTimeout(500);
 assert.equal(await time.textContent(),'00:00');
 assert.equal(await p.locator('#lives .full').count(),3);
 await act('hint').tap();
 await p.keyboard.down('c');await p.waitForTimeout(700);await p.keyboard.up('c');
 assert.equal(await time.textContent(),'00:00');
 await p.keyboard.down('ArrowLeft');await p.waitForTimeout(1350);await p.keyboard.up('ArrowLeft');
 assert.notEqual(await time.textContent(),'00:00');
 assert.deepEqual(errors,[]);console.log('PASS production URL, four menu sizes, touch selection, drag, pause, back, resume, restart, hint, camera hold and keyboard');
}finally{await b.close()}