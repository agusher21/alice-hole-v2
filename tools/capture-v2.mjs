// capture-v2.mjs — Alice Hole v2 REAL motion footage (1280x720, 15fps).
// Same proven technique as v3's capture.mjs: hijack the clock. Before page
// scripts run, override performance.now() with a fake clock and queue
// requestAnimationFrame callbacks. The driver steps the game 1/15
// game-second at a time and screenshots after every step.
// (The Loop clamps dt to 0.05s, so each step advances 0.05 game-s — the
// footage runs at 0.75x game speed, imperceptible in a demo, same as v3.)
// Serves dist/ (the production build) on 127.0.0.1:8137.
// Run: node tools/capture-v2.mjs (from the project root) — ~8 min.
// Output: tools/video-frames-v2/ (title.png, win.png, run/teacups/grow/cat/gate/f####.jpg)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const ROOT = path.resolve(import.meta.dirname, '..');
const DIST = path.join(ROOT, 'dist');
const OUT = path.join(ROOT, 'tools', 'video-frames-v2');
fs.mkdirSync(OUT, { recursive: true });
const PORT = 8137;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };

const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  const rel = url === '/' ? 'index.html' : url.replace(/\/$/, '/index.html');
  const fp = path.join(DIST, rel);
  if (!fp.startsWith(DIST)) { res.writeHead(403); res.end(); return; }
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
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));

// --- fake clock + manual rAF, installed before any page script runs ---
await page.addInitScript(() => {
  let fakeNow = 1000;
  const queue = [];
  window.__rafQueue = queue;
  performance.now = () => fakeNow;
  window.requestAnimationFrame = (cb) => { queue.push(cb); return queue.length; };
  window.cancelAnimationFrame = () => {};
  window.__step = (ms) => {
    fakeNow += ms;
    const cb = queue.shift();
    if (!cb) return false;
    cb(fakeNow);
    return true;
  };
});

const state = () => page.evaluate(() => window.__GARDEN && window.__GARDEN.state());

// Steer Alice toward the nearest AHEAD item of a kind (teacups follow the
// Rabbit's sine path, so chasing cups keeps her on the Rabbit's trail).
// Manages one held key ('a' / 'd') across frames; releases when centred
// or when no item is ahead.
let heldKey = null;
async function steerToward(kind) {
  const target = await page.evaluate((k) => {
    const g = window.__GARDEN;
    if (!g) return null;
    const s = g.state();
    const n = g.nearest(k);
    if (!n) return null;
    if (n.z > s.pos[2] - 1) return null; // only items ahead (z decreases forward)
    return { dx: n.x - s.pos[0] };
  }, kind);
  const want = !target ? null : target.dx > 0.3 ? 'd' : target.dx < -0.3 ? 'a' : null;
  if (want !== heldKey) {
    if (heldKey) await page.keyboard.up(heldKey);
    if (want) await page.keyboard.down(want);
    heldKey = want;
  }
}
async function releaseKeys() {
  if (heldKey) { await page.keyboard.up(heldKey); heldKey = null; }
}

async function captureScene(scene, frames, steerKind = null) {
  const dir = path.join(OUT, scene);
  fs.mkdirSync(dir, { recursive: true });
  let stepped = 0;
  for (let i = 1; i <= frames; i++) {
    if (steerKind) await steerToward(steerKind);
    const ok = await page.evaluate(() => window.__step(1000 / 15));
    if (!ok) { console.log(`scene ${scene}: rAF queue empty at frame ${i}`); break; }
    stepped = i;
    const buf = await page.screenshot({ type: 'jpeg', quality: 82 });
    fs.writeFileSync(path.join(dir, `f${String(i).padStart(4, '0')}.jpg`), buf);
  }
  await releaseKeys();
  console.log(`scene ${scene}: ${stepped} frames, state=${JSON.stringify(await state())}`);
  return stepped;
}

await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load', timeout: 30000 });
await page.waitForTimeout(3000);
await page.evaluate(() => window.__step(1000 / 15));
console.log('STATE after load:', JSON.stringify(await state()));

// S1 title card (still, for the 2s zoompan title segment) — the title screen
await page.screenshot({ path: path.join(OUT, 'title.png') });

// S2 run — start the run, Alice runs through the garden chasing the Rabbit, 6s (90f)
// Straight down the middle (x=0): the Rabbit weaves across her line.
await page.evaluate(() => { window.__GARDEN.start(); window.__GARDEN.setCuriosity(99); });
await captureScene('run', 90);

// S3 teacups — warp to the x=0 crossing of the cup path (z=-132; the path
// crosses x=0 at z=-139.6), straight run collects ~3 cups, ~5s (75f).
// (Steering was tried and dropped: the driver steered Alice to the mirror
// side of the path in this stretch, 0 cups. The crossing needs no steering.)
await page.evaluate(() => { const s = window.__GARDEN.state(); if (s.state !== 'playing') window.__GARDEN.start(); window.__GARDEN.warp(-132); window.__GARDEN.setCuriosity(99); });
await captureScene('teacups', 75);

// S4 grow — warp near a cake, eat it, grown Alice steps over hedges, 5s (75f)
await page.evaluate(() => { const s = window.__GARDEN.state(); if (s.state !== 'playing') window.__GARDEN.start(); window.__GARDEN.warp(-58); window.__GARDEN.setCuriosity(99); window.__GARDEN.collectNearest('cake'); });
await captureScene('grow', 75);

// S5 cat — warp near the Cat, drink (shrink), Cat fades in and lunges, 7s (105f)
await page.evaluate(() => { const s = window.__GARDEN.state(); if (s.state !== 'playing') window.__GARDEN.start(); window.__GARDEN.warp(-48); window.__GARDEN.setCuriosity(99); window.__GARDEN.collectNearest('bottle'); window.__GARDEN.forceCat(); });
await captureScene('cat', 105);

// S6 gate — warp near the gate, run in, win on the last frames, ~5.3s (80f)
await page.evaluate(() => { const s = window.__GARDEN.state(); if (s.state !== 'playing') window.__GARDEN.start(); window.__GARDEN.warp(-205); window.__GARDEN.setCuriosity(99); });
await captureScene('gate', 80);

// Make sure the win landed before the end card shot.
let st = await state();
for (let i = 0; i < 40 && st.state !== 'won'; i++) {
  await page.evaluate(() => window.__step(1000 / 15));
  st = await state();
}
console.log('STATE before win shot:', JSON.stringify(st));

// S7 end card — the win screen, held
await page.screenshot({ path: path.join(OUT, 'win.png') });

console.log('ERRORS:', JSON.stringify(errors));
await browser.close();
server.close();
process.exit(0);
