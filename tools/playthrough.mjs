// playthrough.mjs — a REAL playthrough (no cheats): real keyboard input,
// no setCuriosity, no warp, no collectNearest. Steer toward the nearest
// teacup like a player would, at speed 2. Screenshots every ~10 s.
// Usage: node tools/playthrough.mjs  (own server on 8135, serves dist/)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const ROOT = path.resolve(import.meta.dirname, '..');
const SHOTS = path.join(ROOT, 'tools', 'shots');
fs.mkdirSync(SHOTS, { recursive: true });
const PORT = 8135;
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
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
const errors = [];
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
page.on('response', (r) => { if (r.status() >= 400) errors.push(`HTTP ${r.status()} ${r.url()}`); });
const state = () => page.evaluate(() => window.__GARDEN && window.__GARDEN.state());
const sleep = (ms) => page.waitForTimeout(ms);

await page.goto(`http://127.0.0.1:${PORT}/?speed=5`, { waitUntil: 'load', timeout: 30000 });
await sleep(2500);
await page.keyboard.press('Enter');
await sleep(500);
const t0 = Date.now();
let shot = 0;
let last = null;
let held = null; // 'a' | 'd' | null — track which key is held
async function setHold(next) {
  if (held === next) return;
  if (held) await page.keyboard.up(held);
  held = next;
  if (held) await page.keyboard.down(held);
}
while (Date.now() - t0 < 240000) {
  const st = await state();
  if (!st || st.state !== 'playing') break;
  last = st;
  const near = await page.evaluate(() => window.__GARDEN.nearest('teacup'));
  if (near) {
    const dx = near.x - st.pos[0];
    await setHold(dx > 1.0 ? 'd' : dx < -1.0 ? 'a' : null);
  } else {
    await setHold(null);
  }
  // Pulse when the Cat is close (read via a cheap proxy: curiosity drops are
  // visible in state; instead pulse on a timer when depth is in Cat bands).
  if (st.depth > 50 && st.depth < 60 && st.invuln <= 0) {
    await page.keyboard.press('Space');
  }
  if (Math.floor((Date.now() - t0) / 10000) > shot) {
    shot = Math.floor((Date.now() - t0) / 10000);
    await page.screenshot({ path: path.join(SHOTS, `play-${String(shot).padStart(2, '0')}.png`) });
    console.log(`t=${Math.floor((Date.now() - t0) / 1000)}s depth=${Math.floor(st.depth)}m score=${Math.floor(st.score)} curiosity=${st.curiosity.toFixed(0)} cups=${st.cups} size=${st.sizeState}`);
  }
  await sleep(600);
}
await setHold(null);
const st = await state();
console.log(`\nPLAYTHROUGH: state=${st?.state} score=${Math.floor(st?.score ?? 0)} depth=${Math.floor(st?.depth ?? 0)}m ${Math.floor(st?.elapsed ?? 0)}s curiosity=${(st?.curiosity ?? 0).toFixed(0)} cups=${st?.cups}`);
console.log('ERRORS:', JSON.stringify(errors));
await page.screenshot({ path: path.join(SHOTS, 'play-end.png') });
await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 5000))]);
server.close();
process.exit(st?.state === 'won' && errors.length === 0 ? 0 : 1);
