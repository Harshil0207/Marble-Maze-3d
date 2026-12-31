// Test-only entry. Used in an isolated browser context and separate WebView package.
(async()=>{
 const key='marble-maze-3d.save', log=s=>console.log('MAZEQA '+s);
 const verify=(v,s)=>{if(!v)throw Error(s)};
 const real=Date.now.bind(Date);
 let day=20817;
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
 if(!phase){
   click('settings'); click('guide');
   verify(document.querySelector('#guide').open,'open guide');
   const back=()=>window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape'}));
   back();verify(!document.querySelector('#guide').open && g.page==='settings','close guide');
   back();verify(g.page==='home','window back');log('BACK PASS');
 }
 const stored=()=>JSON.parse(localStorage.getItem(key));
 const snap=async name=>{await wait(550);
   for(const span of document.querySelectorAll('.list .row > span')){
     const a=span.getBoundingClientRect(),b=span.parentElement.getBoundingClientRect();
     verify(a.top>=b.top-1&&a.bottom<=b.bottom+1,'clipped row '+name);
   }log('SHOT '+name);await wait(window.AndroidMaze?5500:650)};
 const home=()=>{if(g.page!=='home')g.home()};
 const start=()=>{home(); click('daily');click('mode:daily');verify(g.session.day===day,'wrong day')};
 // Steer only. The actual sensors, gate, score and completion handlers remain active.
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
 async function win(expected,streak){
   const s=g.session;
   solve();
   await until(()=>g.page==='results');
   const a=stored();
   verify(a.coins===expected&&a.streak===streak&&a.unlocked===1,'reward '+JSON.stringify([day,a.coins,a.streak,a.unlocked]));
   verify(a.records['daily:'+s.day]?.seed===s.seed&&!a.records['classic:1'],'isolated record');
   log('WIN '+[s.day,s.level,s.seed,a.coins,a.streak,s.score.time].join(' '));
 }
 if(!phase){
   log('START '+document.querySelector('#view').dataset.renderer);
   click('daily');await snap('daily-start');
   day++;await until(()=>document.querySelector('.daily').textContent.includes('Level '+(8+day*71%292)));
   day--;await until(()=>g.shownDay===day);
   click('mode:daily');
   const old=g.session;
   old.started=true;
   for(let i=1;i<=3;i++){
     const p=g.sim,m=p.maze;
     p.balls[0].place(m.nodes[m.holes[0]],m.radius);
     for(let t=0;t<70;t++)old.update(1/60,{x:0,z:0},14,g.event);
     verify(old.lives===3-i,'heart');
   }
   await until(()=>g.session!==old);
   verify(g.session.seed===old.seed&&g.session.lives===3&&g.save.coins===0&&!g.save.lastDate&&!Object.keys(g.save.records).length,'failed run isolation');
   log('FAILURE RESET PASS');
   await win(100,1);await snap('daily-win');
   click('restart');await win(100,1);
   verify(!g.award.coins,'duplicate');
   sessionStorage.setItem('qa-phase','reload');location.reload();return;
 }
 verify(stored().coins===100&&g.save.streak===1,'reload');
 start();await win(100,1);
 for(let n=2;n<=7;n++){day++;start();await win(n*100,n)}
 verify(g.save.achievements.includes(7)&&g.save.bestStreak===7,'Daily Master');
 home();click('daily');await snap('daily-week');
 day+=2;await until(()=>g.shownDay===day);
 verify(document.querySelector('.daily').textContent.includes('Streak · 0 days'),'gap');
 click('mode:daily');day++;await win(800,1);
 click('restart');verify(g.page==='daily','rollover replay');
 click('mode:daily');await win(900,2);
 verify(g.save.bestStreak===7,'best streak');
 home();click('medals');verify(document.querySelectorAll('.medals .row').length===19,'medal count');
 click('filterMedals');verify(!document.querySelector('.medals .earned'),'filter');await snap('medals');
 home();click('modes');verify(document.querySelectorAll('.list .row').length===10,'modes');await snap('modes');
 for(const mode of ['zen','time','local','endless','hardcore','expert','perfect','classic']){
   home();click('modes');click('mode:'+mode);verify(g.session.mode===mode&&g.session.lives===3,'mode '+mode);
   verify(!!document.querySelector('#watch')===(mode!=='zen'),'watch '+mode);
   verify(!!document.querySelector('[data-act="hint"]')===(mode!=='hardcore'),'hint '+mode);
   if(mode==='time'||mode==='perfect'){
     g.session.started=true;g.session.update(999,{x:0,z:0},14,g.event);
     await until(()=>g.page==='results');
     verify(g.session.failed&&g.save.coins===900&&!g.save.records[mode+':1'],'time out '+mode);
     click('restart');
   }
   if(mode==='expert'||mode==='perfect'){
     const s=g.session;
     try {solve()} catch(e){if(!s.failed)throw e}
     await until(()=>g.page==='results');
     verify(s.failed&&s.score.stars<3&&!g.save.records[mode+':1'],'star rule '+mode);
     click('restart');
   }
   if(mode==='endless'){
     const seed=g.session.seed;click('restart');
     verify(g.session.seed===seed,'endless restart');
   }
   solve(['expert','perfect','classic'].includes(mode));
   await until(()=>g.page==='results');
   if(mode==='local'){
     click('pass');verify(g.session.first&&g.save.duels===0,'player 2');
     solve();await until(()=>g.page==='results');verify(g.save.duels===1,'duel');
   }else if(mode==='endless'){
     click('continue');verify(g.session.sequence===2&&g.save.longest===1,'sequence');
   }else{
     verify(g.save.records[mode+':1'],'record '+mode);
     home();click('modes');click('mode:'+mode);verify(g.session.level===2,'resume '+mode);
   }
   if(mode!=='classic')verify(g.save.unlocked===1&&g.save.coins===900,'progress leaked '+mode);
   log('MODE PASS '+mode);
 }
 home();g.s.reduced=false;g.s.ghost=true;
 verify(stored().ghosts[0].path.length>10,'saved ghost');
 g.start(1,'classic');
 verify(g.session.replay,'ghost loaded');
 g.session.update(.125,{x:.3,z:0},14,g.event);
 verify(g.sim.ghost,'ghost playback');
 click('pause');click('vault');
 verify(g.sim.vault && g.sim.locked && g.sim.needed.length===3,'vault lock');
 click('restart');verify(g.sim.vault,'vault restart');
 window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyC'}));
 await wait(700);await snap('vault');
 window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyC'}));
 const coins=g.save.coins;
 solve();await until(()=>g.page==='results');
 verify(g.save.vaults[1] && g.save.coins>=coins+40 && g.award.xp>=75,'vault reward');
 await snap('vault-win');
 click('restart');solve();await until(()=>g.page==='results');
 verify(!g.award.bonus.some(b=>b.includes('Vault')) && g.award.xp===0,'vault replay');
 home();click('medals');verify(document.querySelector('.career'),'career');
 await snap('career');
 home();click('skins');click('cat:trail');click('buy:3');
 verify(stored().selected.trail===3,'trail buy');
 click('buy:4');verify(stored().selected.trail===4,'prism claim');
 await snap('prism');
 log('VAULT GHOST XP SHOP PASS');
 log('PASS daily replay reload streak gap rollover modes achievements');
})().catch(e=>console.error('MAZEQA FAILED '+e.message+' '+e.stack?.slice(0,180)));