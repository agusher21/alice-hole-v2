// garden.ts — the Queen's Garden world (ALICE HOLE v2)
//
// The path runs 230 m along -Z (start z=+8, gate z=-222), ~26 m wide.
// Repeats are InstancedMesh (scorecard: v3 had 978 draw calls; budget 300).
// Collectibles are instanced too — the game owns their positions, the
// InstancedMesh is just a view (bob/spin via matrix updates, taken = scale 0).

import * as THREE from 'three';
import { MAT, grassTexture, hedgeTexture, labelTexture } from './materials';
import { glowTexture } from './background';

export type ItemKind = 'teacup' | 'watch' | 'key' | 'cake' | 'bottle';
export interface GardenItem { kind: ItemKind; x: number; y: number; z: number; taken: boolean; }
export interface Hazard { kind: 'rosebush' | 'ball' | 'arch'; x: number; z: number; r: number; }
/** A low hedge wall across the path: solid x-ranges (a gap is left open).
 *  Grown Alice steps over it; normal/shrunk Alice must use the gap. */
export interface Wall { z: number; segments: Array<[number, number]>; }

export interface GardenHandle {
  items: GardenItem[];
  hazards: Hazard[];
  walls: Wall[];
  ground: THREE.Mesh;
  gate: THREE.Group;
  gateGlow: THREE.Sprite;
  update(dt: number, t: number): void;
  hideItem(i: number): void;
  resetItems(): void;
}

interface Part { geo: THREE.BufferGeometry; mat: THREE.Material; off: [number, number, number]; rot?: [number, number, number] }

const ITEM_PARTS: Record<ItemKind, Part[]> = {
  teacup: [
    { geo: new THREE.CylinderGeometry(0.34, 0.26, 0.4, 6), mat: new THREE.MeshStandardMaterial({ flatShading: true, color: 0xf2e8d8, emissive: 0xffb3d9, emissiveIntensity: 0.7, roughness: 0.3 }), off: [0, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.3, 0.3, 0.05, 6), mat: new THREE.MeshStandardMaterial({ flatShading: true, color: 0x3a1c08, emissive: 0x8a5a20, emissiveIntensity: 0.9, roughness: 0.2 }), off: [0, 0.17, 0] },
    { geo: new THREE.TorusGeometry(0.2, 0.045, 5, 8, Math.PI), mat: new THREE.MeshStandardMaterial({ flatShading: true, color: 0xf2e8d8, emissive: 0xffb3d9, emissiveIntensity: 0.7, roughness: 0.3 }), off: [0.36, 0, 0], rot: [0, 0, -Math.PI / 2] },
    { geo: new THREE.CylinderGeometry(0.44, 0.44, 0.05, 6), mat: new THREE.MeshStandardMaterial({ flatShading: true, color: 0xf2e8d8, emissive: 0xffb3d9, emissiveIntensity: 0.7, roughness: 0.3 }), off: [0, -0.23, 0] },
  ],
  watch: [
    { geo: new THREE.CylinderGeometry(0.42, 0.42, 0.12, 6), mat: new THREE.MeshStandardMaterial({ flatShading: true, color: 0xc9a227, metalness: 0.85, roughness: 0.25, emissive: 0xffc46a, emissiveIntensity: 0.5 }), off: [0, 0, 0], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.CircleGeometry(0.36, 8), mat: new THREE.MeshStandardMaterial({ flatShading: true, color: 0xf8f4e8, emissive: 0xfff2c0, emissiveIntensity: 0.7, roughness: 0.3 }), off: [0, 0, 0.07] },
  ],
  key: [
    { geo: new THREE.TorusGeometry(0.26, 0.08, 5, 8), mat: new THREE.MeshStandardMaterial({ flatShading: true, color: 0xd8b23a, metalness: 0.85, roughness: 0.25, emissive: 0xffd76a, emissiveIntensity: 0.8 }), off: [0, 0.55, 0] },
    { geo: new THREE.CylinderGeometry(0.07, 0.07, 0.9, 6), mat: new THREE.MeshStandardMaterial({ flatShading: true, color: 0xd8b23a, metalness: 0.85, roughness: 0.25, emissive: 0xffd76a, emissiveIntensity: 0.8 }), off: [0, -0.05, 0] },
    { geo: new THREE.BoxGeometry(0.22, 0.09, 0.08), mat: new THREE.MeshStandardMaterial({ flatShading: true, color: 0xd8b23a, metalness: 0.85, roughness: 0.25, emissive: 0xffd76a, emissiveIntensity: 0.8 }), off: [0.12, -0.35, 0] },
  ],
  cake: [
    { geo: new THREE.CylinderGeometry(0.42, 0.46, 0.4, 6), mat: new THREE.MeshStandardMaterial({ flatShading: true, color: 0xd86a92, emissive: 0xa03a62, emissiveIntensity: 0.5, roughness: 0.6 }), off: [0, 0, 0] },
    { geo: new THREE.TorusGeometry(0.42, 0.09, 5, 8), mat: new THREE.MeshStandardMaterial({ flatShading: true, color: 0xfff2f6, emissive: 0xffb3d9, emissiveIntensity: 0.5, roughness: 0.5 }), off: [0, 0.2, 0], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.SphereGeometry(0.12, 7, 5), mat: new THREE.MeshStandardMaterial({ flatShading: true, color: 0xc02030, emissive: 0xff3040, emissiveIntensity: 1.2 }), off: [0, 0.32, 0] },
  ],
  bottle: [
    { geo: new THREE.CylinderGeometry(0.26, 0.3, 0.7, 6), mat: new THREE.MeshStandardMaterial({ flatShading: true, color: 0x2a7fd8, emissive: 0x2a7fd8, emissiveIntensity: 0.7, transparent: true, opacity: 0.75, roughness: 0.15 }), off: [0, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.12, 0.2, 0.35, 6), mat: new THREE.MeshStandardMaterial({ flatShading: true, color: 0x2a7fd8, emissive: 0x2a7fd8, emissiveIntensity: 0.7, transparent: true, opacity: 0.75, roughness: 0.15 }), off: [0, 0.5, 0] },
    { geo: new THREE.BoxGeometry(0.34, 0.28, 0.02), mat: new THREE.MeshStandardMaterial({ flatShading: true, color: 0xf8f4e8, emissive: 0xfff2c0, emissiveIntensity: 0.5 }), off: [0, -0.05, 0.28] },
  ],
};

const ITEM_COUNTS: Record<ItemKind, number> = { teacup: 26, watch: 10, key: 8, cake: 6, bottle: 6 };

function placeItems(): GardenItem[] {
  const items: GardenItem[] = [];
  for (let i = 0; i < 26; i++) {
    const z = -10 - i * 8.2;
    items.push({ kind: 'teacup', x: 5.5 * Math.sin(z * 0.045), y: 1.0, z, taken: false });
  }
  for (let i = 0; i < 10; i++) {
    const z = -20 - i * 20;
    items.push({ kind: 'watch', x: 7 * Math.sin(z * 0.03 + 1), y: 1.2, z, taken: false });
  }
  for (let i = 0; i < 8; i++) {
    const z = -30 - i * 24;
    items.push({ kind: 'key', x: -6 * Math.sin(z * 0.04 + 2), y: 1.2, z, taken: false });
  }
  for (let i = 0; i < 6; i++) {
    items.push({ kind: 'cake', x: i % 2 === 0 ? 4 : -4, y: 1.0, z: -25 - i * 35, taken: false });
    items.push({ kind: 'bottle', x: i % 2 === 0 ? -4 : 4, y: 1.0, z: -40 - i * 35, taken: false });
  }
  return items;
}

function placeHazards(): Hazard[] {
  const hazards: Hazard[] = [];
  for (let i = 0; i < 16; i++) {
    hazards.push({ kind: 'rosebush', x: (i % 2 === 0 ? 1 : -1) * (3 + (i % 4)), z: -35 - i * 12, r: 1.6 });
  }
  for (let i = 0; i < 6; i++) {
    hazards.push({ kind: 'ball', x: -6 + (i % 3) * 6, z: -85 - i * 10, r: 1.2 });
  }
  for (const z of [-50, -120, -190]) {
    hazards.push({ kind: 'arch', x: 0, z, r: 2.5 });
  }
  return hazards;
}

export function buildGarden(scene: THREE.Scene): GardenHandle {
  const group = new THREE.Group();
  scene.add(group);
  const dummy = new THREE.Object3D();
  const mItem = new THREE.Matrix4();
  const mPart = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const one = new THREE.Vector3(1, 1, 1);
  const zero = new THREE.Vector3(0, 0, 0);

  // --- Ground: lawn + mown centre path ---
  const grassTex = grassTexture();
  grassTex.repeat.set(10, 40);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(70, 290),
    new THREE.MeshStandardMaterial({ flatShading: true, map: grassTex, roughness: 0.95 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, 0, -130);
  ground.receiveShadow = true;
  group.add(ground);
  const path = new THREE.Mesh(
    new THREE.PlaneGeometry(9, 250),
    new THREE.MeshStandardMaterial({ flatShading: true, color: 0x6ab86a, roughness: 0.95 }),
  );
  path.rotation.x = -Math.PI / 2;
  path.position.set(0, 0.02, -115);
  path.receiveShadow = true;
  group.add(path);

  // --- Hedge walls (instanced, with gaps for views out) ---
  const hedgeTex = hedgeTexture();
  const hedgeMat = new THREE.MeshStandardMaterial({ flatShading: true, map: hedgeTex, roughness: 0.9 });
  const hedgeSegs: Array<{ x: number; z: number }> = [];
  for (let z = 8; z > -236; z -= 2.2) {
    const gap = ((Math.abs(z) / 30) | 0) % 2 === 1 && Math.abs(z % 30) < 6;
    for (const s of [-1, 1]) {
      if (!gap) hedgeSegs.push({ x: s * 12, z });
    }
  }
  const hedges = new THREE.InstancedMesh(new THREE.BoxGeometry(1.1, 1.5, 2.2), hedgeMat, hedgeSegs.length);
  hedgeSegs.forEach((h, i) => {
    dummy.position.set(h.x, 0.75, h.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    hedges.setMatrixAt(i, dummy.matrix);
  });
  hedges.castShadow = true;
  hedges.receiveShadow = true;
  group.add(hedges);

  // --- Hedge cross-walls (low, with a gap; grown Alice steps over) ---
  const walls: Wall[] = [
    { z: -70, segments: [[-12, -2], [2, 12]] },
    { z: -110, segments: [[-12, -8], [-4, 12]] },
    { z: -160, segments: [[-12, 4], [8, 12]] },
    { z: -200, segments: [[-12, -2], [2, 12]] },
  ];
  const wallBoxes: Array<{ x: number; w: number; z: number }> = [];
  for (const wall of walls) {
    for (const [x0, x1] of wall.segments) {
      wallBoxes.push({ x: (x0 + x1) / 2, w: x1 - x0, z: wall.z });
    }
  }
  const crossWalls = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.9, 1), hedgeMat, wallBoxes.length);
  wallBoxes.forEach((b, i) => {
    dummy.position.set(b.x, 0.45, b.z);
    dummy.scale.set(b.w, 1, 1);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    crossWalls.setMatrixAt(i, dummy.matrix);
  });
  crossWalls.castShadow = true;
  group.add(crossWalls);

  // --- Rose arches (3) + roses (instanced, shared with bushes) ---
  const archZ = [-50, -120, -190];
  const roseRedPos: Array<[number, number, number]> = [];
  const roseWhitePos: Array<[number, number, number]> = [];
  for (const z of archZ) {
    const arch = new THREE.Mesh(new THREE.TorusGeometry(3, 0.35, 5, 10, Math.PI), MAT.hedgeDark);
    arch.position.set(0, 0, z);
    arch.castShadow = true;
    group.add(arch);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI;
      const x = Math.cos(a) * 3;
      const y = Math.sin(a) * 3;
      (i % 3 === 0 ? roseWhitePos : roseRedPos).push([x, y, z]);
    }
    // Arch posts.
    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.35, 3.2, 5), MAT.trunkBrown);
      post.position.set(s * 3, 1.6, z);
      group.add(post);
    }
  }

  // --- Rose bushes (hazards): foliage spheres + roses ---
  const hazards = placeHazards();
  const bushes = hazards.filter((h) => h.kind === 'rosebush');
  const foliage = new THREE.InstancedMesh(new THREE.SphereGeometry(1.1, 7, 5), MAT.hedgeLight, bushes.length);
  bushes.forEach((b, i) => {
    dummy.position.set(b.x, 0.7, b.z);
    dummy.scale.setScalar(1);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    foliage.setMatrixAt(i, dummy.matrix);
    roseRedPos.push([b.x + 0.5, 1.5, b.z], [b.x - 0.4, 1.3, b.z + 0.4]);
    roseWhitePos.push([b.x, 1.7, b.z]);
  });
  foliage.castShadow = true;
  group.add(foliage);
  const roseGeo = new THREE.SphereGeometry(0.28, 6, 4);
  const redRoses = new THREE.InstancedMesh(roseGeo, MAT.roseRed, roseRedPos.length);
  roseRedPos.forEach((p, i) => {
    dummy.position.set(p[0], p[1], p[2]);
    dummy.scale.setScalar(1);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    redRoses.setMatrixAt(i, dummy.matrix);
  });
  group.add(redRoses);
  const whiteRoses = new THREE.InstancedMesh(roseGeo, MAT.roseWhite, roseWhitePos.length);
  roseWhitePos.forEach((p, i) => {
    dummy.position.set(p[0], p[1], p[2]);
    dummy.scale.setScalar(1);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    whiteRoses.setMatrixAt(i, dummy.matrix);
  });
  group.add(whiteRoses);

  // --- Croquet lawn (80–140 m): hoops, mallets, balls ---
  for (let i = 0; i < 6; i++) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.07, 5, 8, Math.PI), MAT.hoopWhite);
    hoop.position.set(-5 + (i % 3) * 5, 0, -88 - i * 9);
    hoop.rotation.y = (i % 2) * 0.6;
    group.add(hoop);
  }
  for (let i = 0; i < 4; i++) {
    const mallet = new THREE.Group();
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.4, 5), MAT.malletWood);
    handle.position.y = 0.7;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.25, 0.25), MAT.malletWood);
    head.position.y = 0.12;
    mallet.add(handle, head);
    mallet.position.set(-7 + i * 4.5, 0, -95 - i * 12);
    mallet.rotation.z = 0.5;
    group.add(mallet);
  }
  const balls = hazards.filter((h) => h.kind === 'ball');
  const ballMeshes = balls.map((b, i) => {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), i % 2 === 0 ? MAT.ballRed : MAT.ballBlack);
    ball.position.set(b.x, 0.55, b.z);
    ball.castShadow = true;
    group.add(ball);
    return ball;
  });

  // --- Topiary (150–190 m) + mid-ground trees (instanced) ---
  const topiaryPos: Array<[number, number]> = [];
  for (let i = 0; i < 8; i++) topiaryPos.push([(i % 2 === 0 ? 1 : -1) * 9, -150 - i * 5]);
  const topiaryCones = new THREE.InstancedMesh(new THREE.ConeGeometry(1.2, 2.6, 6), MAT.leafGreen, topiaryPos.length);
  const topiaryBalls = new THREE.InstancedMesh(new THREE.SphereGeometry(0.8, 7, 5), MAT.leafLight, topiaryPos.length);
  topiaryPos.forEach(([x, z], i) => {
    dummy.position.set(x, 1.3, z);
    dummy.scale.setScalar(1);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    topiaryCones.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x, 3.2, z);
    dummy.updateMatrix();
    topiaryBalls.setMatrixAt(i, dummy.matrix);
  });
  topiaryCones.castShadow = true;
  group.add(topiaryCones, topiaryBalls);

  const TREES = 20;
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.35, 0.5, 3, 5), MAT.trunkBrown, TREES);
  const canopies = new THREE.InstancedMesh(new THREE.SphereGeometry(2.2, 7, 5), MAT.leafGreen, TREES);
  for (let i = 0; i < TREES; i++) {
    const x = (i % 2 === 0 ? -1 : 1) * (18 + (i % 5) * 1.5);
    const z = -15 - i * 11;
    const s = 0.6 + (i % 3) * 0.2;
    dummy.position.set(x, 1.5 * s, z);
    dummy.scale.setScalar(s);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x, (3 + 2.2) * s, z);
    dummy.updateMatrix();
    canopies.setMatrixAt(i, dummy.matrix);
  }
  trunks.castShadow = true;
  canopies.castShadow = true;
  group.add(trunks, canopies);

  // --- Scattered lawn flowers (instanced) ---
  const FLOWERS = 80;
  const flowers = new THREE.InstancedMesh(new THREE.SphereGeometry(0.14, 6, 4), MAT.roseRed, FLOWERS);
  const flowerWhite = new THREE.InstancedMesh(new THREE.SphereGeometry(0.14, 6, 4), MAT.roseWhite, FLOWERS);
  for (let i = 0; i < FLOWERS; i++) {
    const x = (Math.random() - 0.5) * 22;
    const z = 5 - Math.random() * 230;
    dummy.position.set(x, 0.25, z);
    dummy.scale.setScalar(1);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    (i % 2 === 0 ? flowers : flowerWhite).setMatrixAt(i % 2 === 0 ? i / 2 : (i - 1) / 2, dummy.matrix);
  }
  // NOTE: the two flower meshes each hold FLOWERS/2 real instances; the
  // rest stay at the identity matrix (invisible at the origin, scale 1 —
  // set them to scale 0 below).
  for (let i = FLOWERS / 2; i < FLOWERS; i++) {
    dummy.position.set(0, -10, 0);
    dummy.scale.setScalar(0);
    dummy.updateMatrix();
    flowers.setMatrixAt(i, dummy.matrix);
    flowerWhite.setMatrixAt(i, dummy.matrix);
  }
  group.add(flowers, flowerWhite);

  // --- The garden gate (230 m, ported from v3's gate door) ---
  const gate = new THREE.Group();
  gate.position.set(0, 0, -222);
  const panelMat = new THREE.MeshStandardMaterial({ flatShading: true, color: 0x0f4a44, emissive: 0x0e3a34, emissiveIntensity: 0.7, roughness: 0.55 });
  const trimMat = MAT.goldTrim;
  for (const s of [-1, 1]) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(3.4, 9.5, 0.5), panelMat);
    panel.position.set(s * 1.75, 4.75, 0);
    gate.add(panel);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.6, 10.4, 0.8), trimMat);
    post.position.set(s * 3.8, 5.2, 0);
    gate.add(post);
  }
  const arch = new THREE.Mesh(new THREE.TorusGeometry(3.8, 0.35, 5, 8, Math.PI), trimMat);
  arch.position.y = 10.2;
  gate.add(arch);
  const holeMat = new THREE.MeshStandardMaterial({ flatShading: true, color: 0x000000, emissive: 0xffd76a, emissiveIntensity: 2.5 });
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.5, 8), holeMat);
  hole.position.set(0, 5.0, 0.32);
  gate.add(hole);
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.6, 12),
    new THREE.MeshBasicMaterial({ color: 0xff5fa8, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(0, 0.15, 2.5);
  gate.add(ring);
  const gateGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(), color: 0xffd76a, transparent: true, opacity: 0.6,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  gateGlow.scale.setScalar(10);
  gateGlow.position.set(0, 6, 1);
  gate.add(gateGlow);
  const gateLight = new THREE.PointLight(0xffd76a, 90, 45, 1.6);
  gateLight.position.set(0, 6, 4);
  gate.add(gateLight);
  gate.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = true; });
  group.add(gate);

  // --- Collectibles (instanced per kind per part) ---
  const items = placeItems();
  const itemMeshes: Array<{ mesh: THREE.InstancedMesh; kind: ItemKind; part: Part }> = [];
  for (const kind of Object.keys(ITEM_PARTS) as ItemKind[]) {
    for (const part of ITEM_PARTS[kind]) {
      const im = new THREE.InstancedMesh(part.geo, part.mat, ITEM_COUNTS[kind]);
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.frustumCulled = false;
      group.add(im);
      itemMeshes.push({ mesh: im, kind, part });
    }
  }
  const itemsByKind = new Map<ItemKind, GardenItem[]>();
  for (const it of items) {
    if (!itemsByKind.has(it.kind)) itemsByKind.set(it.kind, []);
    itemsByKind.get(it.kind)!.push(it);
  }

  function writeItemMatrices(t: number): void {
    for (const { mesh, kind, part } of itemMeshes) {
      const list = itemsByKind.get(kind)!;
      for (let i = 0; i < list.length; i++) {
        const it = list[i];
        if (it.taken) {
          mItem.compose(new THREE.Vector3(0, -10, 0), q.identity(), zero);
        } else {
          e.set(0, t * 1.2 + i, 0);
          q.setFromEuler(e);
          mItem.compose(new THREE.Vector3(it.x, it.y + Math.sin(t * 2 + i * 1.7) * 0.15, it.z), q, one);
        }
        e.set(part.rot?.[0] ?? 0, part.rot?.[1] ?? 0, part.rot?.[2] ?? 0);
        q.setFromEuler(e);
        mPart.compose(new THREE.Vector3(part.off[0], part.off[1], part.off[2]), q, one);
        mItem.multiply(mPart);
        mesh.setMatrixAt(i, mItem);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  // "EAT ME" / "DRINK ME" tags on cakes/bottles — one shared label mesh
  // each is enough (the tag reads at distance; the item itself spins).
  const eatTag = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.35),
    new THREE.MeshStandardMaterial({ flatShading: true, map: labelTexture('EAT ME', '#f8f4e8', '#a03a5a'), roughness: 0.8, side: THREE.DoubleSide }));
  eatTag.position.set(4, 1.4, -25);
  group.add(eatTag);
  const drinkTag = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.31),
    new THREE.MeshStandardMaterial({ flatShading: true, map: labelTexture('DRINK ME', '#e8f2f8', '#2a5a8a'), roughness: 0.8, side: THREE.DoubleSide }));
  drinkTag.position.set(-4, 1.4, -40);
  group.add(drinkTag);

  return {
    items,
    hazards,
    walls,
    ground,
    gate,
    gateGlow,
    update(_dt: number, t: number): void {
      writeItemMatrices(t);
      // Gate breathes: glow + ring pulse so it reads from 50 m out.
      gateGlow.material.opacity = 0.45 + Math.sin(t * 2.0) * 0.2;
      (ring.material as THREE.MeshBasicMaterial).opacity = 0.4 + Math.sin(t * 2.0) * 0.15;
      gateLight.intensity = 90 + Math.sin(t * 1.4) * 18;
      // Croquet balls wobble gently (they are alive, not static).
      ballMeshes.forEach((b, i) => {
        b.rotation.z = Math.sin(t * 0.8 + i) * 0.08;
      });
    },
    hideItem(i: number): void {
      items[i].taken = true;
    },
    resetItems(): void {
      for (const it of items) it.taken = false;
    },
  };
}
