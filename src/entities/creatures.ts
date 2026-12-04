// creatures.ts — Wonderland creatures (ALICE HOLE v2)
//
// Procedural low-poly heroes, flat-shaded, in the garden's visual language.
// Ported from v3's creatures.js (same userData contract: kind / radius /
// update(dt, t)), trimmed for draw calls (soldier: no buttons/gloves).
// No Meshy GLBs in v2 — procedural only (the campaign needs one Meshy
// asset only at submit time, which is a separate decision).

import * as THREE from 'three';
import { MAT } from '../world/materials';
import { glowTexture } from '../world/background';

export function makeGlowSprite(color: number, scale: number): THREE.Sprite {
  const m = new THREE.SpriteMaterial({
    map: glowTexture(), color, transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const s = new THREE.Sprite(m);
  s.scale.setScalar(scale);
  return s;
}

function tag(group: THREE.Group, kind: string, radius: number): THREE.Group {
  group.userData.kind = kind;
  group.userData.radius = radius;
  return group;
}

// --- Cheshire Cat ----------------------------------------------------------
export function makeCheshire(): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ flatShading: true, color: 0x7a3aaa, emissive: 0x6a3aaa, emissiveIntensity: 0.7, roughness: 0.8, transparent: true });
  const stripeMat = new THREE.MeshStandardMaterial({ flatShading: true, color: 0xd86ad8, emissive: 0xb44ac0, emissiveIntensity: 1.6, roughness: 0.7, transparent: true });
  const body = new THREE.Mesh(new THREE.SphereGeometry(1.05, 7, 5), bodyMat);
  body.scale.set(1.5, 0.9, 0.85);
  g.add(body);
  for (let i = 0; i < 3; i++) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(1.0 - i * 0.12, 0.09, 5, 8), stripeMat);
    band.position.x = -0.7 + i * 0.7;
    band.rotation.y = Math.PI / 2;
    band.scale.set(1, 1, 0.9);
    g.add(band);
  }
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.72, 7, 5), bodyMat);
  head.position.set(1.55, 0.35, 0);
  g.add(head);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.65, 6), bodyMat);
    ear.position.set(1.5, 1.05, s * 0.35);
    ear.rotation.z = -0.2;
    g.add(ear);
  }
  const eyeMat = new THREE.MeshStandardMaterial({ flatShading: true, color: 0x000000, emissive: 0xd8ff3a, emissiveIntensity: 3.5, transparent: true });
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.14, 7, 5), eyeMat);
    eye.position.set(2.05, 0.55, s * 0.28);
    g.add(eye);
  }
  const grinMat = new THREE.MeshStandardMaterial({ flatShading: true, color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1.6, transparent: true });
  const grin = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.06, 5, 8, Math.PI * 0.9), grinMat);
  grin.position.set(2.18, 0.18, 0);
  grin.rotation.set(0, Math.PI / 2, Math.PI + 0.35);
  g.add(grin);
  for (const dz of [-0.22, 0, 0.22]) {
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.16, 4), grinMat);
    tooth.position.set(2.24, 0.08, dz);
    tooth.rotation.x = Math.PI;
    g.add(tooth);
  }
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.7, 7, 5), stripeMat);
  belly.position.set(0.25, -0.55, 0);
  belly.scale.set(1.2, 0.55, 0.9);
  g.add(belly);
  const tail = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.16, 5, 8, Math.PI * 1.2), stripeMat);
  tail.position.set(-1.5, 0.35, 0);
  tail.rotation.z = 0.6;
  g.add(tail);
  const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.2, 7, 5), stripeMat);
  tailTip.position.set(-2.2, 1.05, 0);
  g.add(tailTip);
  const glow = makeGlowSprite(0xb44ac0, 4.6);
  g.add(glow);
  g.userData.glow = glow;
  g.userData.grin = grin;
  g.userData.setOpacity = (o: number) => {
    g.traverse((m) => {
      if ((m as THREE.Mesh).isMesh) {
        const mat = (m as THREE.Mesh).material as THREE.Material;
        if (mat.transparent) (mat as THREE.MeshStandardMaterial).opacity = o;
      }
    });
    (glow.material as THREE.SpriteMaterial).opacity = o * 0.7;
  };
  g.userData.update = (dt: number, t: number) => {
    void dt;
    tail.rotation.z = 0.6 + Math.sin(t * 1.8) * 0.25;
    (glow.material as THREE.SpriteMaterial).opacity = (g.userData._op ?? 1) * (0.55 + Math.sin(t * 2.6) * 0.15);
    const inner = g.userData.inner as THREE.Group | null;
    if (inner) {
      inner.position.y = Math.sin(t * 1.1) * 0.18;
      inner.rotation.z = Math.sin(t * 0.7) * 0.04;
    }
  };
  const inner = new THREE.Group();
  while (g.children.length) inner.add(g.children[0]);
  inner.rotation.y = -Math.PI / 2;
  g.add(inner);
  g.userData.inner = inner;
  return tag(g, 'cheshire', 2.4);
}

// --- Card soldier (marching) ------------------------------------------------
export function makeCardSoldier(): THREE.Group {
  const g = new THREE.Group();
  const cardMat = new THREE.MeshStandardMaterial({ flatShading: true, color: 0xf8f4e8, roughness: 0.55, side: THREE.DoubleSide });
  const redMat = new THREE.MeshStandardMaterial({ flatShading: true, color: 0xd02030, emissive: 0x801020, emissiveIntensity: 0.5, roughness: 0.5 });
  const blackMat = new THREE.MeshStandardMaterial({ flatShading: true, color: 0x1a1a22, roughness: 0.5 });
  const bodyG = new THREE.Group();
  g.add(bodyG);
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.0, 0.08), cardMat);
  body.position.y = 1.15;
  bodyG.add(body);
  const pipMat = new THREE.MeshBasicMaterial({ color: 0xd02030, side: THREE.DoubleSide });
  const pip = new THREE.Mesh(new THREE.CircleGeometry(0.3, 8), pipMat);
  pip.position.set(0, 1.35, 0.06);
  bodyG.add(pip);
  const pip2 = pip.clone();
  pip2.position.z = -0.06;
  pip2.rotation.y = Math.PI;
  bodyG.add(pip2);
  const helm = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.7, 4), blackMat);
  helm.position.y = 2.45;
  helm.rotation.y = Math.PI / 4;
  bodyG.add(helm);
  const plume = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.5, 6), redMat);
  plume.position.y = 2.95;
  plume.rotation.z = 0.25;
  bodyG.add(plume);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 7, 5), blackMat);
    eye.position.set(s * 0.2, 1.85, 0.06);
    bodyG.add(eye);
  }
  function makeArm(side: number): THREE.Group {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.62, 1.85, 0);
    bodyG.add(pivot);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.85, 6), blackMat);
    arm.position.y = -0.42;
    pivot.add(arm);
    return pivot;
  }
  const armL = makeArm(-1);
  const armR = makeArm(1);
  const spear = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 6), blackMat);
  spear.position.set(0.12, -0.5, 0);
  armR.add(spear);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.4, 6), redMat);
  tip.position.set(0.12, 0.95, 0);
  armR.add(tip);
  function makeLeg(side: number): THREE.Group {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.25, 0.5, 0);
    g.add(pivot);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.5, 0.16), blackMat);
    leg.position.y = -0.25;
    pivot.add(leg);
    return pivot;
  }
  const legL = makeLeg(-1);
  const legR = makeLeg(1);
  const glow = makeGlowSprite(0xd02030, 2.6);
  glow.position.y = 1.2;
  g.add(glow);
  g.userData.glow = glow;
  g.userData.legL = legL;
  g.userData.legR = legR;
  g.userData.armL = armL;
  g.userData.armR = armR;
  g.userData.update = (dt: number, t: number) => {
    void dt;
    const ph = t * 9;
    legL.rotation.x = 0.55 * Math.sin(ph);
    legR.rotation.x = 0.55 * Math.sin(ph + Math.PI);
    armL.rotation.x = 0.4 * Math.sin(ph + Math.PI);
    armR.rotation.x = 0.4 * Math.sin(ph);
    bodyG.position.y = 0.05 * Math.abs(Math.cos(ph));
    bodyG.rotation.z = 0.03 * Math.sin(ph);
  };
  return tag(g, 'cardSoldier', 1.6);
}

// --- Caterpillar (decorative, on a mushroom) --------------------------------
export function makeCaterpillar(): THREE.Group {
  const g = new THREE.Group();
  const segMats = [0x2a8a6a, 0x35a07a, 0x2a8a6a, 0x40b088, 0x2a8a6a].map((c) => new THREE.MeshStandardMaterial({ flatShading: true, color: c, emissive: c, emissiveIntensity: 0.35, roughness: 0.6 }));
  const segs: THREE.Mesh[] = [];
  for (let i = 0; i < 5; i++) {
    const seg = new THREE.Mesh(new THREE.SphereGeometry(0.55 - i * 0.04, 7, 5), segMats[i]);
    seg.position.set(-i * 0.85, 0.1 + Math.sin(i * 0.9) * 0.15, 0);
    seg.scale.y = 0.85;
    g.add(seg);
    segs.push(seg);
  }
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.5, 7, 5), segMats[1]);
  head.position.set(0.85, 0.35, 0);
  g.add(head);
  const eyeMat = new THREE.MeshStandardMaterial({ flatShading: true, color: 0x000000, emissive: 0xffe9a8, emissiveIntensity: 2.5 });
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.09, 7, 5), eyeMat);
    eye.position.set(1.2, 0.55, s * 0.2);
    g.add(eye);
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.6, 6), segMats[1]);
    ant.position.set(1.05, 0.9, s * 0.18);
    ant.rotation.z = -0.5;
    g.add(ant);
  }
  const rings: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.05, 5, 8),
      new THREE.MeshBasicMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0.4, side: THREE.DoubleSide }));
    ring.position.set(0.9, 1.3 + i * 0.5, 0.7);
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
    rings.push(ring);
  }
  g.userData.update = (dt: number, t: number) => {
    void dt;
    segs.forEach((s, i) => { s.position.y = 0.1 + Math.sin(i * 0.9) * 0.15 + Math.sin(t * 1.2 + i * 0.8) * 0.08; });
    rings.forEach((r, i) => {
      const ph = ((t * 0.35 + i / 3) % 1);
      r.scale.setScalar(0.6 + ph * 2.2);
      (r.material as THREE.MeshBasicMaterial).opacity = 0.45 * (1 - ph);
      r.position.y = 1.3 + ph * 1.6;
    });
  };
  return tag(g, 'caterpillar', 2.2);
}

// --- White Rabbit (the chase target) ----------------------------------------
export function makeRabbit(): THREE.Group {
  const g = new THREE.Group();
  const fur = new THREE.MeshStandardMaterial({ flatShading: true, color: 0xf2f0e8, roughness: 0.8 });
  const pink = new THREE.MeshStandardMaterial({ flatShading: true, color: 0xe87a92, roughness: 0.7 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.42, 7, 5), fur);
  body.scale.set(1, 1.25, 0.9);
  body.position.y = 0.55;
  g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 7, 5), fur);
  head.position.set(0, 1.15, -0.1);
  g.add(head);
  const earL = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.75, 5), fur);
  earL.position.set(-0.14, 1.7, -0.1);
  earL.rotation.z = 0.15;
  g.add(earL);
  const earR = earL.clone();
  earR.position.x = 0.14;
  earR.rotation.z = -0.15;
  g.add(earR);
  const earInL = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.5, 4), pink);
  earInL.position.set(-0.14, 1.68, -0.16);
  earInL.rotation.z = 0.15;
  g.add(earInL);
  const earInR = earInL.clone();
  earInR.position.x = 0.14;
  earInR.rotation.z = -0.15;
  g.add(earInR);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4),
      new THREE.MeshStandardMaterial({ flatShading: true, color: 0xc02030, emissive: 0xc02030, emissiveIntensity: 0.8 }));
    eye.position.set(s * 0.12, 1.2, -0.36);
    g.add(eye);
  }
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), pink);
  nose.position.set(0, 1.12, -0.4);
  g.add(nose);
  const tail = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 4), fur);
  tail.position.set(0, 0.55, 0.4);
  g.add(tail);
  // His pocket watch — the reason Alice chases him.
  const watch = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.05, 8), MAT.brass);
  watch.rotation.x = Math.PI / 2;
  watch.position.set(0, 0.85, -0.42);
  g.add(watch);
  const glow = makeGlowSprite(0xffd76a, 1.8);
  glow.position.set(0, 1, -0.4);
  g.add(glow);
  g.userData.earL = earL;
  g.userData.earR = earR;
  g.userData.update = (dt: number, t: number) => {
    void dt;
    // Bounding hop: body arcs, ears flop behind.
    const hop = Math.abs(Math.sin(t * 6));
    g.position.y = hop * 0.35;
    g.rotation.x = -0.08 + Math.sin(t * 6) * 0.06;
    earL.rotation.x = -0.3 - hop * 0.4;
    earR.rotation.x = -0.3 - hop * 0.4;
  };
  return tag(g, 'rabbit', 0.9);
}
