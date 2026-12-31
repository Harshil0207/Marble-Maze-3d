// Instrumented QA builds only. Never delivered in the game.
(async()=>{
 const log=x=>console.log('MAZEQA '+x),check=(ok,msg)=>{if(!ok)throw Error(msg)};
 const wait=ms=>new Promise(done=>setTimeout(done,ms));
 async function until(fn){for(let i=0;i<700;i++){if(fn())return;await wait(100)}throw Error('timeout '+fn)}
 const key='marble-maze-3d.save', reload=sessionStorage.getItem('finish');
 if(!reload)localStorage.setItem(key,JSON.stringify({version:1,settings:{mute:true,vibrate:false,quality:0}}));
 await until(()=>window.qaGame?.page==='home');
 const g=window.qaGame,click=id=>{const el=document.querySelector('[data-act="'+id+'"]');check(el&&!el.disabled,id);el.click()};
 async function shot(name){
   await wait(window.AndroidMaze?2200:850);log('SHOT '+name);await wait(window.AndroidMaze?4900:480)
 }
 log('START '+document.querySelector('#view').dataset.renderer);
 click('modes');click('living');
 if(reload){
   check(g.save.coins===500&&g.save.unlocked===1&&Object.keys(g.save.records).length===10,'persistence');
   click('lab:10');check(g.session.level===10,'reopen');
   log('PASS living');return;
 }
 check(document.querySelector('[data-act="lab:2"]').disabled,'locked');
 await shot('living-menu');click('lab:1');
 const camera=down=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code:'KeyC'}));
 camera(true);await shot('living-start');camera(false);
 const step=(x,z)=>g.session.update(g.sim.world.timestep,{x,z},14,g.event);
 const p=g.sim,m=p.maze;
 p.balls[0].place(m.nodes[m.stars[0]],m.radius);step(.3,0);
 check(p.turning===0,'star trigger');click('pause');const frozen=p.clock;await wait(250);check(p.clock===frozen,'paused');
 click('resume');await until(()=>p.turning===-1);check(p.maze.dials[0].open,'resume');
 for(let i=1;i<=3;i++){
   p.balls[0].place(m.nodes[m.holes[0]],m.radius);
   await until(()=>p.falls===i);
   if(i<3){
     await until(()=>!p.balls[0].down);
     check(g.session.lives===3-i && p.stars.size===1 && p.maze.dials[0].open,'respawn');
   }
 }
 await until(()=>g.sim!==p);check(g.session.lives===3 && !g.sim.stars.size && g.sim.locked,'restart');
 log('PASS pause falls respawn reset');
 function solve(){
   const s=g.session,p=g.sim,m=p.maze,b=p.balls[0],path=m.graph.line(m.way),points=[path[0]];
   for(let k=1;k<path.length;k++){
     const a=path[k-1],v=path[k],n=Math.ceil(Math.hypot(v.x-a.x,v.z-a.z)/.008);
     for(let i=1;i<=n;i++)points.push({x:a.x+(v.x-a.x)*i/n,z:a.z+(v.z-a.z)*i/n});
   }
   let j=0;
   for(let i=0;i<12000&&!s.score&&!s.restartNeeded;i++){
     if(p.turning>=0){step(0,0);continue}
     if(Math.hypot(b.current.x-points[j].x,b.current.z-points[j].z)<.012&&j<points.length-1)j++;
     const vel=b.body.linvel(),gravity=p.gravity.local,scale=m.w===8?.6:1;
     const axis=k=>(((m.w===4?10:11)*(points[j][k]-b.current[k])-vel[k])*16+vel[k]*(m.w===4?.35:2.85)-gravity[k]*.55*scale)/(1.25*scale);
     step(axis('x'),axis('z'));
   }
   check(s.score&&p.won&&!p.falls&&p.stars.size===3&&m.dials.every(d=>d.open),'solve '+m.level);
 }
 for(let level=1;level<=10;level++){
   if(level>1)click('continue');
   check(g.session.mode==='living'&&g.session.level===level,'next');
   if(level===6){camera(true);await shot('living-six');camera(false)}
   solve();await until(()=>g.page==='results');
   check(g.save.coins===50*level && g.save.unlocked===1,'coins');
   log('WIN '+level);
   if(level===1){
     await shot('living-win');click('restart');solve();await until(()=>g.page==='results');
     check(g.award.coins===0&&g.save.coins===50,'duplicate');
   }
 }
 check(!document.querySelector('[data-act="continue"]'),'end');
 click('living');await shot('living-complete');
 sessionStorage.setItem('finish','yes');location.reload();
})().catch(e=>console.error('MAZEQA FAILED '+e.message+' '+e.stack?.slice(0,160)))