import {hue,sphere,featured} from './Jewels.ts';
import {drawFields} from './Habitat.ts';
import {rules} from '../maze/worldRules.ts';
import type { Physics } from '../physics/World.ts';
import { bore, hintPath } from '../maze/generate.ts';
import { colors, finishes } from './Materials.ts';
import type { Maps } from './Materials.ts';
import { samples, tau } from '../maze/math.ts';
import type { Point } from '../maze/math.ts';

const hex = (n:number) => '#' + n.toString(16).padStart(6,'0');
function poly(points:Point[], closed=false) {
  const path = new Path2D();
  points.forEach((p,i) => i ? path.lineTo(p.x,p.z) : path.moveTo(p.x,p.z));
  if (closed) path.closePath();
  return path;
}
function disk(c:CanvasRenderingContext2D,p:Point,r:number,fill:string|CanvasGradient,edge?:string) {
  c.beginPath(); c.arc(p.x,p.z,r,0,tau);
  c.fillStyle=fill; c.fill();
  if(edge){ c.lineWidth=.0016; c.strokeStyle=edge; c.stroke(); }
}

// Board geometry is rasterized once. Moving pieces read the live Rapier scene.
export class CanvasRenderer {
  victory=0;
  quality=1;
  gl:{domElement:HTMLCanvasElement};
  private ctx:CanvasRenderingContext2D;
  private board=document.createElement('canvas');
  private sim!:Physics;
  private home=false;
  private theme=0;
  private skin=0;
  private jewel=document.createElement("canvas");
  private focus=0;
  private hint=0;
  private trail:Point[]=[];
  private rings:{rail:Path2D;latch:Path2D}[]=[];
  private flash={id:-1,t:0,color:''};
  private route:Point[]=[];
  tray={
    fixtures:{reveal:()=>{this.hint=4;}},
    fx:{trail:0, burst:0,
      showHint:()=>{this.hint=4;},
      fail:(id:number)=>{this.flash={id,t:.45,color:'#ff6552'};},
      celebrate:(id:number,_finish:boolean)=>{this.flash={id,t:.45,color:['#ffcd38','#ff9181','#59ffe3'][this.tray.fx.burst]};}
    }
  };
  constructor(canvas:HTMLCanvasElement,private maps:Maps|undefined,private stage:HTMLElement){
    this.gl={domElement:canvas};
    const ctx=canvas.getContext('2d');
    if(!ctx)throw Error('Canvas 2D unavailable. Allow canvas drawing in your browser and reload.');
    this.ctx=ctx;
    canvas.dataset.renderer='canvas2d';
  }
  private bounds!:DOMRect;
  private extentX=0;
  private extentZ=0;
  setQuality(q:number){this.quality=q;this.resize();}
  resize(){
    const ratio=Math.min(devicePixelRatio,[1,1.5,2][this.quality]);
    const el=this.gl.domElement;
    this.bounds=this.stage.getBoundingClientRect();
    const w=Math.round(innerWidth*ratio),h=Math.round(innerHeight*ratio);
    if(el.width!==w)el.width=w;
    if(el.height!==h)el.height=h;
  }
  load(sim:Physics,theme:number,skin:number,home:boolean){
    this.ctx.canvas.style.transform='';
    this.sim=sim; this.home=home; this.theme=theme; this.skin=skin;
    if(featured.includes(skin)){this.jewel.width=this.jewel.height=96;sphere(this.jewel,skin,colors[skin],.55,.15)}
    this.rings=(sim.maze.dials??[]).map(d=>({rail:poly(d.rail),latch:poly(d.latch)}));
    this.hint=this.flash.t=0;this.trail=[];
    const m=sim.maze, palette=finishes[theme].map(hex);
    this.extentX=Math.max(...m.outline.map(p=>Math.abs(p.x)));
    this.extentZ=Math.max(...m.outline.map(p=>Math.abs(p.z)));
    this.route=home?samples(m.graph.line([m.start,30,29,30,m.start,32,33,32,m.start]),.002):[];
    if(home && theme===0 && this.maps?.art['oak-demo'])return;
    const size=this.board.width=this.board.height=[1024,1536,2048][this.quality];
    const c=this.board.getContext('2d')!;
    c.translate(size/2,size/2); c.scale(size,size);
    const outline=poly(m.outline,true);
    c.lineJoin=c.lineCap='round';
    const stroke=(p:Path2D,w:number,color:string,dy=0)=>{
      c.save(); c.translate(0,dy); c.lineWidth=w; c.strokeStyle=color; c.stroke(p); c.restore();
    };
    const brass=c.createLinearGradient(-.26,-.18,.27,.22);
    for(const [i,col] of ['#b97024','#fff1a1','#df882b','#fff3b2','#b3691e','#ffcf61'].entries())
      brass.addColorStop(i/5,col);
    const band=(w:number,color:string|CanvasGradient,dy:number)=>{
      c.save();c.translate(0,dy);c.strokeStyle=color;c.lineWidth=w;c.stroke(outline);c.restore();
    };
    c.save();c.shadowColor='#130500ce';c.shadowBlur=38;c.shadowOffsetY=28;
    band(.047,'#391406',.021);c.restore();
    band(.049,'#673014',.018); band(.049,brass,.015);band(.049,'#35120c',.013);
    band(.049,palette[2],.011);band(.049,brass,.005);band(.049,'#47150c',.003);
    band(.049,palette[2],0);band(.048,brass,-.006);band(.045,palette[2],-.006);
    band(.036,brass,-.006);band(.034,palette[2],-.006);
    c.fillStyle=palette[0]; c.fill(outline);
    c.save(); c.clip(outline);
    if(this.maps){
      c.globalAlpha=theme>=7?.25:.83;
      const wood=theme===2?this.maps.bamboo:theme===3?this.maps.stone:this.maps.oak;
      c.drawImage(wood.image,-.34,-.34,.68,.68);
      c.globalAlpha=1;
    }
    const wash=c.createLinearGradient(-.3,-.3,.32,.32);
    wash.addColorStop(0,'#fff3bc47'); wash.addColorStop(1,'#481c112e');
    c.fillStyle=wash; c.fill(outline);
    drawFields(c,m.w,sim.fields);
    for(const i of m.cuts) {
      const p=m.nodes[i], r=bore(m,i);
      const lip=c.createLinearGradient(p.x,p.z-r,p.x,p.z+r);
      lip.addColorStop(0,'#743615');lip.addColorStop(.6,'#b46435');lip.addColorStop(1,'#ffe1a9');
      disk(c,p,r+.002,lip);
      const hole=c.createRadialGradient(p.x,p.z+.006,.002,p.x,p.z+.006,r*1.5);
      hole.addColorStop(0,'#08070a');hole.addColorStop(.7,'#110c0f');hole.addColorStop(1,'#622b17');
      disk(c,p,r,hole);
    }
    c.restore();
    band(.013,'#43170885',.003);band(.011,palette[2],-.002);band(.009,palette[1],-.006);
    band(.002,brass,-.006);
    // Distribute slotted brass fasteners by arc length, including polygonal rims.
    const rim=samples([...m.outline,m.outline[0]],.003);
    for(let i=0;i<18;i++){
      const p=rim[Math.floor(rim.length*(i+.5)/18)], len=Math.hypot(p.x,p.z);
      const x=p.x+.014*p.x/len,z=p.z+.014*p.z/len-.006;
      const gold=c.createRadialGradient(x-.002,z-.002,.0003,x,z,.005);
      gold.addColorStop(0,'#fffbc6');gold.addColorStop(.55,'#edb245');gold.addColorStop(1,'#94500d');
      disk(c,{x,z},.005,gold,'#632609');
      c.save();c.translate(x,z);c.rotate(i*1.46);c.fillStyle='#64340e';c.fillRect(-.003,-.0006,.006,.0012);c.restore();
    }
    const rails=new Path2D();
    for(const wall of m.walls) rails.addPath(poly(wall));
    c.save();c.shadowColor='#401100ab';c.shadowBlur=14;c.shadowOffsetX=8;c.shadowOffsetY=10;
    stroke(rails,.009,'#4c1b0eaa');c.restore();
    stroke(rails,.010,'#58210d99',.001);
    for(let layer=0;layer<9;layer++){
      stroke(rails,.0095,layer===0?'#57210e':palette[2],-layer*.00094);
    }
    stroke(rails,.009,palette[1],-.008);
    if(this.maps){
      const grain=c.createPattern(this.maps.oak.image,'repeat');
      if(grain){
        grain.setTransform(new DOMMatrix().scale(.00028,.00016));
        c.save();c.translate(0,-.008);c.globalCompositeOperation='multiply';
        c.strokeStyle=grain;c.lineWidth=.008;c.stroke(rails);c.restore();
      }
    }
    stroke(rails,.0076,'#ffd58938',-.0084);
    stroke(rails,.0013,'#fff3ba99',-.0116);
  }
  private sphere(c:CanvasRenderingContext2D,r:number,i:number,time:number,reduced:boolean) {
    c.save(); c.scale(r,r);
    c.save();c.translate(.16,.55);c.scale(1.55,1.1);
    const shadow=c.createRadialGradient(0,0,.14,0,0,1);
    shadow.addColorStop(0,'#1b0803cc');shadow.addColorStop(.5,'#250b0585');shadow.addColorStop(1,'#210d0600');
    disk(c,{x:0,z:0},1,shadow);c.restore();
    const metal=this.maps?.art.polished;
    if(!i && featured.includes(this.skin)){
      if(!reduced)c.rotate(this.home?time*.5:this.sim.balls[0].rot.z*2);
      c.drawImage(this.jewel,-1,-1,2,2);
    }else if(!i && !this.skin && metal){
      if(!reduced)c.rotate(.06*Math.sin(time*2));
      c.drawImage(metal,-1.26,-1.26,2.52,2.52);
    }else{
      const g=c.createRadialGradient(-.34,-.45,.05,0,0,1);
      g.addColorStop(0,'#fff');g.addColorStop(.35,hex(i?0x508bff:colors[this.skin]));
      g.addColorStop(.74,'#303446');g.addColorStop(.91,'#65584c');g.addColorStop(1,'#201710');
      disk(c,{x:0,z:0},1,g);
      disk(c,{x:-.32,z:-.41},.19,'#fff');
    }
    c.restore();
  }
  render(dt:number,time:number,_alpha:number,mode:number,reduced:boolean,view:{scale:number},_started:boolean){
    const c=this.ctx,sim=this.sim,m=sim.maze,rect=this.bounds;
    const art=this.maps?.art;
    if(this.home && this.theme===0 && art?.['oak-demo']){
      // Project the live demo route through the same camera used in canvas-art.mjs.
      const side=Math.min(rect.width*1.095,rect.height*1.085);
      c.setTransform(c.canvas.width/innerWidth,0,0,c.canvas.height/innerHeight,0,0);
      c.clearRect(0,0,innerWidth,innerHeight);
      c.translate(rect.left+rect.width/2,rect.top+rect.height/2);
      if(!reduced)c.rotate(.016*Math.sin(time*.32));
      c.drawImage(art['oak-demo'],-side/2,-side/2,side,side);
      const u=reduced?0:(time*16)%this.route.length;
      const a=this.route[Math.floor(u)], b=this.route[(Math.floor(u)+1)%this.route.length];
      const k=u%1, x=a.x+(b.x-a.x)*k, z=a.z+(b.z-a.z)*k;
      const co=Math.cos(.615),si=Math.sin(.615),h=m.radius*1.28;
      const factor=side/(2*Math.tan(Math.PI*16/180)*(1.26-z*si-h*co));
      const radius=h*factor;
      c.translate(x*factor,(z*co-h*si)*factor);
      this.sphere(c,radius,0,time,reduced);
      return;
    }
    const ball=sim.balls.find(b=>!b.docked)??sim.balls[0];
    const weight=this.home?0:this.victory||((view.scale-1)/1.4);
    this.focus+=(weight-this.focus)*(reduced?1:1-Math.exp(-dt*9));
    const f=this.focus;
    const tilt=this.home?.84:mode===1?1:mode===2?.92:.96;
    // Keep the HUD flat while the board plane responds to the physical tilt.
    const gravity=sim.gravity.local;
    const pitch=(this.home || reduced ? 0 : gravity.z*.55+this.victory*11) + (mode===1?0:mode===2?10:7);
    const yaw=this.home || reduced ? 0 : -gravity.x*.55;
    // Overscan the tilted drawing surface without changing the camera scale.
    const margin=1+.095*this.focus;
    const transform='scale('+margin+') perspective('+Math.max(innerHeight*2,innerWidth*1.6)+'px) rotateX('+pitch+'deg) rotateY('+yaw+'deg)';
    if(c.canvas.style.transform!==transform)c.canvas.style.transform=transform;
    const scale=Math.min(rect.width/(2*this.extentX+.058),rect.height/((2*this.extentZ+.058)*tilt))*(1+1.4*f)/margin;
    c.setTransform(c.canvas.width/innerWidth,0,0,c.canvas.height/innerHeight,0,0);
    c.clearRect(0,0,innerWidth,innerHeight);
    c.translate(rect.left+rect.width/2,rect.top+rect.height*(.5+.108*f/margin));
    c.scale(scale,scale*tilt);
    c.translate(-ball.current.x*f,-ball.current.z*f);
    c.drawImage(this.board,-.5,-.5,1,1);
    c.lineJoin=c.lineCap='round';
    for(const pad of sim.fields){
      const lit=sim.fieldUntil>sim.clock||sim.balls.some(b=>b.field===pad.i || b.respawn===pad.i);
      const swell=reduced?0:Math.sin((m.w===2?sim.clock:time)*3)*.06;
      disk(c,pad,pad.radius*(1+swell),'transparent',lit?'#a7ffe3':rules[m.w][2]);
    }
    this.rings.forEach(({rail,latch},i)=>{
      const d=m.dials![i],active=sim.turning===i;
      const line=(path:Path2D,w:number,y:number,color:string,a=0)=>{
        c.save();c.translate(0,y);c.rotate(a);c.strokeStyle=color;c.lineWidth=w;c.stroke(path);c.restore();
      };
      line(rail,.015,.003,'#34140177',d.angle);
      for(let k=0;k<=5;k++)line(rail,.009,-.0014*k,k===5?'#b16835':'#69361a',d.angle);
      line(rail,.0017,-.0076,active?'#acfff0':d.open?'#49dfcd':'#ffda7c',d.angle);
      if(d.lift<.7)line(latch,.009,-.007*(1-d.lift),'#d99831');
      c.save();c.translate(0,-.007);c.rotate(d.angle);
      for(let j=5;j<d.rail.length-4;j+=6)disk(c,d.rail[j],.002,'#ffe391');
      for(const p of [d.rail[0],d.rail.at(-1)!])disk(c,p,.003,'#159481','#ffdf91');
      c.restore();
      disk(c,m.nodes[d.star],.018,'transparent',d.open?'#3affc5':'#ffcf61');
    });
    for(const i of m.portals)disk(c,m.nodes[i],.014,'#442b82','#a78bff');
    if(m.magnet>=0)disk(c,m.nodes[m.magnet],.012,'#bc2636','#659cfa');
    if(m.checkpoint>=0)disk(c,m.nodes[m.checkpoint],.011,ball.respawn===m.checkpoint?'#23a677':'#3987be','#fffac3');
    if(sim.bridge && sim.bridgeDepth<.8)disk(c,sim.bridge.translation(),.0178,sim.bridgeClock<0?'#b4814c':'#e96238','#ffe2a6');
    if(sim.rotor && sim.rotorDepth<.81){
      const p=sim.rotor.translation(), q=sim.rotor.rotation();
      c.save(); c.translate(p.x,p.z); c.rotate(-2*Math.atan2(q.y,q.w));
      c.fillStyle='#ca3432'; c.fillRect(-.017,-.0038,.034,.0076);c.restore();
      disk(c,p,.005,'#ffc954');
    }
    for(const i of m.switches)disk(c,m.nodes[i],.011,sim.switches.has(i)?'#389e67':'#da3428','#fff3cf');
    if(m.key>=0&&!sim.hasKey){
      const p=m.nodes[m.key];disk(c,p,.009,'#f5b616','#894413');disk(c,p,.004,'#713f17');
      c.fillStyle='#e99d11';c.fillRect(p.x+.008,p.z-.002,.014,.005);c.fillRect(p.x+.017,p.z,.005,.008);
    }
    sim.balls.forEach((b,i)=>{
      const p=m.nodes[b.goal], color=i?'#2866df':'#0e9585';
      if(!i && sim.gate && sim.gateProgress<.84){
        const r=.018*(1-sim.gateProgress);
        disk(c,p,r,sim.vault?'#14594c':'#672e1e','#f5b947');
        disk(c,p,.004,'#ffd951');
        if(sim.vault)for(let j=0;j<3;j++){
          const angle=j*tau/3;
          disk(c,{x:p.x+.011*Math.cos(angle),z:p.z+.011*Math.sin(angle)},.0024,j<sim.stars.size?'#94ffe3':'#ad8542');
        }
        return;
      }
      if(!i && !sim.locked && art?.socket){
        c.drawImage(art.socket,p.x-.044,p.z-.044,.088,.088);
        return;
      }
      disk(c,p,.016,color,'#ffe689');
      c.fillStyle='#fff5cc'; c.fillRect(p.x-.001,p.z-.037,.002,.037);
      c.fillStyle=color; c.fill(poly([{x:p.x,z:p.z-.038},{x:p.x+.025,z:p.z-.03},{x:p.x,z:p.z-.021}],true));
      if(!i&&sim.locked){disk(c,p,.018,'#672e1e','#f5b947');disk(c,p,.005,'#ffd951');}
    });
    for(const i of m.stars)if(!sim.stars.has(i)){
      const p=m.nodes[i], r=.016*(reduced?1:1+.055*Math.sin(time*3+i));
      if(art?.['star-gold']){
        const half=r*(m.level>=8?1.09:1.55);
        disk(c,{x:p.x+.002,z:p.z+.004},half*.54,'#63240340');
        c.drawImage(art['star-gold'],p.x-half,p.z-half,2*half,2*half);
        continue;
      }
      const star=poly(Array.from({length:10},(_,j)=>{
        const a=tau*j/10,d=j%2?r*.49:r;
        return {x:p.x+Math.sin(a)*d,z:p.z-Math.cos(a)*d};
      }),true);
      c.fillStyle='#ffce32'; c.strokeStyle='#a56717';c.lineWidth=.003;c.stroke(star);c.fill(star);
      c.lineWidth=.001;c.strokeStyle='#fff5a6';c.stroke(star);
    }
    if((this.hint-=dt)>0&&!ball.down){
      const blocked=[sim.locked?m.goal:-1,sim.rotorDepth<.81?m.rotor:-1,sim.bridgeDepth>.1?m.bridge:-1].filter(i=>i>=0);
      for(const p of hintPath(m,ball.current,ball.goal,ball.goal===m.goal?sim.needed:[],blocked,[m.magnet,...m.portals]))
        disk(c,p,.003,'#00ad96','#d4fff2');
    }
    if(!reduced && !this.home){
      const q=ball.current, style=this.tray.fx.trail;
      if(style && !ball.down && !ball.docked){
        this.trail.push({x:q.x,z:q.z});
        if(this.trail.length>16)this.trail.shift();
        for(const [i,p] of this.trail.entries()){
          c.globalAlpha=i*.031;
          disk(c,p,.001+i*.00022,style===6?'hsl('+(194+32*Math.sin(time*6+i*.4))+' 98% 71%)':style>=10?'hsl('+(hue[style-10]+12*Math.sin(time*4+i*.4))+' 95% 66%)':style===4?'hsl('+((time*85+i*6)%360)+' 86% 69%)':['','#ffb739','#2ff5cb','#cf78ff'][style]);
        }
        c.globalAlpha=1;
      }else this.trail=[];
      if(sim.ghost)disk(c,sim.ghost,m.radius,'#68ffdf70','#91ffe5');
      if(!ball.down && !ball.docked){
        const glow=c.createRadialGradient(q.x,q.z,.003,q.x,q.z,.042);
        glow.addColorStop(0,m.w%2?'#b9efff56':'#ffe29855');glow.addColorStop(1,'transparent');
        disk(c,q,.042,glow);
      }
    }
    if((this.flash.t-=dt)>0 && !reduced && m.nodes[this.flash.id]){
      c.globalAlpha=this.flash.t/.45;
      disk(c,m.nodes[this.flash.id],.04-this.flash.t*.06,'transparent',this.flash.color);
      c.globalAlpha=1;
    }
    sim.balls.forEach((b,i)=>{
      const p=this.home?this.route[reduced?0:Math.floor(time*16)%this.route.length]:b.current;
      const r=m.radius*(this.home?1.28:1)*(b.down?Math.max(0,b.down/.46):1);
      if(r<.0002)return;
      c.save();c.translate(p.x,p.z);c.scale(1,1/tilt);
      this.sphere(c,r,i,time,reduced);c.restore();
    });
  }
}