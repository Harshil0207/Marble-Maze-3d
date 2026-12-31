import assert from 'node:assert/strict';
import R from '@dimforge/rapier3d-compat';
import {Session} from '../src/game/session.ts';
import {empty,decode,modeLevel,reward} from '../src/game/save.ts';
import {livingCount} from '../src/maze/living.ts';
import {dist} from '../src/maze/math.ts';
await R.init();
const flat={x:0,z:0}, unique=new Set();
const save=empty();
function solid(sim,point){
 let found=false;
 sim.world.forEachCollider(c=>{
   if(!c.isSensor() && c.parent()!==sim.balls[0].body && c.containsPoint({...point,y:.009}))found=true;
 });
 return found;
}
let turns=0;
for(let n=1;n<=livingCount;n++){
 for(const hz of [60,120])for(const reduced of [false,true]){
  const run=new Session(n,'living',hz),sim=run.physics,m=sim.maze,b=sim.balls[0];
  sim.reduced=reduced;
  unique.add(m.stars.join(','));
  assert.equal(sim.locked,true);
  assert.equal(sim.needed.length,3);
  const origin=m.nodes[m.start],len=Math.hypot(origin.x,origin.z);
  for(let t=0;t<hz;t++)sim.step({x:-origin.x/len,z:-origin.z/len});
  assert.ok(Math.hypot(b.current.x,b.current.z)>.226,'sealed outer wall');
  for(const [j,d] of m.dials.entries()){
   const pad=m.nodes[d.star],ratio=1-.0365/Math.hypot(pad.x,pad.z);
   const crossing={x:pad.x*ratio,z:pad.z*ratio};
   assert.ok(solid(sim,crossing),'initial wall');
   b.place(pad,m.radius+.0002);
   for(let i=0;i<4 && sim.turning===-1;i++)sim.step(flat);
   assert.equal(sim.turning,j);
   assert.equal(b.respawn,d.star);
   let k=0;
   while(sim.turning!==-1 && k++<hz*2){
    sim.step({x:1,z:-1});
    const q=sim.rings[j].rail.rotation();
    assert.ok(Math.abs(q.y-Math.sin(-d.angle/2))<1e-5,'visual and physical angle');
    assert.ok(Math.abs(sim.rings[j].latch.translation().y+.04*d.lift)<1e-5,'latch height');
    assert.ok(dist(b.current,pad)<.0001,'marble held safely');
    assert.equal(sim.falls,0);
    if(reduced && !d.open)assert.equal(Math.abs(d.angle),0);
   }
   assert.ok(d.open && b.body.isEnabled());
   assert.equal(sim.turning,-1);
   assert.equal(solid(sim,crossing),false,'crossing is clear after rotation');
   assert.equal(sim.locked,j!==2);
   assert.equal(sim.stars.size,j+1);
   turns++;
  }
  assert.equal(sim.events.filter(e=>e.type==='align').length,3);
  sim.dispose();
 }
 const record=()=>reward(save,'living',n,95000+n,{stars:3,time:25,remaining:0,falls:0},21000,50,false,1);
 assert.equal(record().coins,50);
 assert.equal(record().coins,0);
 assert.equal(modeLevel(decode(JSON.stringify(save)),'living'),Math.min(n+1,livingCount));
}
assert.equal(unique.size,livingCount);
assert.equal(save.unlocked,1);
assert.equal(save.coins,500);
console.log('PASS',turns,'safe synchronized turns at 60 and 120 Hz, reduced and normal motion, physical seals, locked goals, unique layouts, persistence and one-time rewards');