// design.ts — ALICE HOLE v2: the Queen's Garden (design constants)
//
// Proven v3 economy, kept unchanged. The world is a 230 m garden path
// along -Z (start z=+8, gate z=-222). Alice RUNS (she does not fall).

export const GARDEN = {
  length: 250, // z from +10 (start) to -240 (gate)
  halfWidth: 13,
  gateZ: -222,
  goalDistance: 230,
} as const;

export const SIZE = {
  normal: { scale: 1, drain: 1.0, speed: 1.0, hitbox: 1.0 },
  grow: { scale: 1.45, drain: 1.6, speed: 1.12, hitbox: 1.35 },
  shrink: { scale: 0.62, drain: 0.55, speed: 0.85, hitbox: 0.7 },
} as const;

export type SizeState = keyof typeof SIZE;

export const BASE_SPEED = 4.6; // m/s — 230 m in ~50 s
export const BASE_DRAIN = 0.65; // curiosity per second
export const STRAFE = 8; // lateral speed, units/s (via heading steer)

export const ECONOMY = {
  teacupCuriosity: 14,
  teacupScore: 100, // x combo
  watchScore: 150,
  keyScore: 150,
  cakeScore: 50,
  bottleScore: 50,
  catDamage: 12,
  soldierDamage: 10,
  hazardDamage: 6,
  pulseCost: 6,
  pulseCooldown: 1.5,
  invulnSeconds: 1.2,
  catCooldown: 3,
  comboWindow: 3.5,
  comboMax: 5,
  gateBonus: 500,
} as const;

export const DEPTH_MARKERS: Array<[number, string]> = [
  [50, '50 m — THE ROSE ARCH'],
  [100, '100 m — THE CROQUET LAWN'],
  [150, '150 m — THE TOPIARY GARDEN'],
  [200, '200 m — THE GATE IS NEAR'],
];

// Garden depth palette (fraction of the 230 m run) — all BRIGHT daylight.
// The lawn warms toward rose-gold near the gate; luminance stays high.
export const PALETTE = [
  { f: 0.0, bg: 0x9fd4e8, fog: 0x9fd4e8, amb: 0xfff2d8 }, // sky blue morning
  { f: 0.45, bg: 0x8fc8e0, fog: 0x8fc8e0, amb: 0xf2f8d8 }, // deeper sky
  { f: 1.0, bg: 0xf2c9a8, fog: 0xf2c9a8, amb: 0xffe0d0 }, // golden hour at the gate
] as const;
