import * as T from 'three';
import {colors,skins,studio} from '../art/Materials.ts';
import {featured,polish,rarity,sphere,hue} from '../art/Jewels.ts';
import {achievementInfo,skinMedal,prices,type Save} from '../game/save.ts';

function stage(){
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true});
 renderer.setSize(300,300,false);
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.1,10);
 camera.position.z=3.4;
 scene.environment=studio(renderer).texture;scene.environmentIntensity=.64;
 const key=new T.DirectionalLight(0xffeed5,2.4);key.position.set(-3,4,3);
 const rim=new T.DirectionalLight(0xb3dfff,2);rim.position.set(3,2,-2);
 const ball=new T.Mesh(new T.SphereGeometry(1,72,48),new T.MeshPhysicalMaterial());
 scene.add(key,rim,ball);
 return {renderer,scene,camera,ball}
}
let gl:ReturnType<typeof stage>|undefined;
const thumbs=new Map<number,string>();
export function display(save:Save,id:number){
 const owns=save.owned.includes('skin'+id),active=save.selected.skin===id;
 const cost=prices.skin[id],medal=skinMedal[id],locked=id===13||medal!==undefined&&!save.achievements.includes(medal);
 const disabled=active?id===0:!owns&&(locked||save.coins<cost);
 const label=active?id?'Unequip':'Equipped':owns?'Equip':locked?'Locked':cost?'Buy & equip · '+cost:'Claim & equip';
 const note=!owns&&id===13?'Weekly treasure · Claim 6 missions':!owns&&medal!==undefined?achievementInfo[medal].join(' · '):!owns&&cost>save.coins?(cost-save.coins)+' more coins needed':active?'Equipped · Same physics':'Drag to rotate';
 return '<div class="showcase" style="--h:'+hue[id]+'"><div class="turntable" tabindex="0" role="img" aria-label="'+skins[id]+'. Drag or use arrow keys to rotate"></div><div class="details"><em>'+rarity[id]+'</em><strong>'+skins[id]+'</strong><small>'+note+'</small><button data-act="buy:'+(active?0:id)+'" '+(disabled?'disabled':'')+'>'+label+'</button></div></div>'+
 '<div class="goods jewels">'+[...featured,...skins.map((_,i)=>i).filter(i=>!featured.includes(i))].map(i=>{
   if(!thumbs.has(i)){
     const t=document.createElement('canvas');t.width=t.height=96;sphere(t,i,colors[i],.5,0);thumbs.set(i,t.toDataURL())
   }
   return '<button data-act="inspect:'+i+'" aria-pressed="'+(id===i)+'" style="--h:'+hue[i]+'"><img alt="" src="'+thumbs.get(i)+'"><span><em>'+rarity[i]+'</em><strong>'+skins[i]+'</strong><small>'+(save.selected.skin===i?'Equipped':save.owned.includes('skin'+i)?'Owned':i===13?'Weekly chest':skinMedal[i]!==undefined?save.achievements.includes(skinMedal[i])?'Claim':'Achievement':prices.skin[i]+' coins')+'</small></span></button>'
 }).join('')+'</div><small>Choose Signature in Trails to match your marble.</small>'
}

export function mount(root:HTMLElement,id:number,still:boolean){
 const holder=root.querySelector<HTMLElement>('.turntable')!;
 if(document.querySelector('#view')?.getAttribute('data-renderer')==='webgl2'&&!gl){
   try{gl=stage()}catch{ /* use software sphere */ }
 }
 const engine=gl&&!gl.renderer.getContext().isContextLost()?gl:null;
 const canvas=engine?.renderer.domElement??document.createElement('canvas');
 if(engine){
   engine.ball.material.dispose();
   const m=new T.MeshPhysicalMaterial({color:colors[id],metalness:id<4?.94:.23,roughness:.18,clearcoat:.6,iridescence:id===9?1:0});
   polish(m,id);engine.ball.material=m;
 }else canvas.width=canvas.height=180;
 canvas.dataset.kind=engine?'webgl2':'canvas2d';
 holder.append(canvas);
 let yaw=.55,pitch=.15,drag=-1,x=0,y=0,frame=0,last=0;
 function draw(){
   if(engine){
     engine.ball.rotation.set(pitch,yaw,0);
     engine.renderer.render(engine.scene,engine.camera);
   }else sphere(canvas,id,colors[id],yaw,pitch);
   holder.dataset.rotation=yaw.toFixed(3);
 }
 function tick(t:number){
   if(!holder.isConnected)return;
   if(drag<0&&t-last>40){yaw+=Math.min(80,t-last)*.00057;last=t;draw()}
   frame=requestAnimationFrame(tick);
 }
 holder.onpointerdown=e=>{drag=e.pointerId;holder.setPointerCapture(drag);x=e.clientX;y=e.clientY};
 holder.onpointermove=e=>{
   if(e.pointerId!==drag)return;
   yaw+=(e.clientX-x)*.035;pitch+=(e.clientY-y)*.035;x=e.clientX;y=e.clientY;draw()
 };
 holder.onlostpointercapture=()=>{drag=-1};
 holder.onkeydown=e=>{
   if(!e.key.startsWith('Arrow'))return;
   e.preventDefault();yaw+=e.key==='ArrowRight'?.3:e.key==='ArrowLeft'?-.3:0;
   pitch+=e.key==='ArrowDown'?.3:e.key==='ArrowUp'?-.3:0;draw()
 };
 draw();if(!still)frame=requestAnimationFrame(tick);
 return ()=>cancelAnimationFrame(frame)
}
