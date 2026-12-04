// audio.ts — WebAudio synth, zero audio files (ALICE HOLE v2)
//
// A dreamy music-box waltz + event chimes. Everything is synthesised at
// runtime; no audio assets, no network. init() must run from a user gesture.
// Ported from v3's audio.js (same waltz, same SFX).

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let dangerGain: GainNode | null = null;
let musicTimer: ReturnType<typeof setInterval> | null = null;
let nextNoteTime = 0;
let step = 0;

// Music-box waltz: C major pentatonic, 3/4, ~96 BPM (bar = 1.875s).
const WALTZ = [
  523.25, 659.25, 783.99,
  587.33, 783.99, 880.0,
  659.25, 880.0, 1046.5,
  783.99, 659.25, 523.25,
];
const STEP_DUR = 1.875 / 3; // 0.625s per note

export function initAudio(): void {
  if (ctx) {
    if (ctx.state === 'suspended') void ctx.resume();
    return;
  }
  ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  startPad();
  startDanger();
  nextNoteTime = ctx.currentTime + 0.1;
  step = 0;
  musicTimer = setInterval(scheduleMusic, 120);
}

function startPad(): void {
  if (!ctx || !master) return;
  const g = ctx.createGain();
  g.gain.value = 0.035;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 900;
  g.connect(lp).connect(master);
  for (const [freq, type, vol] of [[261.63, 'sine', 1], [262.3, 'sine', 0.8], [130.81, 'triangle', 0.35]] as const) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    const og = ctx.createGain();
    og.gain.value = vol;
    o.connect(og).connect(g);
    o.start();
  }
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.08;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.015;
  lfo.connect(lfoGain).connect(g.gain);
  lfo.start();
}

function startDanger(): void {
  if (!ctx || !master) return;
  dangerGain = ctx.createGain();
  dangerGain.gain.value = 0;
  dangerGain.connect(master);
  const o = ctx.createOscillator();
  o.type = 'sine';
  o.frequency.value = 55;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 1.4;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.05;
  lfo.connect(lfoGain).connect(dangerGain.gain);
  o.connect(dangerGain);
  o.start();
  lfo.start();
}

export function setDanger(level: number): void {
  if (dangerGain && ctx) dangerGain.gain.setTargetAtTime(level * 0.16, ctx.currentTime, 0.4);
}

function scheduleMusic(): void {
  if (!ctx) return;
  while (nextNoteTime < ctx.currentTime + 0.35) {
    const freq = WALTZ[step % WALTZ.length];
    pluck(freq, nextNoteTime, 0.11);
    if (step % 3 === 0) pluck(freq / 2, nextNoteTime, 0.06);
    nextNoteTime += STEP_DUR;
    step++;
  }
}

function pluck(freq: number, when: number, vol: number): void {
  if (!ctx || !master) return;
  const o = ctx.createOscillator();
  o.type = 'sine';
  o.frequency.value = freq;
  const o2 = ctx.createOscillator();
  o2.type = 'triangle';
  o2.frequency.value = freq * 2;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(vol, when + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, when + 0.7);
  const g2 = ctx.createGain();
  g2.gain.value = 0.25;
  o.connect(g).connect(master);
  o2.connect(g2).connect(g);
  o.start(when);
  o.stop(when + 0.75);
  o2.start(when);
  o2.stop(when + 0.75);
}

function blip(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.25, slideTo: number | null = null): void {
  if (!ctx || !master) return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function noiseBurst(dur: number, vol: number, filterFreq: number): void {
  if (!ctx || !master) return;
  const t = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = filterFreq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(master);
  src.start(t);
}

export function sfxClick(): void { blip(880, 0.12, 'sine', 0.2); }
export function sfxPickup(combo = 1): void {
  blip(660 + combo * 60, 0.16, 'sine', 0.22);
  setTimeout(() => blip(990 + combo * 60, 0.2, 'sine', 0.18), 70);
}
export function sfxWatch(): void { blip(1200, 0.07, 'square', 0.08); setTimeout(() => blip(900, 0.07, 'square', 0.08), 90); }
export function sfxGrow(): void { blip(300, 0.5, 'sine', 0.25, 950); }
export function sfxShrink(): void { blip(950, 0.5, 'sine', 0.25, 280); }
export function sfxHit(): void { blip(110, 0.3, 'sawtooth', 0.3, 55); noiseBurst(0.2, 0.25, 500); }
export function sfxPulse(): void { noiseBurst(0.35, 0.18, 2400); blip(440, 0.3, 'sine', 0.12, 880); }
export function sfxCat(): void { blip(700, 0.25, 'sine', 0.2, 500); setTimeout(() => blip(500, 0.3, 'sine', 0.2, 760), 120); }
export function sfxGate(): void { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => setTimeout(() => blip(f, 0.5, 'sine', 0.22), i * 130)); }
export function sfxWin(): void { [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => setTimeout(() => blip(f, 0.6, 'sine', 0.22), i * 140)); }
export function sfxLose(): void { [392, 329.63, 261.63, 196].forEach((f, i) => setTimeout(() => blip(f, 0.6, 'triangle', 0.2), i * 180)); }

export function disposeAudio(): void {
  if (musicTimer) clearInterval(musicTimer);
  musicTimer = null;
  if (ctx) void ctx.close();
  ctx = null;
  master = null;
  dangerGain = null;
}
