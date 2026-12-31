import type {Mode,Result,Save} from './save.ts';

export const monday=(day:number)=>day-(day+3)%7;
export const fresh=()=>({day:0,counts:[0,0,0],claimed:0,calendar:0,weekly:0,chests:0,xp:0});
type Journal=ReturnType<typeof fresh>;
export function journal(raw?:Partial<Journal>){
 const d=fresh();
 const safe=(x:unknown,max:number)=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0&&x<=max?x:0;
 d.day=safe(raw?.day,999999);d.claimed=safe(raw?.claimed,7);
 d.counts=d.counts.map((_,i)=>safe(raw?.counts?.[i],10));
 d.calendar=safe(raw?.calendar,127);d.weekly=safe(raw?.weekly,21);
 d.chests=safe(raw?.chests,3);d.xp=safe(raw?.xp,1e9);
 return d;
}
export function advance(j:Journal,day:number){
 if(day<=j.day)return false;
 if(monday(day)!==monday(j.day)){j.calendar=0;j.weekly=0;j.chests=0}
 j.day=day;j.claimed=0;j.counts=[0,0,0];return true
}
export function goals(day:number){
 const wins=day%2+1,stars=day%3+1;
 return [
  {text:'Finish '+wins+(wins===1?' maze':' mazes'),goal:wins,coins:10,xp:15},
  {text:'Bring home '+stars+(stars===1?' star':' stars'),goal:stars,coins:15,xp:25},
  {text:['Win without falling','Win in Classic','Finish with 2+ stars','Win a Zen maze'][day%4],goal:1,coins:20,xp:35}
 ]
}
export function recordWin(j:Journal,day:number,mode:Mode,r:Result){
 if(day<j.day||mode==='local')return;
 advance(j,day);
 const add=[1,r.stars,Number([r.falls===0,mode==='classic',r.stars>=2,mode==='zen'][day%4])];
 j.counts=goals(day).map(({goal},i)=>Math.min(goal,j.counts[i]+add[i]))
}
export const calendar=[10,15,20,25,30,35,50];
export const treasure=[
 {goal:3,coins:60,xp:75,item:'trail6',name:'Comet trail'},
 {goal:6,coins:120,xp:150,item:'skin13',name:'Aurora marble'}
];
export function available(j:Journal,day:number,i:number){
 if(day!==j.day||!Number.isInteger(i)||i<0||i>5)return false;
 if(i<3)return !(j.claimed&(1<<i))&&j.counts[i]>=goals(day)[i].goal;
 if(i===3)return j.claimed===7&&!(j.calendar&(1<<(day-monday(day))));
 return !(j.chests&(1<<(i-4)))&&j.weekly>=treasure[i-4].goal;
}
export const pending=(j:Journal,day:number)=>[0,1,2,3,4,5].some(i=>available(j,day,i));
export function collect(save:Save,day:number,i:number){
 const j=save.missions;
 if(!available(j,day,i))return;
 const slot=day-monday(day);
 let extra='';
 const {coins,xp}=i<3?goals(day)[i]:i===3?{coins:calendar[slot],xp:20}:treasure[i-4];
 if(i<3){j.claimed|=1<<i;j.weekly++}
 else if(i===3)j.calendar|=1<<slot;
 else {
   const t=treasure[i-4];j.chests|=1<<(i-4);
   if(!save.owned.includes(t.item)){save.owned.push(t.item);extra=' · '+t.name+' unlocked'}
 }
 save.coins+=coins;j.xp+=xp;
 return '+'+coins+' coins · +'+xp+' XP'+extra;
}
