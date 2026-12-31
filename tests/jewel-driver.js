(async()=>{
 const wait=ms=>new Promise(r=>setTimeout(r,ms)),android=!!window.AndroidMaze;
 const log=t=>console.log('MAZEQA '+t),check=(v,t)=>{if(!v)throw Error(t)};
 const key='marble-maze-3d.save',again=localStorage.getItem(key);
 if(!again)localStorage.setItem(key,JSON.stringify({version:1,coins:500,settings:{mute:true,reduced:android,vibrate:false,quality:0}}));
 for(let i=0;i<1200&&!window.qaGame?.sim;i++)await wait(100);
 const g=window.qaGame,s=g.save,q=x=>document.querySelector(x),click=id=>q('[data-act="'+id+'"]').click();
 const shot=async name=>{await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));await wait(android?1400:550);log('SHOT jewel-'+name);await wait(android?6500:550)};
 click('skins');log('preview '+q('.turntable canvas').dataset.kind);
 if(!again){
   click('inspect:1');check(s.selected.skin===0,'inspect');
   g.store.protectedSave=true;click('buy:1');check(s.coins===500&&!s.owned.includes('skin1'),'write failure');g.store.protectedSave=false;
   click('buy:1');g.handle('buy:1');check(s.coins===425&&s.selected.skin===1,'gold');
   click('buy:0');check(s.selected.skin===0,'unequip');
   click('inspect:11');g.handle('buy:11');check(!s.owned.includes('skin11'),'locked');
   if(!android)await shot('lava');
   click('inspect:10');await shot('diamond');
   click('buy:10');check(s.coins===5&&s.selected.skin===10,'diamond');
   click('inspect:8');g.handle('buy:8');check(s.coins===5&&s.selected.skin===10,'insufficient');
   if(!android)await shot('galaxy');
   click('cat:trail');click('buy:5');log('reload');location.reload();return
 }
 check(s.coins===5&&s.selected.skin===10&&s.selected.trail===5,'reload');
 s.achievements.push(1,2);
 for(const id of [12,11]){
   click('inspect:'+id);click('buy:'+id);check(s.selected.skin===id&&s.coins===5,'medal');
   if(id===12&&!android)await shot('crystal');
 }
 const el=q('.turntable'),v=el.dataset.rotation;
 el.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight'}));check(v!==el.dataset.rotation,'rotation');
 click('back');click('start');
 if(!android){
   let reference='';
   for(const skin of [0,1,10,8,12,11]){
     s.selected.skin=skin;g.start(1,'classic');
     const p=g.sim,trace=[];
     for(let j=0;j<180;j++){
       p.step({x:Math.sin(j/22)*.47,z:Math.cos(j/15)*.51});
       const {x,y,z}=p.balls[0].current;
       trace.push([x,y,z,p.falls])
     }
     reference||=JSON.stringify(trace);
     check(JSON.stringify(trace)===reference,'physics '+skin);
   }
   log('identical traces 6 x 180');
   g.start(1,'classic');
 }
 check(g.renderer.tray.fx.trail===21&&g.page==='play','trail');
 await shot('play');
 log('PASS jewels')
})().catch(e=>console.log('MAZEQA FAILED '+e.message+' '+e.stack))
