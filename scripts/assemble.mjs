import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('..',import.meta.url));
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
let html=read('carl/assets/template.html');
html=html.replace('<html lang="zh-CN">','<html lang="ru">')
  .replace('<meta name="viewport" content="width=device-width,initial-scale=1">','<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\' \'unsafe-eval\' blob:; style-src \'unsafe-inline\'; img-src data: blob:; media-src data: blob:; font-src data:; connect-src \'none\'; object-src \'none\'; base-uri \'none\'; form-action \'none\'">')
  .replace('<title>PPT 的下一种形态</title>','<title>ORBIT SIM — 3D презентация</title>');
const start=html.indexOf('<!-- ============ SLIDES:');
const end=html.indexOf('<!-- ============ /SLIDES ============ -->');
if(start<0||end<0||end<=start)throw new Error('Slide markers not found');
html=html.slice(0,start)+read('src/slides.html')+html.slice(end+'<!-- ============ /SLIDES ============ -->'.length);
html=html.replace('</style>\n</head>',read('src/mobile.css')+'\n</style>\n</head>');
html=html.replace('<div id="pv">',read('src/mobile.html')+'\n<div id="pv">');
html=html.replace('<script type="text/plain" id="three-src">',read('src/scenes.html')+'\n<script type="text/plain" id="three-src">');
html=html.replace('/* ---- boot ---- */',read('src/mobile.js')+'\n/* ---- boot ---- */');
fs.mkdirSync(path.join(root,'dist'),{recursive:true});
const notices=['THIRD_PARTY_NOTICES.md','carl/LICENSE','carl/assets/three.LICENSE','carl/assets/fonts/OFL-FULL.txt'].map(p=>read(p)).join('\n\n========================================\n\n');
fs.writeFileSync(path.join(root,'dist/NOTICE.txt'),notices);
fs.writeFileSync(path.join(root,'dist/.nojekyll'),'');
html=html.replace('</body>','<script type="text/plain" id="third-party-licenses">\n'+notices+'\n</script>\n</body>');
fs.writeFileSync(path.join(root,'deck.src.html'),html);
console.log(JSON.stringify({output:'deck.src.html',bytes:Buffer.byteLength(html),slides:(html.match(/<section class="slide"/g)||[]).length}));
