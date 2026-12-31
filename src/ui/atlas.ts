import {worlds} from '../maze/math.ts';
import {modeLevel,type Mode,type Save} from '../game/save.ts';
import {icon} from './icons.ts';

export function prize(s:Save,n:number){
  if(!Number.isInteger(n)||n<10||n>500||n%10||s.chests.includes(n)||!s.records['classic:'+n])return 0;
  return n%50===0?100:25;
}

const colors=['#246d57','#8c4331','#598138','#32758a','#5098c2','#ac541c','#36836c','#5b42bc','#374082','#963549'];
const step=59,height=56*step;
const x=(i:number)=>.5+.305*Math.sin(i*Math.PI/3.7);
const y=(i:number)=>(i+1)*step;

// Paint once per world. The interactive pieces live on a separate perspective plane.
function carve(canvas:HTMLCanvasElement,w:number,reached:number){
  const c=canvas.getContext('2d')!;
  canvas.width=760;canvas.height=height;
  c.scale(2,1);
  const g=c.createLinearGradient(0,0,380,0);
  ['#1c0b06df',colors[w]+'96','#e8ac5944',colors[w]+'96','#1c0b06df'].forEach((v,i)=>g.addColorStop(i/4,v));
  c.fillStyle=g;c.fillRect(0,0,380,height);
  // Carved contours and little groves along the banks.
  for(let i=0;i<55;i++){
    const side=x(i)>.5?1:-1;
    c.save();c.translate(side>0?46:334,y(i));c.scale(side,1);
    c.strokeStyle='#ffdb9140';c.lineWidth=1;
    for(let j=0;j<4;j++){c.beginPath();c.ellipse(-27,0,46+j*7,25+j*6,.3,0,7);c.stroke()}
    if(i%3===1)for(const [a,b,r] of [[16,-9,1.25],[0,8,1],[35,10,.75]]){
      c.save();c.translate(a,b);c.scale(r,r);
      c.fillStyle='#210f0877';c.beginPath();c.ellipse(3,5,14,5,0,0,7);c.fill();
      c.fillStyle='#6e3218';c.fillRect(-2,-8,4,13);
      for(let t=0;t<3;t++)for(const d of [-1,1]){
        c.fillStyle=d===1?'#162f30':t===2?'#cddd98':w===4?'#a4efff':'#679669';
        c.beginPath();c.moveTo(0,-t*8);c.lineTo(d*(12-t*2),-t*8);c.lineTo(0,-19-t*7);c.fill();
      }
      c.restore()
    }
    c.restore()
  }
  c.lineCap='round';
  for(const [width,color,end] of [[22,'#ffdc9080',54],[19,'#321507',54],[12,'#936137',54],[3,'#f2cc82',54],[11,'#ffbd36',reached],[4,'#fff1ac',reached]] as const){
    c.beginPath();c.setLineDash(width===3?[3,10]:[]);
    for(let k=0;k<=end*20;k++)c.lineTo(x(k/20)*380,y(k/20));
    c.lineWidth=width;c.strokeStyle=color;c.stroke()
  }
}

export function atlas(root:HTMLElement,s:Save,w:number,mode:Mode,dir:number,still:boolean,scroll?:number){
  const view=root.querySelector<HTMLElement>('.atlas')!;
  const first=w*50+1,selected=modeLevel(s,mode),limit=Math.max(selected,s.unlocked),locked=limit<first;
  const picker=root.querySelector<HTMLSelectElement>('.atlas-select')!;
  picker.innerHTML=worlds.map((name,i)=>'<option value="'+i+'">'+(i+1)+' · '+name+(limit<=50*i?' · Locked':'')+(s.chests.length<50&&Array.from({length:5},(_,j)=>prize(s,i*50+10*j+10)).some(Boolean)?' · Treasure':'')+'</option>').join('');
  picker.value=String(w);
  picker.options[w].textContent='World '+(w+1)+(locked?' · Locked':picker.options[w].textContent?.includes('Treasure')?' · Treasure':' · Travel');
  const isMap=root.querySelector('.levels')!.classList.contains('mapping');
  root.querySelectorAll('[data-act^="layout:"]').forEach(b=>b.setAttribute('aria-pressed',String(b.getAttribute('data-act')===('layout:'+(isMap?'map':'grid')))));
  root.querySelector('.heading h2')!.textContent=isMap?'World map':'Level select';
  if(!isMap){view.replaceChildren();return}
  const slot=(n:number)=>n+Math.floor(n/10);
  let html='<canvas aria-hidden="true"></canvas>';
  for(let i=0;i<55;i++){
    const chest=i%11===10,n=first+i-Math.floor(i/11)-(chest?1:0);
    const value=prize(s,n),done=s.chests.includes(n),best=s.records[mode+':'+n];
    const label=chest?(done?'Collected':value?'Claim +'+value:'Classic '+n):'Level '+n+(n>limit?', locked':best?', '+best.stars+' stars':'');
    const state=chest?'coffer '+(done?'opened':value?'ready':''):n===selected?'here':best?'cleared':'';
    html+='<button class="pin '+state+'" style="left:'+x(i)*100+'%;top:'+y(i)+'px" data-act="'+(chest?'chest':'level')+':'+n+'" aria-label="'+label+(chest?' · Chest '+n:'')+'" '+((chest?!value:n>limit)?'disabled':'')+'>'+
      (chest?'<i><em></em></i><b>'+label+'</b>':'<span>'+n+'</span>'+(n>limit?icon('lock'):best?'<b>'+'★'.repeat(best.stars)+'</b>':''))+'</button>'
  }
  view.innerHTML='<div class="trail-map" style="height:'+height+'px">'+html+'</div>'+(locked?'<div class="mist" aria-hidden="true">'+icon('lock')+'</div>':'');
  const board=view.firstElementChild as HTMLElement;
  carve(board.querySelector('canvas')!,w,slot(Math.min(49,limit-first)));
  const target=board.querySelector<HTMLElement>('.ready,.here');
  view.scrollTop=scroll??Math.max(0,(target?.offsetTop??0)-view.clientHeight*.38);
  board.style.transformOrigin='50% '+(view.scrollTop+view.clientHeight/2)+'px';
  view.onkeydown=e=>{
    if(!['ArrowUp','ArrowDown','Home','End'].includes(e.key))return;
    const pins=Array.from(view.querySelectorAll<HTMLButtonElement>('.pin:enabled'));
    if(!pins.length)return;
    const i=pins.indexOf(document.activeElement as HTMLButtonElement);
    const dest=e.key==='Home'?0:e.key==='End'?pins.length-1:i+(e.key==='ArrowDown'?1:-1);
    e.preventDefault();
    const goal=pins[Math.min(pins.length-1,Math.max(0,dest))];
    goal.focus({preventScroll:true});
    view.scrollTo({top:goal.offsetTop-view.clientHeight/2,behavior:still?'instant':'smooth'});
  };
  if(!still)board.animate([{transform:'perspective(850px) translate3d('+dir*75+'px,0,-110px) rotateY('+dir*12+'deg)'},{transform:'perspective(850px) translateZ(0) rotateY(0deg)'}],{duration:460,easing:'cubic-bezier(.2,.7,.25,1)'});
}
