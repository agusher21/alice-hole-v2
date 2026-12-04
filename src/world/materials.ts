// materials.ts — shared material roles + procedural textures (ALICE HOLE v2)
//
// ONE named role per surface (scorecard: materials/textures — no more
// flat-colour boxes). All flat-shaded low-poly. Textures are canvas-made
// at runtime — no external assets, no paid APIs.

import * as THREE from 'three';

export const MAT = {
  // --- Alice (kept from v3) ---
  dressBlue: new THREE.MeshStandardMaterial({ flatShading: true, color: 0x4a86c8, roughness: 0.7 }),
  dressBlueDark: new THREE.MeshStandardMaterial({ flatShading: true, color: 0x3a6aa0, roughness: 0.7 }),
  apronWhite: new THREE.MeshStandardMaterial({ flatShading: true, color: 0xf8f4e8, roughness: 0.85 }),
  hairGold: new THREE.MeshStandardMaterial({ flatShading: true, color: 0xe8b83a, roughness: 0.55 }),
  skin: new THREE.MeshStandardMaterial({ flatShading: true, color: 0xf2c9a0, roughness: 0.65 }),
  shoeBlack: new THREE.MeshStandardMaterial({ flatShading: true, color: 0x1a1a22, roughness: 0.45 }),
  bowRed: new THREE.MeshStandardMaterial({ flatShading: true, color: 0xc02030, roughness: 0.6 }),
  collarWhite: new THREE.MeshStandardMaterial({ flatShading: true, color: 0xf8f4e8, roughness: 0.85 }),
  brass: new THREE.MeshStandardMaterial({ flatShading: true, color: 0xc9a227, metalness: 0.7, roughness: 0.3, emissive: 0x6a4a00, emissiveIntensity: 0.4 }),
  eyeDark: new THREE.MeshStandardMaterial({ flatShading: true, color: 0x1a1a22, roughness: 0.3 }),
  cheekPink: new THREE.MeshStandardMaterial({ flatShading: true, color: 0xe87a92, roughness: 0.8 }),
  // --- Garden ---
  grassGreen: new THREE.MeshStandardMaterial({ flatShading: true, color: 0x4a8a4a, roughness: 0.95 }),
  lawnLight: new THREE.MeshStandardMaterial({ flatShading: true, color: 0x5a9a4a, roughness: 0.95 }),
  hedgeDark: new THREE.MeshStandardMaterial({ flatShading: true, color: 0x2a5a2a, roughness: 0.9 }),
  hedgeLight: new THREE.MeshStandardMaterial({ flatShading: true, color: 0x3a7a3a, roughness: 0.9 }),
  roseRed: new THREE.MeshStandardMaterial({ flatShading: true, color: 0xd02030, emissive: 0x801020, emissiveIntensity: 0.5, roughness: 0.55 }),
  roseWhite: new THREE.MeshStandardMaterial({ flatShading: true, color: 0xf8f4e8, emissive: 0xc8b890, emissiveIntensity: 0.3, roughness: 0.6 }),
  petalPink: new THREE.MeshStandardMaterial({ flatShading: true, color: 0xe87a92, roughness: 0.7, side: THREE.DoubleSide }),
  trunkBrown: new THREE.MeshStandardMaterial({ flatShading: true, color: 0x6a4a2a, roughness: 0.9 }),
  leafGreen: new THREE.MeshStandardMaterial({ flatShading: true, color: 0x3a7a3a, roughness: 0.85 }),
  leafLight: new THREE.MeshStandardMaterial({ flatShading: true, color: 0x6ab86a, roughness: 0.85 }),
  cloudWhite: new THREE.MeshStandardMaterial({ flatShading: true, color: 0xffffff, emissive: 0xd8e8f8, emissiveIntensity: 0.4, roughness: 1 }),
  castleStone: new THREE.MeshStandardMaterial({ flatShading: true, color: 0x9a8a7a, roughness: 0.9 }),
  castleRoof: new THREE.MeshStandardMaterial({ flatShading: true, color: 0xc02030, roughness: 0.7 }),
  castleWindow: new THREE.MeshStandardMaterial({ flatShading: true, color: 0x2a3a4a, emissive: 0xffd76a, emissiveIntensity: 0.8, roughness: 0.4 }),
  goldTrim: new THREE.MeshStandardMaterial({ flatShading: true, color: 0xc9a227, metalness: 0.75, roughness: 0.25, emissive: 0xffd76a, emissiveIntensity: 0.7 }),
  malletWood: new THREE.MeshStandardMaterial({ flatShading: true, color: 0x8a5a2e, roughness: 0.75 }),
  hoopWhite: new THREE.MeshStandardMaterial({ flatShading: true, color: 0xf8f4e8, metalness: 0.3, roughness: 0.4 }),
  ballRed: new THREE.MeshStandardMaterial({ flatShading: true, color: 0xc02030, roughness: 0.35 }),
  ballBlack: new THREE.MeshStandardMaterial({ flatShading: true, color: 0x1a1a22, roughness: 0.35 }),
  stoneGrey: new THREE.MeshStandardMaterial({ flatShading: true, color: 0x8a8a86, roughness: 0.9 }),
  pathTan: new THREE.MeshStandardMaterial({ flatShading: true, color: 0xd8c49a, roughness: 0.95 }),
  skyBlue: new THREE.MeshStandardMaterial({ flatShading: true, color: 0x7ec8e8, roughness: 1 }),
} as const;

export type MatKey = keyof typeof MAT;

// --- Procedural canvas textures -------------------------------------------

function canvasTexture(size: number, draw: (c: CanvasRenderingContext2D, s: number) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const c = canvas.getContext('2d')!;
  draw(c, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Lawn: green base with blade speckle + faint mowing stripes. */
export function grassTexture(): THREE.CanvasTexture {
  return canvasTexture(256, (c, s) => {
    c.fillStyle = '#4a8a4a';
    c.fillRect(0, 0, s, s);
    // Mowing stripes (alternating light bands).
    c.fillStyle = 'rgba(255,255,255,0.06)';
    for (let i = 0; i < 4; i++) c.fillRect(0, i * 64, s, 32);
    // Blade speckle.
    for (let i = 0; i < 2600; i++) {
      const g = 110 + Math.random() * 60;
      c.fillStyle = `rgba(${40 + Math.random() * 30},${g | 0},${40 + Math.random() * 20},0.5)`;
      c.fillRect(Math.random() * s, Math.random() * s, 2, 3 + Math.random() * 3);
    }
  });
}

/** Hedge: dark green with lighter leaf blobs. */
export function hedgeTexture(): THREE.CanvasTexture {
  return canvasTexture(128, (c, s) => {
    c.fillStyle = '#2a5a2a';
    c.fillRect(0, 0, s, s);
    for (let i = 0; i < 420; i++) {
      const g = 90 + Math.random() * 70;
      c.fillStyle = `rgba(${30 + Math.random() * 20},${g | 0},${30 + Math.random() * 20},0.7)`;
      c.beginPath();
      c.arc(Math.random() * s, Math.random() * s, 2 + Math.random() * 4, 0, Math.PI * 2);
      c.fill();
    }
  });
}

/** Text label card ("EAT ME" / "DRINK ME" / depth markers). */
export function labelTexture(text: string, bg = '#f8f4e8', fg = '#a03a5a'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const c = canvas.getContext('2d')!;
  c.fillStyle = bg;
  c.fillRect(0, 0, 256, 128);
  c.strokeStyle = fg;
  c.lineWidth = 6;
  c.strokeRect(8, 8, 240, 112);
  c.fillStyle = fg;
  c.font = 'bold 44px Georgia, serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(text, 128, 66);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
