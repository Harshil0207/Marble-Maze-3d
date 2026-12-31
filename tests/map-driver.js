(async()=>{
 const wait=n=>new Promise(r=>setTimeout(r,n)),log=t=>console.log('MAZEQA '+t);
 const key='marble-maze-3d.save',android=!!window.AndroidMaze;
 const check=(v,t)=>{if(!v)throw Error(t)};
 const again=localStorage.getItem(key);
 if(!again)localStorage.setItem(key,JSON.stringify({version:1,settings:{mute:true,vibrate:false,reduced:android,quality:0},unlocked:51,coins:7,records:Object.fromEntries(Array.from({length:50},(_,i)=>['classic:'+(i+1),{time:18,stars:3}]))}));
 for(let i=0;i<1200&&!window.qaGame?.sim;i++)await wait(100);
 const g=window.qaGame,q=s=>document.querySelector(s),click=id=>q('[data-act="'+id+'"]').click();
 const shot=async t=>{await wait(android?1800:750);log('SHOT '+t);await wait(android?6000:600)};
 log('renderer '+q('#view').dataset.renderer);
 click('levels');click('layout:map');
 const pick=n=>{const el=q('.atlas-select');el.value=String(n);el.dispatchEvent(new Event('change',{bubbles:true}));check(g.world===n,'picker '+n)};
 if(!again){
   check(q('.here').textContent==='51','marker');
   pick(9);check(q('.mist')&&q('.pin').disabled,'fog');await shot('map-fog');
   for(let i=0;i<10;i++){pick(i);check(document.querySelectorAll('.pin:not(.coffer)').length===50,'count')}
   pick(0);await shot('map-prize');
   click('chest:10');click('chest:10');check(g.save.coins===32,'payout');
   click('chest:50');check(g.save.coins===132,'world payout');
   log('reload');location.reload();return
 }
 pick(0);click('chest:10');check(g.save.coins===132&&g.save.chests.length===2,'duplicate');
 click('next');click('layout:grid');check(!q('.tiles button').disabled&&q('.tiles button:nth-child(2)').disabled,'grid');
 click('layout:map');await shot('map-play');
 q('.here').click();check(g.session.level===51&&g.page==='play','launch');
 log('PASS map');
})().catch(e=>console.log('MAZEQA FAILED '+e.message+' '+e.stack))
