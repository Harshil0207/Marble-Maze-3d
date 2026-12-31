import * as T from 'three';

export const featured=[1,10,11,8,12,13];
export const rarity=['Common','Rare','Rare','Common','Rare','Rare','Rare','Common','Legendary','Epic','Epic','Legendary','Epic','Legendary'];
export const hue=[205,42,216,20,350,156,222,50,273,307,192,15,168,164];
const cache=new Map<number,{map:T.CanvasTexture,pixels:Uint8ClampedArray}>();

// One deterministic UV painting per material for the game, showcase and software renderer.
export function enamel(id:number){
 const old=cache.get(id);if(old)return old;
 const tile=document.createElement('canvas');tile.width=512;tile.height=256;
 const c=tile.getContext('2d')!;
 let seed=413+id;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const img=c.createImageData(512,256);
 for(let j=0;j<256;j++)for(let i=0;i<512;i++){
   const u=i*Math.PI/256,v=j*Math.PI/256;
   const a=Math.cos(u)*Math.sin(v),b=Math.sin(u)*Math.sin(v),z=Math.cos(v);
   const turbulence=Math.sin(7*a+3*b+Math.cos(z*8))+Math.sin(8*z-4*b+Math.sin(a*12))+.35*Math.sin(18*b+z*15)+.13*Math.sin(37*a-20*z);
   const k=(j*512+i)*4;
   if(id===13){
     const curtain=Math.exp(-Math.abs(z+.28*Math.sin(5*a)+.08*turbulence)*4);
     img.data.set([27+96*(1-curtain)*Math.abs(a),36+228*curtain,103+130*(.5+.5*Math.cos(5*b)),255],k)
   }else if(id===11){
     const heat=Math.exp(-Math.abs(turbulence)*4.8);
     img.data.set([39+660*heat+rand()*12,10+260*heat**1.6,18+75*heat**3,255],k)
   }else if(id===8){
     const mist=Math.exp(-Math.abs(z+.4*a+.14*turbulence)*4);
     img.data.set([23+180*mist,11+70*mist+34*Math.abs(b),64+220*mist+50*Math.sin(a*6),255],k);
   }else{
     const ripple=.5+.5*Math.cos(12*z+2*Math.sin(4*u)+.4*turbulence);
     img.data.set([255,169+60*ripple,29+88*ripple,255],k);
   }
 }
 c.putImageData(img,0,0);
 if(id===8||id===13)for(let i=0;i<1100;i++){
   const x=rand()*512,y=rand()*256,r=.2+rand()**6*1.6;
   c.fillStyle=i%3?'#ffffff':'#95faff';c.beginPath();c.arc(x,y,r,0,7);c.fill();
   if(r>1.5){c.fillRect(x-4,y-.32,8,.64);c.fillRect(x-.32,y-4,.64,8)}
 }
 if(id===10||id===12){
   const dx=id===10?32:16,dy=id===10?32:64;
   for(let y=0;y<256;y+=dy)for(let x=-dx;x<=512;x+=dx){
     for(const flip of [0,1]){
       c.beginPath();const l=x+(y/dy%2)*dx/2;
       if(flip){c.moveTo(l,y);c.lineTo(l+dx,y);c.lineTo(l+dx/2,y+dy)}
       else{c.moveTo(l,y);c.lineTo(l+dx/2,y+dy);c.lineTo(l-dx/2,y+dy)}
       c.closePath();
       c.fillStyle='hsl('+(id===10?188+rand()*40:141+rand()*48)+' 92% '+(id===10?41+rand()*58:22+rand()*69)+'%)';
       c.fill();c.strokeStyle='#ffffff65';c.lineWidth=.8;c.stroke()
     }
   }
 }
 const map=new T.CanvasTexture(tile);map.colorSpace=T.SRGBColorSpace;map.wrapS=T.RepeatWrapping;
 const result={map,pixels:c.getImageData(0,0,512,256).data};cache.set(id,result);return result;
}

export function polish(ball:T.MeshPhysicalMaterial,id:number){
 if(!featured.includes(id))return;
 const {map}=enamel(id);
 ball.color.setHex(0xffffff);ball.map=map;ball.metalness=id===1?.91:.19;
 ball.clearcoat=.84;ball.roughness=id===11?.34:.16;ball.envMapIntensity=id===1?1.65:.75;
 if(id!==1){ball.emissiveMap=map;ball.emissive.setHex(0xffffff);ball.emissiveIntensity=id===11?.72:.27}
 if(id===10||id===12){ball.ior=2.1;ball.iridescence=.34}
}

// Rotate a sphere in software by inverse-projecting visible normals into UVs.
export function sphere(out:HTMLCanvasElement,id:number,tint:number,yaw:number,pitch:number){
 const c=out.getContext('2d')!,n=out.width,im=c.createImageData(n,n);
 const src=featured.includes(id)?enamel(id).pixels:null;
 const cy=Math.cos(yaw),sy=Math.sin(yaw),cx=Math.cos(pitch),sx=Math.sin(pitch);
 const rgb=[tint>>16,(tint>>8)&255,tint&255];
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const x=(i+.5)*2/n-1,y=(j+.5)*2/n-1,d=1-x*x-y*y;
   if(d<=0)continue;
   const z=Math.sqrt(d),a=z*cx+y*sx,b=y*cx-z*sx;
   const u=(Math.floor(256+Math.atan2(a*cy+x*sy,x*cy-a*sy)*256/Math.PI)&511);
   const v=Math.min(255,Math.floor(Math.acos(Math.min(1,Math.max(-1,-b)))*256/Math.PI));
   const light=.34+.73*Math.max(0,.76*z-.48*y-.42*x)+.38*(1-z)**3;
   const shine=210*Math.exp(-37*((x+.37)**2+(y+.49)**2))+94*(1-z)**4+65*Math.exp(-160*(y-.65+.26*x*x)**2);
   const band=!src||id===1?1+.19*Math.cos(b*11+u*.028):1;
   const k=4*(j*n+i);
   for(let t=0;t<3;t++)im.data[k+t]=(src?src[4*(v*512+u)+t]:rgb[t])*light*band+shine;
   im.data[k+3]=Math.min(255,d*n*80)
 }
 c.putImageData(im,0,0);
}

