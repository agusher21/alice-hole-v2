// hud.ts — HUD + overlay updates (ALICE HOLE v2)
//
// The themed serif HUD is carried over from v3 (the one scorecard
// category that passed). Element IDs match index.html.

export interface HudState {
  curiosity: number;
  score: number;
  depth: number;
  cups: number;
  sizeState: string;
  combo: number;
}

function el(id: string): HTMLElement | null {
  return document.getElementById(id);
}

export function updateHud(s: HudState): void {
  const bar = el('curiosity-bar');
  if (bar) bar.style.width = `${Math.max(0, Math.min(100, s.curiosity))}%`;
  const num = el('curiosity-num');
  if (num) num.textContent = `${Math.floor(Math.max(0, s.curiosity))} / 100`;
  const score = el('score');
  if (score) score.textContent = `${Math.floor(s.score)}`;
  const depth = el('depth');
  if (depth) depth.textContent = `DISTANCE ${Math.floor(s.depth)} m`;
  const cups = el('cups');
  if (cups) cups.textContent = `☕ TEACUPS ${s.cups}`;
  const badge = el('size-badge');
  if (badge) {
    badge.textContent = `SIZE · ${s.sizeState.toUpperCase()}`;
    badge.className = s.sizeState === 'grow' ? 'grow' : s.sizeState === 'shrink' ? 'shrink' : '';
  }
  const combo = el('combo');
  if (combo) {
    if (s.combo > 1) {
      combo.textContent = `COMBO ×${s.combo}`;
      combo.style.opacity = '1';
    } else {
      combo.style.opacity = '0';
    }
  }
}

export function showTitle(): void {
  el('title-screen')?.classList.remove('hidden');
  el('end-screen')?.classList.add('hidden');
  const hud = el('hud-top');
  if (hud) hud.style.display = 'none';
  const hint = el('hint');
  if (hint) hint.style.display = 'none';
}

export function showPlaying(): void {
  el('title-screen')?.classList.add('hidden');
  el('end-screen')?.classList.add('hidden');
  const hud = el('hud-top');
  if (hud) hud.style.display = 'flex';
  const hint = el('hint');
  if (hint) hint.style.display = 'block';
}

export function showEnd(won: boolean, score: number): void {
  el('title-screen')?.classList.add('hidden');
  const end = el('end-screen');
  end?.classList.remove('hidden');
  // Hide the in-play HUD + hint: they sit at the same bottom edge as
  // the end-screen footer and showed through the old overlay.
  const hud = el('hud-top');
  if (hud) hud.style.display = 'none';
  const hint = el('hint');
  if (hint) hint.style.display = 'none';
  const title = el('end-title');
  if (title) title.textContent = won ? 'THE GATE OPENS' : 'TOO DULL';
  const sub = el('end-sub');
  if (sub) sub.textContent = won ? 'CURIOSITY CARRIED YOU HOME' : 'THE RUN GOT BORING';
  const sc = el('end-score');
  if (sc) sc.textContent = `SCORE ${Math.floor(score)}`;
}

export function flash(): void {
  const f = el('flash');
  if (!f) return;
  f.style.transition = 'none';
  f.style.opacity = '0.55';
  requestAnimationFrame(() => {
    f.style.transition = 'opacity .5s';
    f.style.opacity = '0';
  });
}
