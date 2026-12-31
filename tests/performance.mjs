import {chromium} from 'playwright-core'
import {createServer} from 'vite'
import fs from 'node:fs'
const server=await createServer({server:{host:'127.0.0.1',port:5279,hmr:false}})
await server.listen()
const browser=await chromium.launch({channel:'chrome',args:['--disable-webgl']})
try{
const p=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:3,hasTouch:true})
await p.goto(server.resolvedUrls.local[0]+'?debug')
await p.waitForFunction(()=>!!window.mazeGame)
const r=await p.evaluate(async()=>{
 const g=mazeGame,rows=[]
 g.s.adaptive=false;g.s.reduced=false;g.renderer.setQuality(1)
 let calls=0
 const draw=g.renderer.render.bind(g.renderer)
 g.renderer.render=(...args)=>{calls++;return draw(...args)}
 const wait=()=>new Promise(resolve=>requestAnimationFrame(resolve))
 for(const n of [1,350,500]){
 let t=performance.now();g.start(n,'classic')
 const setup=performance.now()-t
 await new Promise(r=>setTimeout(r,1200));calls=0
 await new Promise(r=>setTimeout(r,1000));const idle=calls
 g.session.started=true
 const samples=[];calls=0
 for(let i=0;i<60;i++){let a=performance.now();await wait();samples.push(performance.now()-a)}
 samples.sort((a,b)=>a-b)
 rows.push({n,setup,idle,calls,p50:samples[30],p95:samples[56]})
 }
 return rows
})
console.log(r);fs.writeFileSync('qa/'+process.argv[2]+'.json',JSON.stringify(r))
}finally{await browser.close();await server.close()}
