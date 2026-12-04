// main.ts — ALICE HOLE v2 boot (Queen's Garden)
//
// URL params:
//   ?show=char   — character showcase mode (locomotion eval): Alice runs on
//                  a flat lawn, side camera, pose readout. ?cam=side|chase,
//                  ?size=normal|grow|shrink, ?speed=N (time multiplier).
//   ?auto=1      — skip the title screen, start running immediately.
//   ?fx=0        — disable bloom/post (software rendering).
//   ?speed=N     — game time multiplier (headless playtests).
//   ?god=1       — curiosity never drains (debug).

import './styles.css';
import * as THREE from 'three';
import { createRenderer, resizeRenderer } from './core/Renderer';
import { Loop } from './core/Loop';
import { createAlice, type AliceHandle } from './entities/Alice';
import { grassTexture } from './world/materials';
import { Game } from './game/Game';

const params = new URLSearchParams(location.search);
const canvas = document.querySelector<HTMLCanvasElement>('#game-canvas');
if (!canvas) throw new Error('Missing #game-canvas element.');

const speedMul = Number(params.get('speed') || 1) || 1;

declare global {
  interface Window {
    __GARDEN?: Record<string, unknown>;
  }
}

if (params.get('show') === 'char') {
  runShowcase();
} else {
  const game = new Game(canvas, { speedMul, auto: params.get('auto') === '1', god: params.get('god') === '1' });
  game.start();
  if (import.meta.hot) {
    import.meta.hot.dispose(() => game.dispose());
  }
}

function runShowcase(): void {
  if (!canvas) throw new Error('Missing #game-canvas element.');
  const renderer = createRenderer(canvas);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9fd4e8);
  scene.fog = new THREE.Fog(0x9fd4e8, 40, 160);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 500);

  // Lights (same rig the game uses).
  const hemi = new THREE.HemisphereLight(0xbfe8ff, 0x4a8a4a, 0.9);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff2d8, 2.2);
  sun.position.set(20, 30, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -20;
  sun.shadow.camera.right = 20;
  sun.shadow.camera.top = 20;
  sun.shadow.camera.bottom = -20;
  sun.shadow.camera.far = 100;
  scene.add(sun);
  scene.add(new THREE.AmbientLight(0xfff2d8, 0.5));

  // Flat lawn (the lib raycasts this for foot placement).
  const grassTex = grassTexture();
  grassTex.repeat.set(8, 80);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 600),
    new THREE.MeshStandardMaterial({ flatShading: true, map: grassTex, roughness: 0.95 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, 0, -250);
  ground.receiveShadow = true;
  scene.add(ground);
  scene.updateMatrixWorld(true);

  const alice: AliceHandle = createAlice([ground], new THREE.Vector3(0, 0, 8));
  scene.add(alice.group);

  // The showcase is a bare render test — hide the game UI overlays so the
  // canvas (and Alice) is what the screenshots show.
  for (const id of ['title-screen', 'end-screen', 'vignette', 'flash']) {
    document.getElementById(id)?.classList.add('hidden');
    const el = document.getElementById(id);
    if (el) el.style.display = 'none';
  }

  const size = params.get('size') || 'normal';
  const sizeScale = size === 'grow' ? 1.45 : size === 'shrink' ? 0.62 : 1;
  const sizeSpeed = size === 'grow' ? 1.12 : size === 'shrink' ? 0.85 : 1;
  alice.setSize(sizeScale);
  alice.setTargetSpeed(4.6 * sizeSpeed);
  alice.setTargetHeading(0);

  // Pose readout overlay (visible in eval screenshots).
  const readout = document.createElement('div');
  readout.id = 'char-readout';
  readout.style.cssText = 'position:fixed;top:12px;left:12px;z-index:30;background:rgba(0,0,0,.55);color:#fff;font:13px monospace;padding:10px 12px;border-radius:8px;white-space:pre;';
  document.body.appendChild(readout);

  const camMode = params.get('cam') || 'side';
  const loop = new Loop(
    (dt) => {
      alice.update(dt * speedMul);
      const p = alice.pose();
      const a = alice.group.position;
      if (camMode === 'chase') {
        camera.position.set(a.x, 2.6, a.z + 7.5);
        camera.lookAt(a.x, 1.1, a.z - 4);
      } else {
        // Side view: the run cycle reads best from the side.
        camera.position.set(a.x + 6.5, 2.0, a.z + 1.5);
        camera.lookAt(a.x, 1.0, a.z - 1);
      }
      readout.textContent =
        `gait=${p.gaitMode} runBlend=${p.runBlend.toFixed(2)} speed=${p.speed.toFixed(2)} heading=${p.heading.toFixed(2)}\n` +
        `thighL=${p.thighL.toFixed(2)} thighR=${p.thighR.toFixed(2)} shinL=${p.shinL.toFixed(2)} shinR=${p.shinR.toFixed(2)}\n` +
        `armL=${p.armL.toFixed(2)} armR=${p.armR.toFixed(2)} footL=${p.footL} footR=${p.footR} steps=${p.footsteps}\n` +
        `pos=(${a.x.toFixed(1)}, ${a.y.toFixed(2)}, ${a.z.toFixed(1)}) size=${size}`;
    },
    () => {
      resizeRenderer(renderer, camera);
      renderer.render(scene, camera);
    },
  );

  window.__GARDEN = {
    pose: () => alice.pose(),
    state: () => ({ state: 'showcase', pos: alice.group.position.toArray(), size }),
    rendererInfo: () => ({
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
    }),
    setSize: (s: string) => {
      const sc = s === 'grow' ? 1.45 : s === 'shrink' ? 0.62 : 1;
      const sp = s === 'grow' ? 1.12 : s === 'shrink' ? 0.85 : 1;
      alice.setSize(sc);
      alice.setTargetSpeed(4.6 * sp);
    },
    setSpeed: (v: number) => alice.setTargetSpeed(v),
    setHeading: (r: number) => alice.setTargetHeading(r),
  };
  loop.start();
}
