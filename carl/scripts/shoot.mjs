#!/usr/bin/env node
// carl-3d-ppt shoot: render every slide × beat headless on the GPU, audit layout, write a contact sheet.
// usage: node shoot.mjs <deck.html> [outDir]   → outDir/NN-b.jpg, contact.jpg, shots.json; exit 1 on layout errors
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const [, , deck, outArg] = process.argv;
if (!deck) { console.error('usage: node shoot.mjs <deck.html> [outDir]'); process.exit(2); }
const outDir = path.resolve(outArg || path.join(path.dirname(deck), 'shots'));
fs.mkdirSync(outDir, { recursive: true });
let chromium;
for (const base of [process.cwd() + '/', process.env.HOME + '/.claude/skills/gstack/']) {
  try { ({ chromium } = createRequire(base)('playwright')); break; } catch {}
}
if (!chromium) { console.error('找不到 playwright：在 ~/.claude/skills/gstack 里有一份，或在当前目录 npm i playwright'); process.exit(2); }

// metal = the Mac GPU; swiftshader is ~100x slower on these scenes
const gpu = process.platform === 'darwin' ? ['--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const launchOpts = { args: [...gpu, '--ignore-gpu-blocklist', '--enable-gpu'] };
let browser;
try { browser = await chromium.launch(launchOpts); }
catch { browser = await chromium.launch({ ...launchOpts, channel: 'chrome' }); }
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const url = pathToFileURL(path.resolve(deck)).href;
const errs = [];
page.on('pageerror', e => errs.push(e.message));
page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });

await page.goto(url + '?shot=1');
await page.waitForFunction('window.__ready === true', null, { timeout: 60000 });
const meta = await page.evaluate(() => window.__deck);
const shots = [], problems = [];
for (let i = 0; i < meta.slides.length; i++) {
  for (let b = 0; b < meta.slides[i].beats; b++) {
    await page.goto(`${url}?shot=${i + 1}&beat=${b}`);
    await page.waitForFunction('window.__ready === true', null, { timeout: 60000 });
    await page.evaluate(() => document.fonts.ready);
    const file = path.join(outDir, `${String(i + 1).padStart(2, '0')}-${b}.jpg`);
    await page.screenshot({ path: file, type: 'jpeg', quality: 82 });
    const audit = await page.evaluate(() => {
      const sl = document.querySelector('.slide.active'), out = [], st = document.getElementById('stage').getBoundingClientRect(), s = st.width / 1920;
      for (const el of sl.querySelectorAll('h2,p,li,.lbl,div')) {
        if (el.closest('.hide') || el.classList.contains('notes') || el.closest('.notes')) continue;
        const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
        const x = (r.left - st.left) / s, y = (r.top - st.top) / s, w = r.width / s, h = r.height / s;
        if (x < -1 || y < -1 || x + w > 1921 || y + h > 1081) out.push(`越界：${el.tagName.toLowerCase()}「${(el.textContent || '').trim().slice(0, 20)}」(${Math.round(x)},${Math.round(y)},${Math.round(w)}×${Math.round(h)})`);
        const fs = parseFloat(getComputedStyle(el).fontSize); if (el.childNodes.length && [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && fs < 24) out.push(`字号 ${fs}px <24：「${el.textContent.trim().slice(0, 20)}」`);
      }
      for (const h of sl.querySelectorAll('h2:not(.hide)')) { const lh = parseFloat(getComputedStyle(h).lineHeight), lines = Math.round(h.getBoundingClientRect().height / s / lh); if (lines > 3) out.push(`标题折成 ${lines} 行：「${h.textContent.trim().slice(0, 20)}」`); }
      return out;
    });
    shots.push({ slide: i + 1, beat: b, scene: meta.slides[i].scene, file });
    audit.forEach(a => problems.push(`第 ${i + 1} 页第 ${b} 拍 ${a}`));
  }
}
await browser.close();

let contact = null;
try {
  const cols = 4;
  const listFile = path.join(outDir, '.contact_list.txt');
  fs.writeFileSync(listFile, shots.map(s => `file '${s.file.replace(/'/g, "'\\''")}'`).join('\n') + '\n');
  execFileSync('ffmpeg', [
    '-loglevel', 'error', '-y',
    '-f', 'concat', '-safe', '0', '-i', listFile,
    '-vf', `scale=480:270:force_original_aspect_ratio=decrease,pad=480:270:(ow-iw)/2:(oh-ih)/2:white,tile=${cols}x${Math.ceil(shots.length / cols)}:padding=6:color=white`,
    '-frames:v', '1',
    path.join(outDir, 'contact.jpg'),
  ]);
  fs.rmSync(listFile, { force: true });
  contact = path.join(outDir, 'contact.jpg');
} catch (e) { problems.push('（接触表没生成：' + (e.code === 'ENOENT' ? '没有 ffmpeg' : String(e.stderr || e.message).trim().slice(0, 120)) + '）'); }
const report = { deck: path.resolve(deck), shots: shots.length, contact, problems, pageErrors: [...new Set(errs)] };
fs.writeFileSync(path.join(outDir, 'shots.json'), JSON.stringify(report, null, 1));
console.log(JSON.stringify(report, null, 1));
process.exit(problems.filter(p => !p.startsWith('（')).length || report.pageErrors.length ? 1 : 0);
