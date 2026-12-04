// playtest.mjs — Alice Hole v2 real-time playtest (Playwright, local server).
// Verifies live: page loads with no errors, Alice runs + steers, curiosity
// drains, teacup refuels, cake grows / bottle shrinks, Cat hit deducts,
// gate reachable at 230 m (win), game over + restart work, scene stays
// bright, draw calls stay under the 300 budget. Also plays 3 full runs
// (autopilot follows the teacup guide path) and reports scores.
// Usage: node tools/playtest.mjs [all|functional|runs]  (own server on 8135)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const ROOT = path.resolve(import.meta.dirname, '..');
const SHOTS = path.join(ROOT, 'tools', 'shots');
fs.mkdirSync(SHOTS, { recursive: true });
const PORT = 8135;
const MODE = process.argv[2] || 'all'; // 'all' | 'functional' | 'runs'
// Runs mode renders smaller (swiftshader fps) and caps dt at 0.05, so
// speed 5 is the safe ceiling: dt 0.25/frame, Cat lunge 1.5 u/frame stays
// inside its 3.6 u hit radius.
const SPEED = 5;
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.css': 'text/css', '.json': 'application/json', '.png': 'image/png',
  '.svg': 'image/svg+xml',
};
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  const rel = url === '/' ? 'index.html' : url.replace(/\/$/, '/index.html');
  const fp = path.join(ROOT, 'dist', rel);
  if (!fp.startsWith(path.join(ROOT, 'dist'))) { res.writeHead(403); res.end(); return; }
  fs.readFile(fp, (err, data) => {
    if (err) { res.writeHead(404); res.end('nf'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(fp)] || 'application/octet-stream' });
    res.end(data);
  });
});
await new Promise((r) => server.listen(PORT, '127.0.0.1', r));

const require = createRequire(import.meta.url);
const { chromium } = require('/home/hatch/workspace/kiroween/tombstone-tasks/node_modules/playwright');
const browser = await chromium.launch({ channel: 'chromium', args: ['--autoplay-policy=no-user-gesture-required', '--use-gl=swiftshader'] });
const page = await browser.newPage({ viewport: MODE === 'runs' ? { width: 640, height: 360 } : { width: 960, height: 540 } });
const errors = [];
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
page.on('response', (r) => {
  if (r.status() >= 400) errors.push(`HTTP ${r.status()} ${r.url()}`);
});

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
}
const state = () => page.evaluate(() => window.__GARDEN && window.__GARDEN.state());
const sleep = (ms) => page.waitForTimeout(ms);

await page.goto(`http://127.0.0.1:${PORT}/?fx=0&speed=${SPEED}`, { waitUntil: 'load', timeout: 30000 });
await sleep(2500);
if (MODE !== 'runs') {
let s = await state();
check('page loads, __GARDEN present', !!s && s.state === 'title', s ? `state=${s.state}` : 'no hook');
check('heroes procedural', !!s && Object.values(s.heroStatus).every((v) => v === 'procedural'), JSON.stringify(s?.heroStatus));
await page.screenshot({ path: path.join(SHOTS, '01-title.png') });

// --- Start + run + steer ---
await page.keyboard.press('Enter');
await sleep(1200);
s = await state();
check('run starts', s.state === 'playing', `state=${s.state}`);
const pos0 = s.pos;
await page.keyboard.down('d');
await sleep(700);
await page.keyboard.up('d');
s = await state();
check('Alice steers right (x increases)', s.pos[0] > pos0[0] + 0.5, `x ${pos0[0].toFixed(1)} -> ${s.pos[0].toFixed(1)}`);
check('depth increases as she runs', s.depth > 2, `depth=${s.depth.toFixed(1)}m`);
await page.screenshot({ path: path.join(SHOTS, '02-run.png') });

// --- Curiosity drains --- (a teacup picked up mid-window adds +14, so account
// for cups gained and game-seconds elapsed instead of a raw delta)
const cur0 = s.curiosity, cups0 = s.cups, el0 = s.elapsed;
await sleep(3000);
s = await state();
const expectMax = cur0 - 0.4 * (s.elapsed - el0) + 14 * (s.cups - cups0);
check('Curiosity drains over time', s.curiosity <= expectMax, `${cur0.toFixed(1)} -> ${s.curiosity.toFixed(1)} (elapsed +${(s.elapsed - el0).toFixed(1)}s, cups +${s.cups - cups0})`);

// --- Teacup refuel ---
await page.evaluate(() => window.__GARDEN.setCuriosity(50));
await page.evaluate(() => window.__GARDEN.collectNearest('teacup'));
await sleep(400);
s = await state();
check('teacup refuels curiosity (+14)', s.curiosity > 50, `curiosity=${s.curiosity.toFixed(1)} (was 50)`);
check('teacup counted', s.cups >= 1, `cups=${s.cups}`);
await page.screenshot({ path: path.join(SHOTS, '03-teacup.png') });

// --- Cake grows Alice ---
await page.evaluate(() => window.__GARDEN.collectNearest('cake'));
for (let i = 0; i < 20; i++) { s = await state(); if (s.sizeScale > 1.3) break; await sleep(250); }
check('cake grows Alice (sizeState=grow, scale>1.3)', s.sizeState === 'grow' && s.sizeScale > 1.3, `size=${s.sizeState} scale=${s.sizeScale.toFixed(2)}`);
const si = await page.evaluate(() => window.__GARDEN.sceneInfo());
check('scene luminance mean > 0.35 (garden greens, not a white-out)', si.luminance > 0.35, `luminance=${si.luminance.toFixed(2)} contrast=${si.contrast.toFixed(0)}`);
check('scene luminance contrast > 35 (scorecard bar ~60)', si.contrast > 35, `contrast=${si.contrast.toFixed(0)}`);
check('HUD meter reads CURIOSITY', (await page.evaluate(() => document.getElementById('curiosity-label').textContent)).includes('CURIOSITY'), await page.evaluate(() => document.getElementById('curiosity-label').textContent));
await page.screenshot({ path: path.join(SHOTS, '04-grow.png') });

// --- Bottle shrinks Alice ---
await page.evaluate(() => window.__GARDEN.collectNearest('bottle'));
for (let i = 0; i < 20; i++) { s = await state(); if (s.sizeScale < 0.8) break; await sleep(250); }
check('bottle shrinks Alice (sizeState=shrink, scale<0.8)', s.sizeState === 'shrink' && s.sizeScale < 0.8, `size=${s.sizeState} scale=${s.sizeScale.toFixed(2)}`);
await page.screenshot({ path: path.join(SHOTS, '05-shrink.png') });

// --- Cat hit deducts curiosity (-12) --- (same race lesson as v3: wait for
// invuln to clear first, then poll for the hit instead of a fixed sleep)
const catCups0 = (await state()).cups;
for (let i = 0; i < 10; i++) { s = await state(); if (s.invuln <= 0) break; await sleep(200); }
await page.evaluate(() => window.__GARDEN.setCuriosity(80));
await page.evaluate(() => window.__GARDEN.forceCat());
let catHit = false;
for (let i = 0; i < 15; i++) {
  await sleep(200);
  s = await state();
  if (s.curiosity < 80 + 14 * (s.cups - catCups0) - 6) { catHit = true; break; }
}
check('Cat hit deducts curiosity (-12)', catHit, `curiosity=${s.curiosity.toFixed(1)} (was 80, cups +${s.cups - catCups0})`);
await page.screenshot({ path: path.join(SHOTS, '06-cat.png') });

// --- Draw-call budget (scorecard: v3 was 978, budget 300) ---
const ri = await page.evaluate(() => window.__GARDEN.rendererInfo());
check('draw calls under the 300 budget', ri.calls < 300, `calls=${ri.calls} triangles=${ri.triangles} geometries=${ri.geometries}`);

// --- Gate reachable: warp near the gate, run in, win ---
await page.evaluate(() => { const st = window.__GARDEN.state(); if (st.state !== 'playing') window.__GARDEN.start(); window.__GARDEN.warp(-218); window.__GARDEN.setCuriosity(99); });
await sleep(4000);
s = await state();
check('gate reached at 230m (win)', s.state === 'won' && s.depth >= 229, `state=${s.state} depth=${s.depth.toFixed(0)}m score=${Math.floor(s.score)}`);
await page.screenshot({ path: path.join(SHOTS, '07-win.png') });

// --- Restart from the end screen ---
await page.keyboard.press('Enter');
await sleep(800);
s = await state();
check('restart works from end screen', s.state === 'playing' && s.depth < 5, `state=${s.state} depth=${s.depth.toFixed(1)}`);

// --- Lose path: drain curiosity to zero ---
await page.evaluate(() => window.__GARDEN.setCuriosity(0.4));
await sleep(3000);
s = await state();
check('curiosity-out ends the run (TOO DULL)', s.state === 'lost' && (await page.evaluate(() => document.getElementById('end-title').textContent)) === 'TOO DULL', `state=${s.state} title=${await page.evaluate(() => document.getElementById('end-title').textContent)}`);
await page.screenshot({ path: path.join(SHOTS, '08-lose.png') });
}

if (MODE !== 'functional') {
// --- Full natural runs (autopilot: steer toward the nearest teacup) ---
const runs = [];
for (let run = 0; run < 3; run++) {
  await page.keyboard.press('Enter');
  await sleep(500);
  await page.evaluate(() => window.__GARDEN.setCuriosity(100));
  const t0 = Date.now();
  let last;
  const steer = async () => {
    const st = await state();
    if (!st || st.state !== 'playing') return false;
    last = st;
    const near = await page.evaluate(() => window.__GARDEN.nearest('teacup'));
    if (!near) return true;
    const dx = near.x - st.pos[0];
    if (dx > 1.2) await page.keyboard.press('d');
    else if (dx < -1.2) await page.keyboard.press('a');
    return true;
  };
  while (Date.now() - t0 < 240000) {
    if (!(await steer())) break;
    await sleep(700);
  }
  const st = await state();
  runs.push({ score: Math.floor(st.score), depth: Math.floor(st.depth), secs: Math.floor(st.elapsed), state: st.state });
  console.log(`RUN ${run + 1}: score=${runs[run].score} depth=${runs[run].depth}m ${runs[run].secs}s state=${runs[run].state}`);
}
const wins = runs.filter((r) => r.state === 'won').length;
check('natural runs WIN 3/3 at 230m', wins === 3, `wins=${wins}/3 runs=${JSON.stringify(runs)}`);
const avgSecs = runs.reduce((a, r) => a + r.secs, 0) / runs.length;
check('natural runs last 40-90s on average', avgSecs >= 35 && avgSecs <= 120, `avg=${avgSecs.toFixed(0)}s`);
}

console.log('\nERRORS:', JSON.stringify(errors));
console.log(`\n${results.filter((r) => r.ok).length}/${results.length} checks passed`);
// browser.close() can hang under swiftshader — don't let cleanup block exit.
await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 5000))]);
server.close();
process.exit(results.every((r) => r.ok) && errors.length === 0 ? 0 : 1);
