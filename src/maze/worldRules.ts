import type {Maze} from './generate.ts';
import {dist} from './math.ts';

// Palette, symbol and spoken description share the same world index.
export const rules=[
  ['Resin strips','Amber ridges slow your roll.','#ffc15b','#733212'],
  ['Copper wells','Copper rings pull toward the center.','#ffb085','#53203a'],
  ['Bamboo wind','Green arrows carry you in gusts.','#afffba','#18533b'],
  ['Fluted stone','Parallel grooves reduce sideways drift.','#fff5bc','#424b69'],
  ['Snow grips','Release tilt on snowflakes to brake.','#c2faff','#17628b'],
  ['Steam valves','Step on a gear to lower the arm for 6s.','#ffcf77','#7c2b10'],
  ['Temple wards','A jade seal protects the bridge for 8s.','#91ffca','#0b4a43'],
  ['Pulse lanes','Follow the pink arrows for a speed burst.','#ff92e8','#461566'],
  ['Orbit wells','Violet spirals bend your roll clockwise.','#dcc4ff','#382174'],
  ['Crown anchors','Touch a crown to set a return point.','#ffe179','#651832'],
] as const;
export type Field={i:number;x:number;z:number;dx:number;dz:number;radius:number};
export function fields(m:Maze):Field[]{
  if(m.dials)return [];
  const taken=new Set([...m.cuts,...m.stars,...m.switches,...m.portals,m.rotor,m.magnet,m.key,m.checkpoint,m.start,m.goal]);
  const path=m.way, pads:Field[]=[];
  const focus=m.w===5?path.indexOf(m.rotor)-2:m.w===6?path.indexOf(m.bridge)-2:-1;
  const targets=m.w===5||m.w===6?[focus]:m.w===9?[.83*path.length]:[.24*path.length,.75*path.length];
  const open=path.slice(1,-1).filter(i=>!taken.has(i));
  for(const target of targets){
    const merit=(i:number)=>{
      const k=path.indexOf(i);
      return Math.abs(k-target)+(focus>=0&&k>=focus+2?path.length:0);
    };
    const i=open.filter(i=>pads.every(p=>dist(p,m.nodes[i])>.066)).sort((a,b)=>merit(a)-merit(b))[0];
    if(i===undefined)break;
    const at=m.nodes[i],next=m.nodes[path[path.indexOf(i)+1]],d=dist(at,next);
    pads.push({i,...at,dx:(next.x-at.x)/d,dz:(next.z-at.z)/d,radius:Math.min(.024,m.safe.at(at)-.001)});
  }
  return pads;
}