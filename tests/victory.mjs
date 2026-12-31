import {chromium} from 'playwright-core'
import {createServer} from 'vite'
import assert from 'node:assert/strict'
const server=await createServer({server:{host:'127.0.0.1',port:5277,hmr:false}})
await server.listen()
const browser=await chromium.launch({channel:'chrome',args:[process.argv.includes('--canvas')?'--disable-webgl':'--enable-unsafe-swiftshader']})
try{
const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true})
p.setDefaultTimeout(20000)
p.on('pageerror',e=>console.log(e.message))
await p.goto(server.resolvedUrls.local[0]+'?debug')
await p.waitForFunction(()=>!!window.mazeGame)
for(const [level,time,reduced] of [[50,90,false],[50,65,false],[1,34,true]]){
const coins=await p.evaluate(([level,time,reduced])=>{
 const g=mazeGame;g.s.reduced=reduced;g.start(level,'classic')
 g.session.score={time,stars:3,falls:0,remaining:0};g.complete()
 const coins=g.save.coins;g.complete();return coins
},[level,time,reduced])
if(!reduced){
 await p.waitForSelector('.victory')
 if(time===90)await p.waitForTimeout(1200)
 if(time===90)await p.screenshot({path:'qa/victory'+(process.argv.includes('--canvas')?'canvas':'')+time+'.png'})
 if(time===65)await p.evaluate(()=>document.querySelector('[data-act=skip]').click())
}
await p.waitForFunction(()=>mazeGame.page==='results')
assert.equal(await p.evaluate(()=>mazeGame.save.coins),coins)
}
console.log('PASS victory, replay, skip, reduced motion')
}finally{await browser.close();await server.close()}
