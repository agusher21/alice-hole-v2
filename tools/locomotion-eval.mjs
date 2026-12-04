// locomotion-eval.mjs — Alice locomotion evaluation (Playwright, local server).
// Proves three-procedural-locomotion drives Alice with a real, visible run
// cycle: poses differ across timestamps, legs anti-phase, arms swing,
// footsteps fire, speed reads ~4.6 m/s, she advances down the lawn.
// Also checks grow/shrink sizes keep a readable cycle.
// Usage: node tools/locomotion-eval.mjs  (serves dist/ on 127.0.0.1:8136)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const ROOT = path.resolve(import.meta.dirname, '..');
const SHOTS = path.join(ROOT, 'tools', 'shots');
fs.mkdirSync(SHOTS, { recursive: true });
const PORT = 8136;
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.css': 'text/css', '.json': 'application/json', '.png': 'image/png',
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

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
}
const errors = [];

async function evalSize(size, tag) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => errors.push(`[${tag}] PAGEERROR: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`[${tag}] CONSOLE: ${m.text()}`); });
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`[${tag}] HTTP ${r.status()} ${r.url()}`); });
  const pose = () => page.evaluate(() => window.__GARDEN && window.__GARDEN.pose());
  const state = () => page.evaluate(() => window.__GARDEN && window.__GARDEN.state());
  await page.goto(`http://127.0.0.1:${PORT}/?show=char&size=${size}&speed=3`, { waitUntil: 'load', timeout: 30000 });
  await page.waitForTimeout(2500);
  const p0 = await pose();
  check(`[${tag}] __GARDEN pose hook present`, !!p0 && typeof p0.speed === 'number', p0 ? `gait=${p0.gaitMode}` : 'no hook');
  const s0 = await state();
  // Sample poses over ~3.5 s of wall time (game time runs 3x).
  const samples = [];
  for (let i = 0; i < 10; i++) {
    const p = await pose();
    if (p) samples.push(p);
    if (i === 2) await page.screenshot({ path: path.join(SHOTS, `char-${tag}-1.png`) });
    if (i === 5) await page.screenshot({ path: path.join(SHOTS, `char-${tag}-2.png`) });
    if (i === 8) await page.screenshot({ path: path.join(SHOTS, `char-${tag}-3.png`) });
    await page.waitForTimeout(350);
  }
  const s1 = await state();
  const speeds = samples.map((p) => p.speed);
  const avgSpeed = speeds.reduce((a, b) => a + b, 0) / speeds.length;
  const expectSpeed = size === 'grow' ? 5.15 : size === 'shrink' ? 3.91 : 4.6;
  check(`[${tag}] speed reads ~${expectSpeed} m/s`, Math.abs(avgSpeed - expectSpeed) < 0.8, `avg=${avgSpeed.toFixed(2)}`);
  check(`[${tag}] gait is running (runBlend>0.5)`, samples.some((p) => p.runBlend > 0.5), `runBlend max=${Math.max(...samples.map((p) => p.runBlend)).toFixed(2)} gait=${samples[0]?.gaitMode}`);
  const thighL = samples.map((p) => p.thighL);
  const thighR = samples.map((p) => p.thighR);
  const spanL = Math.max(...thighL) - Math.min(...thighL);
  const spanR = Math.max(...thighR) - Math.min(...thighR);
  check(`[${tag}] thighL cycle span > 1.0 rad`, spanL > 1.0, `span=${spanL.toFixed(2)} rad`);
  check(`[${tag}] thighR cycle span > 1.0 rad`, spanR > 1.0, `span=${spanR.toFixed(2)} rad`);
  // Anti-phase: at least one sample where the legs point opposite ways.
  const anti = samples.some((p) => p.thighL > 0.2 && p.thighR < -0.2) || samples.some((p) => p.thighL < -0.2 && p.thighR > 0.2);
  check(`[${tag}] legs anti-phase (not sliding together)`, anti, `samples=${samples.map((p) => `(${p.thighL.toFixed(1)},${p.thighR.toFixed(1)})`).join(' ')}`);
  const armL = samples.map((p) => p.armL);
  const armSpan = Math.max(...armL) - Math.min(...armL);
  check(`[${tag}] arms swing (armL span > 0.15 rad)`, armSpan > 0.15, `span=${armSpan.toFixed(2)} rad`);
  const last = samples[samples.length - 1];
  check(`[${tag}] footsteps fire`, (last?.footsteps ?? 0) > 0, `steps=${last?.footsteps}`);
  const dz = (s0?.pos?.[2] ?? 0) - (s1?.pos?.[2] ?? 0);
  check(`[${tag}] Alice advances down the lawn (z decreases)`, dz > 3, `z ${s0?.pos?.[2]?.toFixed(1)} -> ${s1?.pos?.[2]?.toFixed(1)}`);
  await page.close();
  return samples;
}

await evalSize('normal', 'normal');
await evalSize('grow', 'grow');
await evalSize('shrink', 'shrink');

console.log('\nERRORS:', JSON.stringify(errors));
console.log(`\n${results.filter((r) => r.ok).length}/${results.length} checks passed`);
await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 5000))]);
server.close();
process.exit(results.every((r) => r.ok) && errors.length === 0 ? 0 : 1);
