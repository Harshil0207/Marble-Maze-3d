import {chromium} from 'playwright-core';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:process.argv.includes('--canvas')?['--mute-audio','--disable-webgl']:['--mute-audio']});
try{
 const p=await b.newPage({viewport:{width:390,height:844},serviceWorkers:'block'});
 const url='http://127.0.0.1:5197/';
 await p.route(url,async route=>{
   const response=await route.fetch();
   const source=await response.text();
   if(!source.includes('this.stage.id="stage"'))throw Error('Game entry not found');
   await route.fulfill({response,body:source.replace('this.stage.id="stage"','window.qaGame=this,this.stage.id="stage"')});
 });
 await p.addInitScript({content:fs.readFileSync('tests/mission-driver.js','utf8')});
 let done=false,fail='';
 p.on('console',async m=>{
   const text=m.text();
   if(!text.startsWith('MAZEQA'))return;
   console.log(text);
   if(text.includes('SHOT '))await p.screenshot({path:'qa/'+(process.argv.includes('--canvas')?'canvas-':'')+text.split(' ').at(-1)+'.png'});
   if(text.includes('FAILED'))fail=text;
   if(text.includes('PASS missions'))done=true;
 });
 p.on('pageerror',e=>fail=e.message);
 await p.goto(url);
 for(let i=0;i<900&&!fail&&!done;i++)await p.waitForTimeout(200);
 if(!done)throw Error(fail||'Timed out');
}finally{await b.close()}