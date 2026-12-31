// Render fixed steps from the real Rapier turn for visual inspection.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const url='http://127.0.0.1:5197/';
for(const canvas of [false,true]){
 const browser=await chromium.launch({channel:'chrome',args:canvas?['--mute-audio','--disable-webgl']:['--mute-audio']});
 try{
 const p=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route(url,async route=>{
   const r=await route.fetch();
   await route.fulfill({response:r,body:(await r.text()).replace('this.stage.id="stage"','window.qaGame=this,this.stage.id="stage"')});
 });
 await p.addInitScript(()=>localStorage.setItem('marble-maze-3d.save',JSON.stringify({version:1,settings:{mute:true,vibrate:false,quality:1}})));
 await p.goto(url);await p.locator('.play').waitFor();
 for(const act of ['modes','living','lab:1'])await p.locator('[data-act="'+act+'"]').click();
 await p.keyboard.down('c');await p.waitForTimeout(1000);
 for(const t of [.15,.92,1.7]){
  const state=await p.evaluate(t=>{
    const g=window.qaGame,s=g.sim,m=s.maze,d=m.dials[0],b=s.balls[0];
    if(!s.stars.size)b.place(m.nodes[d.star],m.radius);
    while(s.clock<t){
      s.step({x:0,z:0});
      for(const event of s.events)g.event(event);
      s.events.length=0;
    }
    g.renderer.render(.03,t,1,0,false,g.input.view,true);
    return [d.angle,d.open,g.renderer.tray.dials?.[0].rail.rotation.y,s.rings[0].rail.rotation().y,s.falls,s.stars.size];
  },t);
  const [angle,open,rendered,body,falls,stars]=state;
  assert.equal(stars,1);assert.equal(falls,0);assert.equal(open,t>1.5);
  if(!canvas)assert.ok(Math.abs(rendered+angle)<1e-5);
  assert.ok(Math.abs(body-Math.sin(-angle/2))<1e-5);
  if(t===.92)assert.ok(angle>0 && angle<Math.PI/3);
  await p.screenshot({path:'qa/turn-'+(canvas?'canvas':'webgl')+'-'+t+'.png'});
 }
 await p.keyboard.up('c');
 await p.locator('[data-act=restart]').click();
 assert.deepEqual(await p.evaluate(()=>[window.qaGame.sim.turning,window.qaGame.sim.stars.size,window.qaGame.sim.maze.dials[0].angle]),[-1,0,0]);
 assert.deepEqual(errors,[]);console.log('PASS rendered latch, turn, opening and restart',canvas?'canvas':'webgl');
 }finally{await browser.close()}
}