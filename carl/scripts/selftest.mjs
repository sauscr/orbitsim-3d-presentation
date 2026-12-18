#!/usr/bin/env node
// carl-3d-ppt self-test: the template must build clean; a deck breaking each lock rule must fail with that rule's message.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), build = path.join(here, 'build.mjs');
const tpl = fs.readFileSync(path.join(here, '../assets/template.html'), 'utf8');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'c3p-'));
const run = (name, html) => { const f = path.join(dir, name + '.src.html'); fs.writeFileSync(f, html); return spawnSync('node', [build, f], { encoding: 'utf8' }); };
let fail = 0;
const ok = run('good', tpl);
if (ok.status !== 0) { fail++; console.log('✗ 模板本身没通过 build:\n' + ok.stdout); } else console.log('✓ 模板 build 通过');
const breakOne = (from, to) => { if (!tpl.includes(from)) throw new Error('fixture anchor missing: ' + from); return tpl.replace(from, to); };
const cases = [
  ['未登记版式', breakOne('data-scene="gears" data-world="poster" data-paint="mint" data-layout="TL"', 'data-scene="gears" data-world="poster" data-paint="mint" data-layout="CENTER"'), '未登记'],
  ['未知场景', breakOne('data-scene="bars"', 'data-scene="pie"'), '不存在'],
  ['超过 4 拍', breakOne('data-beats="3" data-counts', 'data-beats="5" data-counts'), '最多 4 拍'],
  ['行内颜色', breakOne('<h2>数字立起来，', '<h2 style="color:#ff00aa">数字立起来，'), '行内写了颜色'],
  ['行内字体', breakOne('<h2>数字立起来，', '<h2 style="font-family:Comic Sans">数字立起来，'), 'font-family'],
  ['标题过长', breakOne('<h2>数字立起来，<br>可以绕着看。</h2>', '<h2>数字立起来以后观众可以绕着它从各个角度慢慢地看。</h2>'), '太长'],
  ['多个 h2 无 data-only', breakOne('<h2>数字立起来，<br>可以绕着看。</h2>', '<h2>数字立起来。</h2><h2>可以绕着看。</h2>'), '.swap'],
  ['首页不是 office', breakOne('<section class="slide" data-scene="office" data-layout="OFFICE">', '<section class="slide" data-scene="bars" data-layout="TL"><h2>开场</h2>'), '第 1 页不是 office'],
  ['小字号', breakOne('<h2>数字立起来，', '<h2 style="font-size:18px">数字立起来，'), '最小 24px'],
  ['蓝紫渐变', breakOne('html,body{', '.x{background:linear-gradient(#5b3cff,#a020f0)}\nhtml,body{'), '蓝紫'],
  ['世界不存在', breakOne('data-world="studio" data-layout="TL" data-values', 'data-world="forest" data-layout="TL" data-values'), '世界 "forest"'],
  ['时间轴 JSON 非法', breakOne('<!-- ============ /SLIDES ============ -->', '<!-- ============ /SLIDES ============ -->\n<script type="application/json" id="deck-cues">{bad json}</script>'), '#deck-cues JSON'],
  ['时间轴倒退', breakOne('<!-- ============ /SLIDES ============ -->', '<!-- ============ /SLIDES ============ -->\n<script type="application/json" id="deck-cues">{"beats":[{"t":5,"slide":1,"beat":0},{"t":2,"slide":2,"beat":0}]}</script>'), '时间轴必须递增'],
  ['时间轴页码越界', breakOne('<!-- ============ /SLIDES ============ -->', '<!-- ============ /SLIDES ============ -->\n<script type="application/json" id="deck-cues">{"beats":[{"t":0,"slide":99,"beat":0}]}</script>'), 'slide=99 越界'],
  ['时间轴 reveal 非法', breakOne('<!-- ============ /SLIDES ============ -->', '<!-- ============ /SLIDES ============ -->\n<script type="application/json" id="deck-cues">{"beats":[{"t":0,"slide":1,"beat":0,"reveal":123}]}</script>'), 'reveal 必须是字符串'],
];
for (const [name, html, needle] of cases) {
  const r = run(name.replace(/\W/g, '_'), html);
  if (r.status === 1 && r.stdout.includes(needle)) console.log(`✓ ${name} 被拦住`);
  else { fail++; console.log(`✗ ${name} 没拦住（exit ${r.status}）\n${r.stdout.slice(0, 400)}`); }
}
fs.rmSync(dir, { recursive: true, force: true });
console.log(fail ? `\n${fail} 项失败` : '\n全部通过'); process.exit(fail ? 1 : 0);
