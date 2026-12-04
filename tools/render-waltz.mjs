// render-waltz.mjs — render the game's music-box waltz to a WAV bed.
// Same notes as src/systems/audio.ts (C major pentatonic, 3/4, 0.625s per
// note; every 3rd step also plucks the octave below). Music-box pluck =
// sine + 2nd harmonic with an exponential decay envelope.
// Run: node tools/render-waltz.mjs [seconds] [out.wav]
// Defaults: 36s, tools/video-frames-v2/waltz-bed.wav
import fs from 'node:fs';
import path from 'node:path';

const WALTZ = [
  523.25, 659.25, 783.99,
  587.33, 783.99, 880.0,
  659.25, 880.0, 1046.5,
  783.99, 659.25, 523.25,
];
const STEP_DUR = 0.625;
const SR = 44100;
const dur = parseFloat(process.argv[2] || '36');
const out = process.argv[3] || path.resolve(import.meta.dirname, 'video-frames-v2', 'waltz-bed.wav');

const n = Math.floor(dur * SR);
const buf = new Float32Array(n);

// pluck: sine + 2nd harmonic (0.5x), exp decay tau ~0.4s
function pluck(start, freq, vol) {
  const i0 = Math.floor(start * SR);
  const len = Math.min(n - i0, Math.floor(1.8 * SR));
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const env = Math.exp(-t / 0.4);
    const env2 = Math.exp(-t / 0.18);
    buf[i0 + i] += vol * env * Math.sin(2 * Math.PI * freq * t)
      + vol * 0.5 * env2 * Math.sin(2 * Math.PI * freq * 2 * t);
  }
}

let step = 0;
for (let t = 0; t < dur; t += STEP_DUR, step++) {
  const freq = WALTZ[step % WALTZ.length];
  pluck(t, freq, 0.22);
  if (step % 3 === 0) pluck(t, freq / 2, 0.12);
}

// Normalise to -3 dB peak (ffmpeg sets the bed level in the mix).
let peak = 0;
for (const v of buf) peak = Math.max(peak, Math.abs(v));
const gain = 0.7 / (peak || 1);
const pcm = new Int16Array(n);
for (let i = 0; i < n; i++) pcm[i] = Math.max(-32768, Math.min(32767, Math.round(buf[i] * gain * 32767)));

// Minimal WAV writer (16-bit mono 44.1k).
const dataSize = pcm.length * 2;
const header = Buffer.alloc(44);
header.write('RIFF', 0); header.writeUInt32LE(36 + dataSize, 4); header.write('WAVE', 8);
header.write('fmt ', 12); header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20);
header.writeUInt16LE(1, 22); header.writeUInt32LE(SR, 24); header.writeUInt32LE(SR * 2, 28);
header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34);
header.write('data', 36); header.writeUInt32LE(dataSize, 40);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, Buffer.concat([header, Buffer.from(pcm.buffer)]));
console.log(`waltz bed: ${dur}s, peak-normalised, wrote ${out}`);
