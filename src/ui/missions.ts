import {calendar,treasure,available,goals,monday} from '../game/missions.ts';
import {career,type Save} from '../game/save.ts';
import {icon} from './icons.ts';
import {panel,header,coin} from './screens.ts';

export function missionBoard(save:Save,day:number){
 const j=save.missions,slot=day-monday(day);
 const action=(i:number,text:string,done:boolean,cls='')=>
   '<button class="'+cls+'" data-act="collect:'+day+'-'+i+'" '+(available(j,day,i)?'':'disabled')+'>'+text+
   '<b>'+(done?'Collected':available(j,day,i)?'Claim':'Locked')+'</b></button>';
 const list=goals(day).map((m,i)=>action(i,
   icon(['play','star','medal'][i])+'<span><strong>'+m.text+'</strong><small>'+j.counts[i]+'/'+m.goal+' · '+m.coins+' coins + '+m.xp+' XP</small>'+
   '<progress aria-label="'+m.text+'" value="'+j.counts[i]+'" max="'+m.goal+'"></progress></span>',!!(j.claimed&(1<<i)),'task')).join('');
 const week=calendar.map((amt,i)=>'<span class="'+(i===slot?'now':i<slot?'past':'')+'">'+
   ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][i]+'<b>'+((j.calendar&(1<<i))?'✓':i<slot?'–':'+'+amt)+'</b></span>').join('');
 const boxes=treasure.map((t,i)=>action(i+4,
   '<i aria-hidden="true"></i><strong>'+t.goal+' missions</strong><small>'+t.coins+' coins + '+t.xp+' XP</small><small>'+t.name+(save.owned.includes(t.item)?' ✓':'')+'</small>',
   !!(j.chests&(1<<i)),'treasure '+((j.chests&(1<<i))?'looted':''))).join('');
 return panel(header('Daily missions')+
   '<div class="purse">'+coin(save.coins)+'<strong>'+career(save).xp+' XP</strong><time id="reset-clock"></time></div>'+
   '<div class="payout" role="status">'+(day<j.day?'Clock moved back. Restore the UTC date to resume.':'Win solo mazes · Replays count · Resets 00:00 UTC')+'</div>'+
   '<div class="ledger">'+list+
   '<h3>Seven-day calendar</h3><div class="stamp">'+week+'</div>'+
   action(3,'<span>Claim all 3 today<small>+'+calendar[slot]+' coins + 20 XP</small></span>',!!(j.calendar&(1<<slot)),'task')+
   '<h3>Weekly treasure · '+j.weekly+' claimed</h3><div class="prizes">'+boxes+'</div>'+
   '<small>Claim before Monday 00:00 UTC. Cosmetics unlock once in Collection. Coins and XP return each week.</small></div>','missions')
}
