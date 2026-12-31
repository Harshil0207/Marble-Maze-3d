// Test-only entry. Used in an isolated browser context and separate WebView package.
(async()=>{
 const key='marble-maze-3d.save', log=s=>console.log('MAZEQA '+s);
 const verify=(v,s)=>{if(!v)throw Error(s)};
 const real=Date.now.bind(Date);
 let day=20815;
 Date.now=()=>day*86400000+3600000+real()%100000;
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 const until=async f=>{for(let i=0;i<350;i++){if(f())return;await wait(100)}throw Error('timeout '+String(f))};
 const phase=sessionStorage.getItem('qa-phase');
 if(!phase)localStorage.setItem(key,JSON.stringify({version:1,settings:{mute:true,reduced:true,vibrate:false,quality:0}}));
 await until(()=>window.qaGame?.page==='home');
 const g=window.qaGame, click=id=>{
   const b=document.querySelector('[data-act="'+id+'"]');
   verify(b && !b.disabled,'action '+id+' on '+g.page); b.click();
 };
 function solve(stars=false){
   const s=g.session,p=g.sim,m=p.maze,b=p.balls[0],line=[m.start];
   for(const dest of [...(stars?m.stars:[]),...p.needed,b.goal]){
     const path=m.graph.route(line.at(-1),dest,[...m.holes,...m.portals,...(dest===b.goal?[]:[b.goal])]);
     verify(path.length,'route '+dest);line.push(...path.slice(1));
   }
   const path=m.graph.line(line), points=[path[0]];
   for(let k=1;k<path.length;k++){
     const a=path[k-1],v=path[k],n=Math.ceil(Math.hypot(v.x-a.x,v.z-a.z)/.008);
     for(let i=1;i<=n;i++)points.push({x:a.x+(v.x-a.x)*i/n,z:a.z+(v.z-a.z)*i/n});
   }
   let j=0;
   for(let i=0;i<18000&&!s.score&&!s.restartNeeded;i++){
     if(Math.hypot(b.current.x-points[j].x,b.current.z-points[j].z)<.012&&j<points.length-1)j++;
     const vel=b.body.linvel(),gravity=p.gravity.local;
     const axis=k=>(((m.w===4?10:11)*(points[j][k]-b.current[k])-vel[k])*16+vel[k]*(m.w===4?.35:2.85)-gravity[k]*.55)/1.25;
     s.update(p.world.timestep,{x:axis('x'),z:axis('z')},14,g.event);
   }
   verify(p.won&&!p.locked&&!p.needed.length&&!s.failed&&s.score,'tilt failed '+[day,m.level,j,points.length,s.time,p.falls]);
 }

 const android=!!window.AndroidMaze;
 const shot=async name=>{
   await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));await wait(520);
   log('SHOT missions-'+name);await wait(android?6000:650)
 };
 const journal=()=>g.save.missions;
 const claim=async(i,fail=false)=>{
   const id='collect:'+day+'-'+i;
   click(id);g.handle(id);await until(()=>!g.claiming);
   verify(document.querySelector('[data-act="'+id+'"]').disabled!==fail,'claim '+i)
 };
 const win=async(mode,stars)=>{
   g.home();g.start(1,mode);solve(stars);await until(()=>g.page==='results');g.home();
 };
 if(!phase){
   log('renderer '+document.querySelector('#view').dataset.renderer);
   await win('zen',true);
   verify(journal().counts.join()==='1,2,1','partial '+journal().counts);
   sessionStorage.setItem('qa-phase','partial');log('reload partial');location.reload();return
 }
 verify(journal().counts.join()==='1,2,1','reload');
 await win('classic',false);
 click('missions');
 const balance=g.save.coins;
 g.store.protectedSave=true;await claim(0,true);g.store.protectedSave=false;
 verify(g.save.coins===balance,'failed storage');
 for(const i of [0,1,2,3])await claim(i);
 verify(g.save.coins===balance+55&&journal().xp===95&&journal().weekly===3,'daily');
 if(!android)await shot('calendar');
 await claim(4);
 verify(g.save.owned.includes('trail6')&&g.save.coins===balance+115,'comet');
 day++;await until(()=>g.shownDay===day);verify(!journal().claimed&&journal().weekly===3,'midnight');
 await win('classic',true);click('missions');
 const base=g.save.coins;
 for(const i of [0,1,2])await claim(i);
 await shot('treasure');await claim(5);
 verify(g.save.coins===base+165&&journal().xp===395&&g.save.owned.includes('skin13'),'weekly '+JSON.stringify(journal()));
 log('PASS rewards '+journal().xp);
 day--;await until(()=>g.shownDay===day);verify(!document.querySelector('.ledger button:enabled'),'rollback');
 day=20819;await until(()=>g.shownDay===day);verify(journal().weekly===6,'year');
 day=20822;await until(()=>g.shownDay===day);verify(!journal().weekly&&!journal().chests&&!journal().calendar,'week');
 g.home();click('skins');click('inspect:13');click('buy:13');click('cat:trail');click('buy:6');
 verify(g.save.selected.trail===6&&g.save.selected.skin===13,'shop');
 click('cat:skin');if(!android)await shot('aurora');
 click('back');click('start');verify(g.renderer.tray.fx.trail===6,'comet');
 log('PASS missions')
})().catch(e=>console.log('MAZEQA FAILED '+e.message+' '+e.stack));
