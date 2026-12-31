import { arc, polar, tau, generatorVersion } from './math.ts';
import type { Point } from './math.ts';
import type { Maze } from './generate.ts';
import { Graph, Clearance } from './graph.ts';
import type { Edge } from './topology.ts';

export interface Dial {
  rail: Point[];
  latch: Point[];
  turn: number;
  star: number;
  angle: number;
  elapsed: number;
  lift: number;
  open: boolean;
}
// Signed lane distances in 15-degree steps. A positive run goes clockwise.
// The ten chapters use the matching campaign material, with distinct routes.
const routes = [
  [4,-5,6],[-6,7,-5],[8,6,-7],[-9,5,8],[7,-10,9],
  [-10,-8,6],[11,-6,-9],[-8,12,-10],[12,9,11],[-13,11,-12],
];
export const livingCount=routes.length;
export function livingMaze(level:number):Maze{
  if(!Number.isInteger(level)||level<1||level>livingCount)throw Error('Invalid labyrinth');
  const w=level-1, step=tau/24, id=(lane:number,s:number)=>24*lane+(s%24+24)%24;
  const startSlot=(6+w*5)%24, start=id(0,startSlot), goal=72;
  const radii=[.255,.182,.109],nodes:Point[]=[],walls:Point[][]=[],edges:Edge[]=[];
  const outline=arc(.29).slice(0,-1),stars:number[]=[],holes:number[]=[],dials:Dial[]=[];
  const link=(a:number,b:number,path:Point[],radial=false)=>edges.push({a,b,path,radial,wall:[],open:true});
  for(const r of radii)for(let j=0;j<24;j++)nodes.push(polar(r,j*step));
  nodes.push({x:0,z:0});
  let at=startSlot;
  for(const [lane,n] of routes[w].entries()){
    const radius=radii[lane],sign=Math.sign(n),end=at+n,star=id(lane,end);
    const stop=(end+sign*1.5)*step;
    walls.push([polar(radius-.026,stop),polar(radius+.026,stop)]);
    // Later lanes alternate short timber fins. Keep a clear center line.
    if(w>=2)for(let j=3;j<Math.abs(n)-1;j+=w>=6?3:5){
      const side=(lane+j+w)%2?1:-1,a=(at+j*sign)*step;
      walls.push([polar(radius+side*.029,a),polar(radius+side*.018,a)]);
    }
    for(let j=0;j<24;j++){
      if(id(lane,j)===id(lane,end+(sign===1?1:-2)))continue;
      link(id(lane,j),id(lane,j+1),arc(radius,j*step,(j+1)*step));
    }
    // Leave a continuous clear route from the entry to each star.
    holes.push(id(lane,at-sign*3));
    if(w>=2)holes.push(id(lane,end+sign*4));
    if(w>=5 && lane<2)holes.push(id(lane,at-sign*6));
    stars.push(star);
    const r=radius-.0365, turn=sign*(4+((w+lane*3)%6))*step;
    const gap=.029/r,parked=end*step-turn;
    dials.push({rail:arc(r,parked+gap,parked+tau-gap),latch:arc(r,parked-gap,parked+gap),
      star,turn,angle:0,elapsed:0,lift:0,open:false});
    const to=lane===2?goal:id(lane+1,end);
    link(star,to,[nodes[star],nodes[to]],true);
    at=end;
  }
  const graph=new Graph({outline,nodes,edges,start,goal});
  const bounds=[...walls,[...outline,outline[0]]];
  const safe=new Clearance([...bounds,...dials.map(d=>d.rail.map(p=>({
    x:p.x*Math.cos(d.turn)-p.z*Math.sin(d.turn),z:p.x*Math.sin(d.turn)+p.z*Math.cos(d.turn)
  })))]);
  return {level,w,nodes,walls,bounds,outline,graph,safe,stars,holes,start,goal,dials,
    seed:95000+level,version:generatorVersion,method:'Living Labyrinth',attempt:0,kind:0,
    radius:.009,target:45+5*w,cuts:[...holes,goal],way:graph.route(start,goal,holes),
    gate:goal,key:-1,checkpoint:-1,rotor:-1,bridge:-1,magnet:-1,portals:[],switches:[]};
}