// Alice.ts — Alice's skeleton + procedural locomotion (ALICE HOLE v2)
//
// Alice is a real skeleton (THREE.Bone) with plain meshes parented to the
// bones (rigid attachment — the same behaviour as v3's pivots, no skinning
// needed because every part is rigid to exactly one bone). The
// three-procedural-locomotion library owns her motion: it moves and orients
// the model group and drives the bones (run cycle, foot placement, IK).
// The game only sets targetSpeed / targetHeading — never moves her itself.
//
// Skeleton facts (meters, T-pose with a slight A-pose on the arms, origin
// at the soles, facing -Z, toes pointing forward):
//   total height ~1.52 m, leg length 0.70 m (hips 0.78 -> ankle 0.08)
//   thigh 0.34 / shin 0.34 (ratio 1.0), foot 0.12 (0.17 x leg length)
//   hips width 0.18 (0.26 x leg length) — all inside the library's checks.

import * as THREE from 'three';
import {
  createProceduralHuman,
  type HumanRigMapping,
} from '../../vendor/three-procedural-locomotion/index';
import { MAT } from '../world/materials';

export type AliceHuman = ReturnType<typeof createProceduralHuman>;

export const ALICE_MAPPING: HumanRigMapping = {
  hips: 'hips',
  left: { thigh: 'thigh_l', shin: 'shin_l', foot: 'foot_l', toe: 'toe_l' },
  right: { thigh: 'thigh_r', shin: 'shin_r', foot: 'foot_r', toe: 'toe_r' },
  spine: 'spine',
  chest: 'chest',
  neck: 'neck',
  head: 'head',
  leftArm: { shoulder: 'clavicle_l', upperArm: 'upperarm_l', forearm: 'forearm_l', hand: 'hand_l' },
  rightArm: { shoulder: 'clavicle_r', upperArm: 'upperarm_r', forearm: 'forearm_r', hand: 'hand_r' },
};

export interface AlicePose {
  thighL: number;
  thighR: number;
  shinL: number;
  shinR: number;
  armL: number;
  armR: number;
  bobY: number;
  gaitMode: string;
  runBlend: number;
  speed: number;
  heading: number;
  footL: string;
  footR: string;
  footsteps: number;
}

export interface AliceHandle {
  group: THREE.Group;
  human: AliceHuman;
  bones: Record<string, THREE.Bone>;
  footsteps: number;
  update(dt: number): void;
  setTargetSpeed(v: number): void;
  setTargetHeading(rad: number): void;
  setSize(scale: number): void;
  pose(): AlicePose;
  dispose(): void;
}

function bone(name: string, x: number, y: number, z: number): THREE.Bone {
  const b = new THREE.Bone();
  b.name = name;
  b.position.set(x, y, z);
  return b;
}

function mesh(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x: number, y: number, z: number,
  parent: THREE.Object3D,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  parent.add(m);
  return m;
}

/** Build Alice's skeleton + costume. Returns the model group and bones. */
function buildAliceModel(): { group: THREE.Group; bones: Record<string, THREE.Bone> } {
  const bones: Record<string, THREE.Bone> = {};
  const mk = (name: string, x: number, y: number, z: number, parent?: THREE.Bone): THREE.Bone => {
    const b = bone(name, x, y, z);
    bones[name] = b;
    if (parent) parent.add(b);
    return b;
  };

  // Spine chain (heights in model space).
  const hips = mk('hips', 0, 0.78, 0);
  const spine = mk('spine', 0, 0.1, 0, hips);
  const chest = mk('chest', 0, 0.14, 0, spine);
  const neck = mk('neck', 0, 0.12, 0, chest);
  const head = mk('head', 0, 0.08, 0, neck);

  // Legs (both sides).
  for (const s of [-1, 1] as const) {
    const L = s < 0 ? 'l' : 'r';
    const thigh = mk(`thigh_${L}`, s * 0.09, -0.02, 0, hips);
    const shin = mk(`shin_${L}`, 0, -0.34, 0, thigh);
    const foot = mk(`foot_${L}`, 0, -0.34, 0, shin);
    mk(`toe_${L}`, 0, -0.03, -0.12, foot);
  }

  // Arms — slight A-pose (12 deg out) so the rest pose reads naturally.
  for (const s of [-1, 1] as const) {
    const L = s < 0 ? 'l' : 'r';
    const clav = mk(`clavicle_${L}`, s * 0.16, 0.06, 0, chest);
    const upper = mk(`upperarm_${L}`, s * 0.06, -0.02, 0, clav);
    upper.rotation.z = s < 0 ? -0.22 : 0.22;
    const fore = mk(`forearm_${L}`, 0, -0.26, 0, upper);
    mk(`hand_${L}`, 0, -0.24, 0, fore);
  }

  // --- Costume: plain meshes parented to bones (rigid, v3-pivot style) ---
  // Hips: dress (two-tier cone) + hem trim + apron + back bow.
  mesh(new THREE.ConeGeometry(0.42, 0.55, 8), MAT.dressBlue, 0, -0.06, 0, hips);
  mesh(new THREE.ConeGeometry(0.5, 0.3, 8), MAT.dressBlueDark, 0, -0.22, 0, hips);
  const hem = mesh(new THREE.TorusGeometry(0.42, 0.03, 5, 8), MAT.apronWhite, 0, -0.33, 0, hips);
  hem.rotation.x = Math.PI / 2;
  mesh(new THREE.BoxGeometry(0.34, 0.5, 0.04), MAT.apronWhite, 0, -0.06, 0.26, hips);
  const bowL = mesh(new THREE.ConeGeometry(0.09, 0.2, 4), MAT.bowRed, -0.1, 0.02, -0.3, hips);
  bowL.rotation.z = 0.7;
  const bowR = mesh(new THREE.ConeGeometry(0.09, 0.2, 4), MAT.bowRed, 0.1, 0.02, -0.3, hips);
  bowR.rotation.z = -0.7;

  // Chest: bodice + apron top + collar.
  mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.24, 8), MAT.dressBlue, 0, -0.02, 0, chest);
  mesh(new THREE.BoxGeometry(0.3, 0.22, 0.03), MAT.apronWhite, 0, 0, 0.24, chest);
  const collar = mesh(new THREE.TorusGeometry(0.16, 0.04, 5, 8), MAT.collarWhite, 0, 0.1, 0, chest);
  collar.rotation.x = Math.PI / 2;
  // Pocket watch on a chain — the pickup, worn by Alice herself.
  const watch = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.03, 8), MAT.brass, 0, -0.08, 0.22, chest);
  watch.rotation.x = Math.PI / 2;

  // Head: face, hair bob, bow.
  mesh(new THREE.SphereGeometry(0.16, 8, 6), MAT.skin, 0, 0.08, 0, head);
  const hair = mesh(new THREE.SphereGeometry(0.17, 8, 6), MAT.hairGold, 0, 0.12, -0.02, head);
  hair.scale.set(1, 0.9, 0.95);
  mesh(new THREE.SphereGeometry(0.09, 7, 5), MAT.hairGold, -0.15, 0, 0.02, head);
  mesh(new THREE.SphereGeometry(0.09, 7, 5), MAT.hairGold, 0.15, 0, 0.02, head);
  mesh(new THREE.SphereGeometry(0.02, 6, 4), MAT.eyeDark, -0.06, 0.1, 0.14, head);
  mesh(new THREE.SphereGeometry(0.02, 6, 4), MAT.eyeDark, 0.06, 0.1, 0.14, head);
  mesh(new THREE.SphereGeometry(0.028, 6, 4), MAT.cheekPink, -0.11, 0.04, 0.12, head);
  mesh(new THREE.SphereGeometry(0.028, 6, 4), MAT.cheekPink, 0.11, 0.04, 0.12, head);
  const hBowL = mesh(new THREE.ConeGeometry(0.05, 0.12, 4), MAT.bowRed, -0.07, 0.26, 0, head);
  hBowL.rotation.z = 0.6;
  const hBowR = mesh(new THREE.ConeGeometry(0.05, 0.12, 4), MAT.bowRed, 0.07, 0.26, 0, head);
  hBowR.rotation.z = -0.6;
  mesh(new THREE.SphereGeometry(0.035, 6, 4), MAT.bowRed, 0, 0.26, 0, head);

  // Legs + arms (both sides): thigh skin, stocking shin, shoe; sleeve + arm + hand.
  for (const s of [-1, 1] as const) {
    const L = s < 0 ? 'l' : 'r';
    mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.34, 6), MAT.skin, 0, -0.17, 0, bones[`thigh_${L}`]);
    mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.34, 6), MAT.collarWhite, 0, -0.17, 0, bones[`shin_${L}`]);
    mesh(new THREE.BoxGeometry(0.12, 0.08, 0.24), MAT.shoeBlack, 0, -0.04, -0.04, bones[`foot_${L}`]);
    mesh(new THREE.CylinderGeometry(0.06, 0.055, 0.26, 6), MAT.dressBlue, 0, -0.13, 0, bones[`upperarm_${L}`]);
    mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.24, 6), MAT.skin, 0, -0.12, 0, bones[`forearm_${L}`]);
    mesh(new THREE.SphereGeometry(0.055, 6, 4), MAT.skin, 0, -0.03, 0, bones[`hand_${L}`]);
  }

  const group = new THREE.Group();
  group.add(hips);
  return { group, bones };
}

/**
 * Create Alice: skeleton + costume + procedural locomotion.
 * `ground` = meshes the library raycasts for foot placement (the lawn).
 * `start` = where she begins (z = +8, facing -Z down the garden path).
 */
export function createAlice(ground: THREE.Object3D[], start = new THREE.Vector3(0, 0, 8)): AliceHandle {
  const { group, bones } = buildAliceModel();
  group.position.copy(start);
  group.updateMatrixWorld(true);

  const human = createProceduralHuman({
    model: group,
    mapping: ALICE_MAPPING,
    ground,
    forward: new THREE.Vector3(0, 0, -1),
    preset: 'athletic',
    speedScale: 'off', // targetSpeed is real m/s (4.6 = 4.6), never rescaled
    config: {
      walkSpeed: 1.4,
      runStartSpeed: 1.7,
      jogSpeed: 3,
      runSpeed: 5.6, // headroom above grow speed 4.6 x 1.12 = 5.15
    },
  });

  let footsteps = 0;
  const unsub = human.on('footstep', () => {
    footsteps++;
  });

  return {
    group,
    human,
    bones,
    get footsteps() {
      return footsteps;
    },
    update(dt: number) {
      human.update(dt);
    },
    setTargetSpeed(v: number) {
      human.targetSpeed = v;
    },
    setTargetHeading(rad: number) {
      human.targetHeading = rad;
    },
    setSize(scale: number) {
      // Uniform group scale (v3 pattern). The library drives bones in the
      // model's local space, so the gait rides the scale. Verified visually
      // at grow/shrink in the ?show=char eval.
      group.scale.setScalar(scale);
    },
    pose(): AlicePose {
      return {
        thighL: bones.thigh_l.rotation.x,
        thighR: bones.thigh_r.rotation.x,
        shinL: bones.shin_l.rotation.x,
        shinR: bones.shin_r.rotation.x,
        armL: bones.upperarm_l.rotation.x,
        armR: bones.upperarm_r.rotation.x,
        bobY: bones.hips.position.y,
        gaitMode: human.gaitMode,
        runBlend: human.runBlend,
        speed: human.speed,
        heading: human.heading,
        footL: human.footPhase('left'),
        footR: human.footPhase('right'),
        footsteps,
      };
    },
    dispose() {
      unsub();
      human.stop();
    },
  };
}
