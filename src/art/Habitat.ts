import {rules} from '../maze/worldRules.ts';
import type {Field} from '../maze/worldRules.ts';
import {rng,tau} from '../maze/math.ts';
type Pen=CanvasRenderingContext2D;
const disc=(c:Pen,x:number,y:number,r:number,fill=true)=>{
  c.beginPath();c.arc(x,y,r,0,tau);fill?c.fill():c.stroke();
};
const line=(c:Pen,...p:number[])=>{
  c.beginPath();c.moveTo(p[0],p[1]);
  for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);
  c.stroke();
};
const symbols=[
 'M-46 -36H46M-59 -12H59M-59 12H59M-46 36H46',
 'M-45 -46V5A45 45 0 0 0 45 5V-46H23V5A23 23 0 0 1 -23 5V-46ZM-45 -23H-23M23 -23H45',
 'M-55 -25H10C40 -25 40 -56 14 -56M-60 0H54L32 -18M54 0L32 18M-48 25H-7C24 25 24 54 0 54',
 'M-47 -34H47M-60 0H60M-47 34H47M-20 -48V-20M20 20V48',
 'M0 -57V57M-49 -28L49 28M-49 28L49 -28M-14 -45L0 -32L14 -45M-14 45L0 32L14 45',
 'M-35 0A35 35 0 1 1 35 0A35 35 0 1 1 -35 0M-14 0H14M0 -14V14',
 'M0 -57L55 0L0 57L-55 0ZM0 25L25 0L0 -25L-25 0L0 0',
 'M-48 -35L-16 0L-48 35M-10 -35L22 0L-10 35M28 -35L60 0L28 35',
 'M4 1C-14 -5 -12 26 11 22C55 17 39 -49 -9 -41C-83 -30 -58 68 8 58M25 -46L-6 -43L7 -18',
 'M-53 -27L-26 -5L0 -46L26 -5L53 -27L40 23H-40ZM-36 43H36',
];
// Local coordinates are shared with the collider center and tangent.
export function drawFields(c:Pen,w:number,pads:Field[]){
  const [,,ink,base]=rules[w];
  for(const p of pads){
    c.save(); c.translate(p.x,p.z); c.scale(p.radius/100,p.radius/100);
    if(w===2||w===3||w===7)c.rotate(Math.atan2(p.dz,p.dx));
    c.fillStyle='#1d0c0792';disc(c,0,5,100);
    const g=c.createLinearGradient(0,-100,0,100);
    g.addColorStop(0,ink);g.addColorStop(.32,base);g.addColorStop(1,base);
    c.fillStyle=g;disc(c,0,0,97);
    c.strokeStyle=ink;c.lineWidth=6;disc(c,0,0,90,false);
    c.lineWidth=3;disc(c,0,0,76,false);
    c.lineWidth=10;c.lineCap='round';c.lineJoin='round';
    c.stroke(new Path2D(symbols[w]));
    if(w===5)for(let i=0;i<8;i++){c.rotate(tau/8);line(c,0,36,0,54)}
    c.restore();
  }
}
const washes=['#592607','#250f27','#102e1a','#282545','#103957','#361609','#112d26','#110927','#151337','#361423'];

// One bounded, deterministic backdrop per viewport, repainted only on a
// resize or world change. The selected table grain remains visible beneath.
export function habitat(w:number){
  let el=document.getElementById('habitat') as HTMLCanvasElement|null;
  if(w<0){el?.remove();return}
  const ratio=Math.min(1.5,1360/Math.max(innerWidth,innerHeight));
  const width=Math.round(innerWidth*ratio),height=Math.round(innerHeight*ratio);
  if(el && el.width===width && el.height===height && el.dataset.w===String(w))return;
  if(!el){
    el=document.createElement('canvas');el.id='habitat';el.setAttribute('aria-hidden','true');
    document.body.append(el);
  }
  el.width=width;el.height=height;el.dataset.w=String(w);
  const c=el.getContext('2d');if(!c)return;
  const random=rng(1903+w),s=Math.min(width,height)/600,W=width/s,H=height/s;
  c.scale(s,s);
  const [,,ink]=rules[w];
  c.fillStyle=washes[w]+(w===0?'40':w===7?'d9':'ab');c.fillRect(0,0,W,H);
  const glow=c.createRadialGradient(W*.32,H*.35,0,W*.32,H*.35,Math.max(W,H)*.77);
  glow.addColorStop(0,ink+'36');glow.addColorStop(.55,ink+'0a');glow.addColorStop(1,'#07051173');
  c.fillStyle=glow;c.fillRect(0,0,W,H);
  c.lineCap='round';c.lineJoin='round';
  const corner=(x:number,y:number,r:number)=>{
    c.save();c.translate(x,y);c.rotate(random()*tau);c.scale(r/100,r/100);
    c.strokeStyle=ink+'80';c.fillStyle=ink+'16';c.lineWidth=1.1;
    if(w===0){
      // End-grain contour lines, interrupted at a natural split.
      for(let i=0;i<12;i++){
        c.beginPath();c.ellipse(0,0,30+i*7,21+i*5,.02*i,.13,tau);c.stroke();
      }
    }else if(w===1||w===5||w===9){
      for(const radius of [38,43,78,86,98])disc(c,0,0,radius,false);
      for(let i=0;i<48;i++){
        c.rotate(tau/48);c.lineWidth=i%4===0?2:1;
        line(c,0,i%4===0?66:72,0,78);
        if(w===5 && i%2===0){c.fillStyle='#d8814045';c.fillRect(-6,88,12,17)}
        if(w===9 && i%6===0){line(c,-9,46,0,82,9,46);disc(c,0,91,2)}
      }
      if(w===1)for(let i=0;i<3;i++){c.rotate(tau/3);c.beginPath();c.ellipse(0,0,71,24,0,0,tau);c.stroke()}
      if(w===5)for(let i=0;i<6;i++){c.rotate(tau/6);c.lineWidth=6;line(c,0,42,0,69)}
      if(w===9){c.scale(.41,.41);c.lineWidth=6;c.stroke(new Path2D(symbols[9]))}
    }else if(w===2||w===6){
      c.lineWidth=3;line(c,-90,0,80,0);
      for(let i=-4;i<=4;i++){
        c.save();c.translate(i*18,0);c.rotate(i%2?.8:-.8);
        c.fillStyle=i%3?ink+'4a':'#4ea56b80';
        c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(22,-11,67,0);
        c.quadraticCurveTo(22,15,0,0);c.fill();c.restore();
      }
      if(w===6){c.lineWidth=3;c.stroke(new Path2D(symbols[6]))}
    }else if(w===3){
      for(let i=0;i<12;i++){c.rotate(tau/12);line(c,0,0,26,45,0,100,-26,45,0,0)}
      disc(c,0,0,91,false);
    }else if(w===4){
      for(let i=0;i<6;i++){
        c.rotate(tau/6);c.lineWidth=2;
        line(c,0,0,0,95);line(c,-19,75,0,53,19,75);line(c,-12,86,0,72,12,86);
        line(c,0,46,24,14,0,0);
      }
    }else if(w===8){
      const planet=c.createRadialGradient(-21,-28,3,0,0,61);
      planet.addColorStop(0,'#c1a8fac2');planet.addColorStop(1,'#42378136');
      c.fillStyle=planet;disc(c,0,0,52);
      for(let i=0;i<5;i++){c.beginPath();c.ellipse(0,0,90+3*i,23+i,0,0,tau);c.stroke()}
    }
    c.restore();
  };
  if(w===7){
    for(let i=0;i<34;i++){
      const x=random()*W,y=random()*H;
      c.strokeStyle=i%2?'#fd59ca46':'#4fe9ec55';c.fillStyle=c.strokeStyle;c.lineWidth=2;
      line(c,x-148,y-45,x-45,y-45,x,y,x+82,y);disc(c,x+82,y,4);
    }
  }else{
    corner(20,H*.24,152);corner(W-36,H*.8,143);corner(W*.84,25,95);corner(W*.26,H-8,106);
    if(w===2||w===6){corner(W,H*.33,130);corner(4,H*.7,146)}
  }
  for(let i=0;i<(w===8?520:80);i++){
    c.fillStyle=ink+(i%3?'40':'75');disc(c,random()*W,random()*H,.6+random()**5*2);
  }
}