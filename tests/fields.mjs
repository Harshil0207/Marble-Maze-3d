import assert from 'node:assert/strict';
import R from '@dimforge/rapier3d-compat';
import {generate} from '../src/maze/generate.ts';
import {Session} from '../src/game/session.ts';
import {fields,rules} from '../src/maze/worldRules.ts';
await R.init();
let count=0;
for(let n=1;n<=500;n++){
 const m=generate(n),list=fields(m);
 assert.ok(list.length,'no markings '+n);
 for(const p of list){
  assert.ok(m.way.includes(p.i)&&p.radius>.012&&p.radius<=.024);
  assert.ok(![m.start,m.goal,...m.stars,...m.cuts,m.checkpoint,m.magnet,...m.portals,...m.switches,m.key,m.rotor].includes(p.i));
  if(m.w===5||m.w===6)assert.ok(m.way.indexOf(p.i)<m.way.indexOf(m.w===5?m.rotor:m.bridge));
  count++;
 }
}
console.log('PASS placement across all 500 levels, '+count+' markings');
const flat={x:0,z:0};
for(const hz of [60,120])for(let w=0;w<10;w++){
 const n=w*50+1;
 const sim=new Session(n,'classic',hz).physics,control=new Session(n,'zen',hz).physics;
 const pad=sim.fields[0],{dx,dz}=pad;
 assert.equal(control.fields.length,0);
 const trial=p=>{
   const b=p.balls[0],v=w===3?{x:-dz*.18,z:dx*.18}:w===7||w===0||w===4?{x:dx*.15,z:dz*.15}:flat;
   b.place({x:pad.x+([1,8].includes(w)?.009:0),z:pad.z},p.maze.radius);b.grounded=true;
   b.body.setLinvel({...v,y:0},true);
   for(let k=0;k<hz/15;k++)p.step(flat);
   return b.body.linvel();
 };
 const a=trial(sim),b=trial(control),speed=v=>Math.hypot(v.x,v.z);
 assert.ok(sim.events.some(e=>e.type==='field'),rules[w][0]);
 if([0,3,4].includes(w))assert.ok(speed(a)<speed(b),rules[w][0]);
 if(w===1)assert.ok(a.x<b.x);
 if(w===2||w===7)assert.ok((a.x-b.x)*dx+(a.z-b.z)*dz>.001,rules[w][0]);
 if(w===8)assert.ok(a.z>b.z);
 if(w===5){
   for(let j=0;j<hz/2;j++)sim.step(flat);
   assert.equal(sim.rotorDepth,1);assert.ok(sim.fieldUntil>sim.clock);
   sim.clock=9.7;sim.step(flat);assert.equal(sim.rotorDepth,0);
 }
 if(w===6){
   const m=sim.maze;sim.balls[0].place(m.nodes[m.bridge],m.radius);
   for(let j=0;j<hz*2;j++)sim.step(flat);
   assert.equal(sim.bridgeClock,-1);assert.equal(sim.bridgeDepth,0);
   sim.clock=9;sim.step(flat);assert.ok(sim.bridgeClock>=0);
 }
 if(w===9){
   const m=sim.maze,ball=sim.balls[0];assert.equal(ball.respawn,pad.i);
   ball.place(m.nodes[m.holes[0]],m.radius);
   for(let j=0;j<hz;j++)sim.step(flat);
   assert.equal(sim.falls,1);
   assert.ok(Math.hypot(ball.current.x-pad.x,ball.current.z-pad.z)<.004);
 }
 console.log('PASS',hz,rules[w][0],speed(a).toFixed(4),speed(b).toFixed(4));
 sim.dispose();control.dispose();
}
for(const mode of ['daily','endless','local','hardcore','expert','perfect','time','living']){
 const p=new Session(1,mode,60).physics;assert.equal(p.fields.length,0);p.dispose()
}
console.log('PASS isolated challenge rules');