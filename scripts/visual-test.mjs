import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath, pathToFileURL} from 'node:url';

const root=fileURLToPath(new URL('..',import.meta.url));
const outDir=path.join(root,'shots');
fs.mkdirSync(outDir,{recursive:true});
const chrome=process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const deck=pathToFileURL(path.join(root,'dist','index.html')).href;
const cases=[
  {slide:1,name:'science-01-title-mobile'},
  {slide:2,name:'science-02-leo-mobile'},
  {slide:3,name:'science-03-rocket-mobile'},
  {slide:4,name:'science-04-atmosphere-mobile'},
  {slide:5,name:'science-05-dopri-mobile'},
  {slide:6,name:'science-06-optimizer-mobile'},
  {slide:7,name:'science-07-molniya-mobile'},
  {slide:8,name:'science-08-architecture-mobile'},
  {slide:9,name:'science-09-final-mobile'}
];
const decode=s=>s.replace(/<br\s*\/?>/gi,'\n').replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/&times;/g,'×').replace(/&rarr;/g,'→').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&').replace(/[ \t]+/g,' ').trim();

async function capture(item){
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),'orbitsim-visual-'));
  const file=path.join(outDir,`${item.name}.png`);
  const args=[
    '--headless=new',`--user-data-dir=${profile}`,'--no-first-run',
    '--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist',
    '--disable-background-timer-throttling','--force-device-scale-factor=1',
    '--window-size=844,390','--virtual-time-budget=3000','--enable-logging=stderr',
    `--screenshot=${file}`,'--dump-dom',`${deck}?visual=${item.slide}#${item.slide}`
  ];
  try{
    const result=await new Promise((resolve,reject)=>{
      const child=spawn(chrome,args,{stdio:['ignore','pipe','pipe']});
      let stdout='',stderr='';
      child.stdout.on('data',chunk=>{stdout+=chunk.toString();});
      child.stderr.on('data',chunk=>{stderr+=chunk.toString();});
      const timer=setTimeout(()=>{child.kill();reject(new Error(`Slide ${item.slide}: Chrome timeout`));},90000);
      child.once('error',error=>{clearTimeout(timer);reject(error);});
      child.once('close',code=>{clearTimeout(timer);resolve({code,stdout,stderr});});
    });
    if(result.code!==0)throw new Error(`Slide ${item.slide}: Chrome exit ${result.code}`);
    const errors=result.stderr.split(/\r?\n/).filter(line=>/CONSOLE.*(?:ERROR|Error|Uncaught)/.test(line));
    const active=result.stdout.match(/<section class="slide active"[\s\S]*?<\/section>/i)?.[0]||'';
    const math=active.match(/<p class="math">[\s\S]*?<\/p>/i)?.[0]||'';
    const accepted=decode(result.stdout).match(/\d+ шагов/)?.[0]||null;
    const screenshot=fs.existsSync(file)&&fs.statSync(file).size>1000;
    if(!active)errors.push('Active slide not found in rendered DOM');
    if(!screenshot)errors.push('Screenshot missing or empty');
    return{...item,file,activeSlideDetected:!!active,math:decode(math),accepted,errors,screenshotBytes:screenshot?fs.statSync(file).size:0};
  }finally{
    fs.rmSync(profile,{recursive:true,force:true});
  }
}

const results=[];
for(const item of cases)results.push(await capture(item));
const errors=results.flatMap(r=>r.errors);
const report={status:errors.length?'FAIL':'PASS',viewport:[844,390],browser:'installed Chrome / headless WebGL SwiftShader',method:'local file + --dump-dom + --screenshot; viewport test, not a physical phone',results};
fs.writeFileSync(path.join(outDir,'science-visual-report.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify({status:report.status,results:results.map(r=>({slide:r.slide,file:r.file,active:r.activeSlideDetected,math:r.math,accepted:r.accepted,errors:r.errors,screenshotBytes:r.screenshotBytes}))},null,2));
if(errors.length)process.exitCode=1;
