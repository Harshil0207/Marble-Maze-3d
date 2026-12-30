// Bake original models for browsers without a WebGL context.
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import fs from 'node:fs';
const server=await createServer({server:{host:'127.0.0.1',port:5293,hmr:false}});
await server.listen();
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
try {
 const p=await browser.newPage();
 await p.goto(server.resolvedUrls.local[0]+'?debug');
 await p.waitForFunction(()=>window.mazeGame);
 const images=await p.evaluate(()=>{
   const r=mazeGame.renderer, t=r.tray, gl=r.gl, cam=r.camera;
   const png=()=>gl.domElement.toDataURL('image/webp',.97);
   const art={};
   gl.setPixelRatio(1);
   gl.setSize(1280,1280,false);
   cam.clearViewOffset(); cam.aspect=1; cam.updateProjectionMatrix();
   cam.position.set(0,1.26*Math.cos(.615),1.26*Math.sin(.615));cam.lookAt(0,0,0);
   t.update(0,0,1,true);
   const {body,shade}=t.marbles[0];
   body.visible=shade.visible=false;
   gl.render(r.scene,cam);art['oak-demo']=png();
   t.shadow.visible=false;
   t.base.children.forEach(x=>x.visible=false);
   gl.setSize(256,256,false);
   const render=(obj,name,span,angle)=>{
     obj.visible=true;
     obj.position.set(0,0,0);
     const d=span/(2*Math.tan(Math.PI*16/180));
     cam.position.set(0,d*Math.cos(angle),d*Math.sin(angle));cam.lookAt(0,0,0);
     gl.render(r.scene,cam);art[name]=png();obj.visible=false;
   };
   render(body,'polished',.052,.37);
   render(t.stars[0],'star-gold',.051,.32);
   render(t.flags[0].group,'socket',.088,.46);
   return art;
 });
 for(const [key,url] of Object.entries(images)){
   if(!url.startsWith('data:image/webp;')) throw Error('Could not render '+key);
   fs.writeFileSync('public/textures/'+key+'.webp',Buffer.from(url.split(',')[1],'base64'));
 }
}finally{await browser.close();await server.close()}