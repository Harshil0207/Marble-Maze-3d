// Only injected by the isolated test runners.
(async()=>{
 const log=s=>console.log('MAZEQA '+s),check=(x,msg)=>{if(!x)throw Error(msg)};
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 const android=!!window.AndroidMaze;
 localStorage.setItem('marble-maze-3d.save',JSON.stringify({version:1,settings:{mute:true,vibrate:false,reduced:true,quality:0}}));
 for(let i=0;i<900&&!window.qaGame?.sim;i++)await wait(100);
 const g=window.qaGame;
 const camera=down=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code:'KeyC'}));
 const frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
 const shot=async name=>{
  await frame();await wait(android?1500:400);log('SHOT '+name);await wait(android?4500:450);
 };
 const names=['oak','walnut','bamboo','palace','ice','steam','temple','circuit','galaxy','master'];
 log('RENDER '+document.querySelector('#view').dataset.renderer);
 for(const [w,name] of names.entries()){
   g.start(w*50+1,'classic');
   const p=g.sim,m=p.maze,b=p.balls[0],pad=p.fields[0];
   check(m.w===w&&pad&&g.session.lives===3,'start '+name);
   check(document.querySelector('#habitat').dataset.w===String(w),'art '+name);
   check(document.querySelector('#tip').textContent.length>10,'tip');
   camera(true);
   if(!android || [2,5,7,9].includes(w))await shot('world-'+name);
   camera(false);
   const velocity=w===3?{x:-pad.dz*.18,z:pad.dx*.18}:[0,4,7].includes(w)?{x:.15*pad.dx,z:.15*pad.dz}:{x:0,z:0};
   b.place({x:pad.x+([1,8].includes(w)?.009:0),z:pad.z},m.radius);b.grounded=true;
   b.body.setLinvel({...velocity,y:0},true);
   const hz=Math.round(1/p.world.timestep);
   for(let k=0;k<hz/15;k++)p.step({x:0,z:0});
   const v=b.body.linvel(),speed=Math.hypot(v.x,v.z);
   check(p.events.some(e=>e.type==='field'),'contact '+name);
   if(w===0)check(speed<.065,'resin');
   if(w===1)check(v.x<0,'pull');
   if(w===2)check(v.x*pad.dx+v.z*pad.dz>0,'gust');
   if(w===3)check(speed<.075,'grooves');
   if(w===4)check(speed<.055,'ice');
   if(w===5){for(let j=0;j<hz/2;j++)p.step({x:0,z:0});check(p.rotorDepth===1,'valve')}
   if(w===6){b.place(m.nodes[m.bridge],m.radius);for(let j=0;j<hz*2;j++)p.step({x:0,z:0});check(p.bridgeClock<0 && p.fieldUntil>p.clock,'ward')}
   if(w===7)check(speed>.09,'launch');
   if(w===8)check(v.z>0,'orbit');
   if(w===9)check(b.respawn===pad.i,'anchor');
   if(!android&&[0,5,7].includes(w))await shot('field-'+name);
   g.handle('pause');check(document.querySelector('.mechanic strong'),'pause cue');g.handle('resume');
   check(p.falls===0&&!g.session.started,'isolation');
   log('INTERACTION '+name+' '+speed.toFixed(4));
 }
 check(g.save.unlocked===1&&g.save.coins===0,'progress');
 g.home();check(!document.querySelector('#habitat'),'cleanup');
 log('PASS fields');
})().catch(e=>console.error('MAZEQA FAILED '+e.message+' '+e.stack?.slice(0,180)))