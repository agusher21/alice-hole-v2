// background.ts — the layered background (ALICE HOLE v2)
//
// Toni's steer (4 Dec ~23:15 WIB): "Dalam 3d bro Dan background yang
// menarik" — the background must be interesting, layered, deep and alive,
// never a flat skybox. Built in layers:
//   near  — hedge walls + rose arches (in garden.ts)
//   mid   — croquet lawn, trees (in garden.ts)
//   far   — castle silhouette, big trees, rolling hills, clouds
//   air   — sun disc, drifting clouds, floating rose petals, butterflies
// Fog is atmosphere BETWEEN layers, never a white-out (v3's failure).
// Repeats are InstancedMesh (scorecard: performance).

import * as THREE from 'three';
import { MAT } from './materials';

export interface BackgroundHandle {
  update(dt: number, t: number, focusZ: number): void;
  dispose(): void;
}

function skyGradientTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 256;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#5aa8dd'); // zenith
  grad.addColorStop(0.55, '#9fd4e8'); // mid sky
  grad.addColorStop(0.8, '#d8ecdc'); // pale horizon
  grad.addColorStop(1, '#f2e8c8'); // warm haze at the ground line
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildBackground(scene: THREE.Scene): BackgroundHandle {
  const group = new THREE.Group();
  scene.add(group);
  const disposables: Array<{ dispose(): void }> = [];

  // --- Sky dome (follows the camera, so it never ends) ---
  const skyTex = skyGradientTexture();
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(420, 16, 12),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false }),
  );
  dome.name = 'sky-dome';
  group.add(dome);

  // --- Sun disc + glow (follows the camera) ---
  const sunDisc = new THREE.Mesh(
    new THREE.CircleGeometry(14, 24),
    new THREE.MeshBasicMaterial({ color: 0xfff6c8, fog: false }),
  );
  sunDisc.position.set(90, 120, -300);
  group.add(sunDisc);
  const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(), color: 0xfff2b8, transparent: true, opacity: 0.55,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  }));
  sunGlow.scale.setScalar(90);
  sunGlow.position.copy(sunDisc.position);
  group.add(sunGlow);

  // --- Clouds: one InstancedMesh of puffs (14 clouds x 4 puffs) ---
  const CLOUDS = 14;
  const PUFFS = 4;
  const cloudGeo = new THREE.SphereGeometry(1, 7, 5);
  const clouds = new THREE.InstancedMesh(cloudGeo, MAT.cloudWhite, CLOUDS * PUFFS);
  clouds.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  clouds.frustumCulled = false;
  group.add(clouds);
  const cloudBase: Array<{ x: number; y: number; z: number; s: number; drift: number }> = [];
  for (let i = 0; i < CLOUDS; i++) {
    const cx = (Math.random() - 0.5) * 240;
    const cy = 26 + Math.random() * 22;
    const cz = -20 - Math.random() * 240;
    const cs = 6 + Math.random() * 8;
    cloudBase.push({ x: cx, y: cy, z: cz, s: cs, drift: 0.4 + Math.random() * 0.6 });
  }
  const puffOffsets = [
    { x: 0, y: 0, z: 0, s: 1 },
    { x: -4, y: -1, z: 1, s: 0.7 },
    { x: 4, y: -1, z: -1, s: 0.75 },
    { x: 1.5, y: 2, z: 0.5, s: 0.6 },
  ];

  // --- The Queen's castle (far silhouette, z -265) ---
  const castle = new THREE.Group();
  castle.position.set(-38, 0, -265);
  const keep = new THREE.Mesh(new THREE.BoxGeometry(14, 22, 10), MAT.castleStone);
  keep.position.y = 11;
  castle.add(keep);
  for (const [x, z] of [[-7, -4], [7, -4], [-7, 4], [7, 4]] as const) {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.6, 28, 6), MAT.castleStone);
    tower.position.set(x, 14, z);
    castle.add(tower);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.8, 7, 6), MAT.castleRoof);
    roof.position.set(x, 31, z);
    castle.add(roof);
  }
  const wall = new THREE.Mesh(new THREE.BoxGeometry(34, 7, 3), MAT.castleStone);
  wall.position.set(0, 3.5, 6);
  castle.add(wall);
  // Lit windows — the castle is inhabited, not a grey box.
  for (const [x, y] of [[-4, 14], [0, 17], [4, 14], [-4, 8], [4, 8]] as const) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2), MAT.castleWindow);
    win.position.set(x, y, 5.05);
    castle.add(win);
  }
  // Flag on the keep.
  const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 5, 5), MAT.trunkBrown);
  flagPole.position.set(0, 24, 0);
  castle.add(flagPole);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.4), MAT.roseRed);
  flag.position.set(1.3, 25.5, 0);
  flag.material = MAT.roseRed;
  castle.add(flag);
  castle.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = false; });
  group.add(castle);

  // --- Distant trees (instanced trunks + canopies) ---
  const DTREES = 30;
  const trunkGeo = new THREE.CylinderGeometry(0.8, 1.2, 8, 5);
  const trunks = new THREE.InstancedMesh(trunkGeo, MAT.trunkBrown, DTREES);
  const canopyGeo = new THREE.SphereGeometry(4.5, 7, 5);
  const canopies = new THREE.InstancedMesh(canopyGeo, MAT.leafGreen, DTREES);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < DTREES; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const x = side * (35 + Math.random() * 55);
    const z = -40 - Math.random() * 210;
    const s = 0.8 + Math.random() * 1.1;
    dummy.position.set(x, 4 * s, z);
    dummy.scale.setScalar(s);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x, (8 + 4.5) * s, z);
    dummy.updateMatrix();
    canopies.setMatrixAt(i, dummy.matrix);
  }
  trunks.instanceMatrix.needsUpdate = true;
  canopies.instanceMatrix.needsUpdate = true;
  group.add(trunks, canopies);

  // --- Rolling hills on the horizon ---
  for (const [x, s] of [[-90, 1.2], [0, 1.5], [90, 1.1]] as const) {
    const hill = new THREE.Mesh(new THREE.SphereGeometry(60, 12, 8), MAT.leafGreen);
    hill.scale.set(s, 0.22 * s, 0.5 * s);
    hill.position.set(x, -2, -295);
    group.add(hill);
  }

  // --- Drifting rose petals (instanced, animated) ---
  const PETALS = 60;
  const petalGeo = new THREE.PlaneGeometry(0.22, 0.3);
  const petals = new THREE.InstancedMesh(petalGeo, MAT.petalPink, PETALS);
  petals.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  petals.frustumCulled = false;
  group.add(petals);
  const petalState = Array.from({ length: PETALS }, () => ({
    x: (Math.random() - 0.5) * 30,
    y: 0.5 + Math.random() * 6,
    z: 0,
    fall: 0.25 + Math.random() * 0.35,
    sway: 0.5 + Math.random() * 1,
    phase: Math.random() * Math.PI * 2,
    spin: Math.random() * Math.PI * 2,
  }));

  // --- Butterflies (3, slow wandering) ---
  const butterflies: Array<{ g: THREE.Group; wL: THREE.Mesh; wR: THREE.Mesh; cx: number; cz: number; r: number; h: number; ph: number }> = [];
  for (let i = 0; i < 3; i++) {
    const g = new THREE.Group();
    const wingMat = new THREE.MeshBasicMaterial({ color: i === 1 ? 0xffd76a : 0xffffff, side: THREE.DoubleSide });
    const wL = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.36), wingMat);
    wL.position.x = -0.15;
    const wR = wL.clone();
    wR.position.x = 0.15;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 4), MAT.trunkBrown);
    body.rotation.x = Math.PI / 2;
    g.add(wL, wR, body);
    group.add(g);
    butterflies.push({ g, wL, wR, cx: (i - 1) * 6, cz: -30 - i * 40, r: 3 + i, h: 2 + i * 0.8, ph: i * 2.1 });
  }

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const v = new THREE.Vector3();
  const sv = new THREE.Vector3();

  return {
    update(dt: number, t: number, focusZ: number): void {
      // Sky dome + sun follow the camera (they are infinitely far).
      dome.position.set(0, 0, focusZ);
      sunDisc.position.set(90, 120, focusZ - 300);
      sunGlow.position.copy(sunDisc.position);

      // Clouds drift sideways and wrap; they sit at absolute z (the path
      // is only 250 m, so absolute placement is fine).
      for (let i = 0; i < CLOUDS; i++) {
        const c = cloudBase[i];
        let x = c.x + t * c.drift;
        x = ((x + 140) % 280 + 280) % 280 - 140;
        for (let j = 0; j < PUFFS; j++) {
          const o = puffOffsets[j];
          v.set(x + o.x * c.s * 0.5, c.y + o.y * c.s * 0.4, c.z + o.z * c.s * 0.5);
          sv.set(c.s * o.s, c.s * o.s * 0.55, c.s * o.s); // flattened puffs read as clouds, not rocks
          q.identity();
          m.compose(v, q, sv);
          clouds.setMatrixAt(i * PUFFS + j, m);
        }
      }
      clouds.instanceMatrix.needsUpdate = true;

      // Petals fall + sway around the focus, wrapping in z.
      for (let i = 0; i < PETALS; i++) {
        const p = petalState[i];
        p.y -= p.fall * dt;
        p.phase += dt * p.sway;
        if (p.y < 0.3) {
          p.y = 5 + Math.random() * 2;
          p.x = (Math.random() - 0.5) * 30;
        }
        let z = focusZ - 10 + ((p.z + t * 0.5) % 30);
        if (z > focusZ + 8) z -= 30;
        v.set(p.x + Math.sin(p.phase) * 1.2, p.y, z);
        e.set(p.spin + t * 0.8, p.phase, 0.4);
        q.setFromEuler(e);
        sv.setScalar(1);
        m.compose(v, q, sv);
        petals.setMatrixAt(i, m);
      }
      petals.instanceMatrix.needsUpdate = true;

      // Butterflies wander in slow circles.
      for (const b of butterflies) {
        const a = t * 0.25 + b.ph;
        b.g.position.set(b.cx + Math.cos(a) * b.r, b.h + Math.sin(t * 0.9 + b.ph) * 0.5, b.cz + Math.sin(a) * b.r);
        b.g.rotation.y = -a;
        const flap = Math.sin(t * 12 + b.ph) * 0.7;
        b.wL.rotation.y = flap;
        b.wR.rotation.y = -flap;
      }
    },
    dispose() {
      for (const d of disposables) d.dispose();
      scene.remove(group);
    },
  };
}

// Shared radial-glow sprite texture (one canvas, reused everywhere).
let _glowTex: THREE.CanvasTexture | null = null;
export function glowTexture(): THREE.CanvasTexture {
  if (_glowTex) return _glowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.55)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  _glowTex = new THREE.CanvasTexture(c);
  return _glowTex;
}
