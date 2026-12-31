import {achievementInfo, type Award} from '../game/save.ts'
import {icon} from './icons.ts'
import {stars} from './screens.ts'

export function victory(level:number,count:number,a:Award,world:boolean){
 const honors=[a.record?'Personal best':'',a.rankUp?'Rank '+a.rank:'',...a.fresh.map(i=>achievementInfo[i][0])].filter(Boolean)
 const title=world?(level===500?'Labyrinth mastered':'World '+level/50+' complete'):a.record?'Personal best':'Level complete'
 return `<section class="victory ${world?'grand':''}" role="status">
 <div class="ribbons" aria-hidden="true">${Array.from({length:world?54:30},(_,i)=>`<i style="left:${i*37%100}%;animation-delay:${(i*71%480)+160}ms;--wind:${(i%7-3)*3}vw"></i>`).join('')}</div>
 <header><small>LEVEL ${String(level).padStart(3,'0')}</small><h2>${title}</h2>${stars(count,true)}</header>
 <footer>${honors.length||world?`<div class="honors">${icon('medal')}${honors.filter(h=>h!==title).join(' &middot; ')||(world?"World trophy":"New record")}</div>`:''}
 ${a.coins||a.xp?`<div class="earnings"><span>+<b data-total="${a.coins}">0</b> coins</span><span>+<b data-total="${a.xp}">0</b> XP</span></div>`:''}</footer>
 </section>`
}
