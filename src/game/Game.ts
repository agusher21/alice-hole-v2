// Game.ts — ALICE HOLE v2: the Queen's Garden (game orchestration)
//
// Alice RUNS down a 230 m garden path chasing the White Rabbit. The
// three-procedural-locomotion library owns her motion (targetSpeed /
// targetHeading); the game only steers. Ported economy + mechanics from v3.

import * as THREE from 'three';
import { Loop } from '../core/Loop';
import { createRenderer, resizeRenderer } from '../core/Renderer';
import { createAlice, type AliceHandle } from '../entities/Alice';
import { makeCheshire, makeCardSoldier, makeCaterpillar, makeRabbit } from '../entities/creatures';
import { buildBackground, type BackgroundHandle } from '../world/background';
import { buildGarden, type GardenHandle, type ItemKind } from '../world/garden';
import { BASE_SPEED, BASE_DRAIN, SIZE, ECONOMY, PALETTE, DEPTH_MARKERS, type SizeState } from './design';
import { updateHud, showTitle, showPlaying, showEnd, flash } from '../systems/hud';
import * as audio from '../systems/audio';

export interface GameOptions {
  speedMul?: number;
  auto?: boolean;
  god?: boolean;
}

type RunState = 'title' | 'playing' | 'won' | 'lost';

interface CatState {
  g: THREE.Group;
  homeX: number;
  homeZ: number;
  phase: number; // seconds into the 6 s fade cycle
  coolUntil: number;
  lunging: boolean;
  grinUntil: number;
  op: number;
}

interface SoldierState {
  g: THREE.Group;
  homeX: number;
  homeZ: number;
  stunUntil: number;
  seed: number;
}

const GATE_Z = -222;
const START_Z = 8;

export class Game {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(50, 1, 0.1, 900);
  private readonly loop: Loop;
  private readonly alice: AliceHandle;
  private readonly garden: GardenHandle;
  private readonly background: BackgroundHandle;
  private readonly rabbit: THREE.Group;
  private readonly cats: CatState[] = [];
  private readonly soldiers: SoldierState[] = [];
  private readonly sun: THREE.DirectionalLight;
  private readonly hemi: THREE.HemisphereLight;
  private readonly pulseRing: THREE.Mesh;
  private pulseT = 99;

  private state: RunState = 'title';
  private curiosity = 100;
  private score = 0;
  private cups = 0;
  private combo = 0;
  private comboTimer = 0;
  private invuln = 0;
  private pulseCd = 0;
  private shake = 0;
  private elapsed = 0;
  private sizeState: SizeState = 'normal';
  private sizeScale = 1;
  private sizeTarget = 1;
  private desiredX = 0;
  private mouseX: number | null = null;
  private keys = new Set<string>();
  private hurry = false;
  private slow = false;
  private announceTimer = 0;
  private announced = new Set<number>();
  private luminance = 0.7;
  private contrast = 50;
  private readonly speedMul: number;
  private readonly god: boolean;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    options: GameOptions = {},
  ) {
    this.speedMul = options.speedMul || 1;
    this.god = !!options.god;
    this.renderer = createRenderer(canvas);
    this.renderer.shadowMap.enabled = true;
    this.scene.background = new THREE.Color(0x9fd4e8);
    this.scene.fog = new THREE.Fog(0x9fd4e8, 50, 400);

    // Lighting rig: warm key sun (follows Alice) + sky hemi + ambient.
    this.hemi = new THREE.HemisphereLight(0xbfe8ff, 0x4a8a4a, 0.9);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff2d8, 2.2);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.left = -22;
    this.sun.shadow.camera.right = 22;
    this.sun.shadow.camera.top = 22;
    this.sun.shadow.camera.bottom = -22;
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 120;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);
    this.scene.add(new THREE.AmbientLight(0xfff2d8, 0.5));

    // World (Stage 1+2) + background layers (Toni's steer).
    this.background = buildBackground(this.scene);
    this.garden = buildGarden(this.scene);

    // Alice + the Rabbit.
    this.alice = createAlice([this.garden.ground], new THREE.Vector3(0, 0, START_Z));
    this.scene.add(this.alice.group);
    this.alice.setTargetSpeed(0); // idle on the title screen
    this.rabbit = makeRabbit();
    this.rabbit.position.set(0, 0, START_Z - 12);
    this.scene.add(this.rabbit);

    // Cheshire Cats (2) — fade cycle, lunge, grin lingers.
    for (const [x, z] of [[-3, -55], [3, -130]] as const) {
      const g = makeCheshire();
      g.position.set(x, 2.2, z);
      this.scene.add(g);
      this.cats.push({ g, homeX: x, homeZ: z, phase: Math.random() * 6, coolUntil: 0, lunging: false, grinUntil: 0, op: 0 });
    }
    // Card soldiers (4) — marching patrol.
    for (let i = 0; i < 4; i++) {
      const g = makeCardSoldier();
      const x = [-4.5, -1.5, 1.5, 4.5][i];
      const z = [-60, -95, -140, -180][i];
      g.position.set(x, 0, z);
      this.scene.add(g);
      this.soldiers.push({ g, homeX: x, homeZ: z, stunUntil: 0, seed: i * 1.7 });
    }
    // Caterpillar on a mushroom (decorative landmark, ~165 m).
    const cat = makeCaterpillar();
    cat.position.set(-8, 1.6, -165);
    cat.rotation.y = 0.6;
    this.scene.add(cat);
    const mushStem = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, 1.6, 6),
      new THREE.MeshStandardMaterial({ flatShading: true, color: 0xe8dcc0, roughness: 0.8 }));
    mushStem.position.set(-8, 0.8, -165);
    this.scene.add(mushStem);
    const mushCap = new THREE.Mesh(new THREE.SphereGeometry(1.4, 7, 5, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({ flatShading: true, color: 0xc02030, emissive: 0x80202e, emissiveIntensity: 0.5, roughness: 0.5 }));
    mushCap.position.set(-8, 1.6, -165);
    this.scene.add(mushCap);

    // Pulse ring (VFX: anticipation -> impact -> aftermath).
    this.pulseRing = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.12, 5, 16),
      new THREE.MeshBasicMaterial({ color: 0xff5fa8, transparent: true, opacity: 0 }),
    );
    this.pulseRing.rotation.x = -Math.PI / 2;
    this.scene.add(this.pulseRing);

    // Input.
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mousedown', this.onMouseDown);

    this.loop = new Loop(
      (dt, t) => this.update(dt, t),
      () => this.render(),
    );

    // CDP hooks (playtests + debugging).
    window.__GARDEN = {
      state: () => this.debugState(),
      start: () => this.startRun(),
      setCuriosity: (v: number) => { this.curiosity = v; },
      warp: (z: number) => this.warp(z),
      score: () => this.score,
      setSize: (s: string) => this.setSize(s as SizeState),
      forceCat: () => this.forceCat(),
      collectNearest: (kind: string) => this.collectNearest(kind as ItemKind),
      nearest: (kind: string) => {
        const a = this.alice.group.position;
        let best: { x: number; z: number; d: number } | null = null;
        for (const it of this.garden.items) {
          if (it.kind !== kind || it.taken) continue;
          const d = Math.hypot(it.x - a.x, it.z - a.z);
          if (!best || d < best.d) best = { x: it.x, z: it.z, d };
        }
        return best;
      },
      rendererInfo: () => ({
        calls: this.renderer.info.render.calls,
        triangles: this.renderer.info.render.triangles,
        geometries: this.renderer.info.memory.geometries,
        textures: this.renderer.info.memory.textures,
        programs: this.renderer.info.programs?.length ?? 0,
      }),
      sceneInfo: () => ({ luminance: this.luminance, contrast: this.contrast, depth: this.depth(), calls: this.renderer.info.render.calls }),
      hide: () => { this.canvas.style.visibility = 'hidden'; },
      show: () => { this.canvas.style.visibility = 'visible'; },
      pose: () => this.alice.pose(),
    };

    showTitle();
    if (options.auto) this.startRun();
  }

  start(): void {
    this.loop.start();
  }

  dispose(): void {
    this.loop.stop();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mousedown', this.onMouseDown);
    audio.disposeAudio();
  }

  // --- Input ---------------------------------------------------------------
  private readonly onKeyDown = (e: KeyboardEvent) => {
    this.keys.add(e.code);
    if (e.code === 'Enter') {
      if (this.state !== 'playing') this.startRun();
      try { audio.initAudio(); } catch { /* headless: no audio */ }
    }
    if (e.code === 'KeyR' && this.state !== 'title') this.startRun();
    if (e.code === 'Space') {
      e.preventDefault();
      if (this.state === 'playing') this.pulse();
      try { audio.initAudio(); } catch { /* headless */ }
    }
    if (e.code === 'KeyW' || e.code === 'ArrowUp') this.hurry = true;
    if (e.code === 'KeyS' || e.code === 'ArrowDown') this.slow = true;
  };
  private readonly onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
    if (e.code === 'KeyW' || e.code === 'ArrowUp') this.hurry = false;
    if (e.code === 'KeyS' || e.code === 'ArrowDown') this.slow = false;
  };
  private readonly onMouseMove = (e: MouseEvent) => {
    this.mouseX = e.clientX / window.innerWidth;
  };
  private readonly onMouseDown = () => {
    if (this.state === 'playing') this.pulse();
    try { audio.initAudio(); } catch { /* headless */ }
  };

  // --- Run control ---------------------------------------------------------
  private startRun(): void {
    this.state = 'playing';
    this.curiosity = 100;
    this.score = 0;
    this.cups = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.invuln = 0;
    this.pulseCd = 0;
    this.shake = 0;
    this.elapsed = 0;
    this.sizeState = 'normal';
    this.sizeScale = 1;
    this.sizeTarget = 1;
    this.desiredX = 0;
    this.mouseX = null;
    this.announced = new Set();
    this.garden.resetItems();
    this.warp(START_Z);
    this.alice.setSize(1);
    this.alice.setTargetSpeed(BASE_SPEED);
    for (const c of this.cats) {
      c.g.position.set(c.homeX, 2.2, c.homeZ);
      c.phase = Math.random() * 6;
      c.coolUntil = 0;
      c.lunging = false;
      c.op = 0;
    }
    for (const s of this.soldiers) {
      s.g.position.set(s.homeX, 0, s.homeZ);
      s.stunUntil = 0;
    }
    showPlaying();
    updateHud({ curiosity: 100, score: 0, depth: 0, cups: 0, sizeState: 'normal', combo: 0 });
    audio.sfxClick();
  }

  private warp(z: number): void {
    // The library owns Alice's motion: move the model, then reset() so the
    // library re-reads the position (its own docs: "use reset after
    // moving it by hand (teleporting)").
    this.alice.group.position.set(this.desiredX, 0, z);
    this.alice.human.reset();
  }

  private setSize(s: SizeState): void {
    if (!(s in SIZE)) return;
    if (s === this.sizeState) return;
    this.sizeState = s;
    this.sizeTarget = SIZE[s].scale;
    if (s === 'grow') audio.sfxGrow();
    if (s === 'shrink') audio.sfxShrink();
  }

  private pulse(): void {
    if (this.pulseCd > 0 || this.curiosity <= ECONOMY.pulseCost) return;
    this.curiosity -= ECONOMY.pulseCost;
    this.pulseCd = ECONOMY.pulseCooldown;
    this.pulseT = 0;
    const ax = this.alice.group.position.x;
    const az = this.alice.group.position.z;
    for (const c of this.cats) {
      const d = Math.hypot(c.g.position.x - ax, c.g.position.z - az);
      if (d < 12) {
        c.lunging = false;
        c.coolUntil = this.elapsed + 1.6;
        c.g.position.z += 6; // knocked back down the path
      }
    }
    for (const s of this.soldiers) {
      const d = Math.hypot(s.g.position.x - ax, s.g.position.z - az);
      if (d < 12) s.stunUntil = this.elapsed + 1.2;
    }
    audio.sfxPulse();
  }

  private forceCat(): void {
    const c = this.cats[0];
    const a = this.alice.group.position;
    c.g.position.set(a.x + 2, 2.2, a.z - 6);
    c.phase = 0; // visible window
    c.lunging = true;
    c.coolUntil = 0;
    c.op = 1;
  }

  private collectNearest(kind: ItemKind): void {
    const a = this.alice.group.position;
    let best = -1;
    let bestD = Infinity;
    this.garden.items.forEach((it, i) => {
      if (it.kind !== kind || it.taken) return;
      const d = Math.hypot(it.x - a.x, it.z - a.z);
      if (d < bestD) { bestD = d; best = i; }
    });
    if (best >= 0) this.collect(best);
  }

  // --- Gameplay ------------------------------------------------------------
  private depth(): number {
    return Math.max(0, START_Z - this.alice.group.position.z);
  }

  private collect(i: number): void {
    const it = this.garden.items[i];
    if (it.taken) return;
    this.garden.hideItem(i);
    switch (it.kind) {
      case 'teacup':
        this.curiosity = Math.min(100, this.curiosity + ECONOMY.teacupCuriosity);
        this.combo = Math.min(ECONOMY.comboMax, this.combo + 1);
        this.comboTimer = ECONOMY.comboWindow;
        this.score += ECONOMY.teacupScore * Math.max(1, this.combo);
        this.cups++;
        audio.sfxPickup(this.combo);
        break;
      case 'watch':
      case 'key':
        this.score += ECONOMY.watchScore;
        audio.sfxWatch();
        break;
      case 'cake':
        this.score += ECONOMY.cakeScore;
        this.setSize('grow');
        break;
      case 'bottle':
        this.score += ECONOMY.bottleScore;
        this.setSize('shrink');
        break;
    }
  }

  private hit(dmg: number, label: string): void {
    if (this.invuln > 0 || this.state !== 'playing') return;
    this.curiosity -= dmg;
    this.invuln = ECONOMY.invulnSeconds;
    this.combo = 0;
    this.comboTimer = 0;
    this.shake = 0.9;
    flash();
    audio.sfxHit();
    this.announce(`${label} −${dmg}`);
  }

  private announce(text: string): void {
    const combo = document.getElementById('combo');
    if (!combo) return;
    combo.textContent = text;
    combo.style.opacity = '1';
    this.announceTimer = 1.2;
  }

  private update(rawDt: number, t: number): void {
    const dt = Math.min(rawDt, 0.05) * this.speedMul;
    const a = this.alice.group.position;
    const playing = this.state === 'playing';

    // --- Timers ---
    if (this.invuln > 0) this.invuln -= dt;
    if (this.pulseCd > 0) this.pulseCd -= dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 2);
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }
    if (this.announceTimer > 0) {
      this.announceTimer -= dt;
      if (this.announceTimer <= 0) {
        const combo = document.getElementById('combo');
        if (combo && this.combo <= 1) combo.style.opacity = '0';
      }
    }

    // --- Alice steering ---
    if (playing) {
      this.elapsed += dt;
      // Keys nudge the desired lane; the mouse sets it directly.
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) this.desiredX -= 9 * dt;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) this.desiredX += 9 * dt;
      if (this.mouseX !== null) {
        const target = (this.mouseX * 2 - 1) * 10.5;
        this.desiredX += (target - this.desiredX) * Math.min(1, dt * 6);
      }
      this.desiredX = THREE.MathUtils.clamp(this.desiredX, -10.5, 10.5);
      // Heading sign: the library turns LEFT for positive heading, and
      // facing -Z, left is -X — so steer right (+X) with a NEGATIVE heading.
      const heading = THREE.MathUtils.clamp((a.x - this.desiredX) * 0.12, -0.45, 0.45);
      this.alice.setTargetHeading(heading);
      let speed = BASE_SPEED * SIZE[this.sizeState].speed;
      if (this.hurry) speed *= 1.15;
      if (this.slow) speed *= 0.8;
      this.alice.setTargetSpeed(speed);
      // Size lerp (grow/shrink is a visible transition, not a pop).
      this.sizeScale += (this.sizeTarget - this.sizeScale) * Math.min(1, dt * 4);
      if (Math.abs(this.sizeTarget - this.sizeScale) > 0.001) this.alice.setSize(this.sizeScale);
      // Curiosity drain.
      if (!this.god) this.curiosity -= BASE_DRAIN * SIZE[this.sizeState].drain * dt;
      if (this.curiosity <= 0) {
        this.curiosity = 0;
        this.endRun(false);
      }
      audio.setDanger(1 - this.curiosity / 100);
    } else {
      this.alice.setTargetSpeed(0);
    }
    this.alice.update(dt);

    // --- Rabbit: stays ahead on the guide path, hops ---
    const rz = a.z - 12 + Math.sin(this.elapsed * 0.7) * 2;
    const rx = 5.5 * Math.sin(rz * 0.045);
    this.rabbit.position.x += (rx - this.rabbit.position.x) * Math.min(1, dt * 3);
    this.rabbit.position.z = rz;
    (this.rabbit.userData.update as (dt: number, t: number) => void)?.(dt, t);

    // --- World + background ---
    this.background.update(dt, t, a.z);
    this.garden.update(dt, t);

    // --- Cats ---
    for (const c of this.cats) {
      c.phase += dt;
      const cyc = c.phase % 6;
      const visible = cyc < 3.5;
      const fading = cyc >= 3.5 && cyc < 5;
      let targetOp = visible ? 1 : fading ? 1 - (cyc - 3.5) / 1.5 : 0;
      if (c.lunging) targetOp = 1;
      c.op += (targetOp - c.op) * Math.min(1, dt * 5);
      (c.g.userData.setOpacity as (o: number) => void)?.(c.op);
      c.g.userData._op = c.op;
      // Grin lingers 1.6 s after the body fades.
      if (!visible && !fading && this.elapsed < c.grinUntil) {
        const grin = c.g.userData.grin as THREE.Mesh | undefined;
        if (grin) (grin.material as THREE.MeshStandardMaterial).opacity = 1;
      }
      if (fading && c.grinUntil === 0) c.grinUntil = this.elapsed + 1.6;
      if (visible) c.grinUntil = 0;
      // Lunge toward Alice when close.
      const d = Math.hypot(c.g.position.x - a.x, c.g.position.z - a.z);
      if (playing && visible && d < 11 && this.elapsed > c.coolUntil) c.lunging = true;
      if (c.lunging) {
        const dx = a.x - c.g.position.x;
        const dz = a.z - c.g.position.z;
        const len = Math.hypot(dx, dz) || 1;
        c.g.position.x += (dx / len) * 6 * dt;
        c.g.position.z += (dz / len) * 6 * dt;
        if (d < 2.4 * SIZE[this.sizeState].hitbox + 1.2) {
          this.hit(ECONOMY.catDamage, 'CHESHIRE CAT');
          c.coolUntil = this.elapsed + ECONOMY.catCooldown;
          c.lunging = false;
          audio.sfxCat();
        }
        if (d > 14) c.lunging = false;
      } else {
        // Drift home.
        c.g.position.x += (c.homeX - c.g.position.x) * Math.min(1, dt * 0.5);
        c.g.position.z += (c.homeZ - c.g.position.z) * Math.min(1, dt * 0.5);
      }
      (c.g.userData.update as (dt: number, t: number) => void)?.(dt, t);
    }

    // --- Soldiers ---
    for (const s of this.soldiers) {
      const stunned = this.elapsed < s.stunUntil;
      s.g.position.x = s.homeX + Math.sin(t * 0.5 + s.seed) * 1.5;
      s.g.rotation.z = stunned ? 0.25 : 0;
      if (!stunned) (s.g.userData.update as (dt: number, t: number) => void)?.(dt, t);
      if (playing) {
        const d = Math.hypot(s.g.position.x - a.x, s.g.position.z - a.z);
        if (d < 2.2 * SIZE[this.sizeState].hitbox) this.hit(ECONOMY.soldierDamage, 'CARD SOLDIER');
      }
    }

    // --- Pickups + hazards (playing only) ---
    if (playing) {
      const hb = SIZE[this.sizeState].hitbox;
      this.garden.items.forEach((it, i) => {
        if (it.taken) return;
        const d = Math.hypot(it.x - a.x, it.z - a.z);
        if (d < 1.6 * hb + 0.6 && Math.abs(it.y - 1.0) < 1.6) this.collect(i);
      });
      for (const h of this.garden.hazards) {
        const d = Math.hypot(h.x - a.x, h.z - a.z);
        if (h.kind === 'rosebush' || h.kind === 'ball') {
          if (d < h.r * hb + 0.8) this.hit(ECONOMY.hazardDamage, h.kind === 'rosebush' ? 'ROSE BUSH' : 'CROQUET BALL');
        } else if (h.kind === 'arch') {
          // Rose arches: shrink to slip under, otherwise bump the crossbar.
          if (Math.abs(a.z - h.z) < 1 && Math.abs(a.x) < h.r && this.sizeState !== 'shrink') {
            this.hit(ECONOMY.hazardDamage, 'ROSE ARCH');
          }
        }
      }
      // Hedge cross-walls: grown Alice steps over; otherwise use the gap.
      for (const w of this.garden.walls) {
        if (Math.abs(a.z - w.z) < 1 && this.sizeState !== 'grow') {
          for (const [x0, x1] of w.segments) {
            if (a.x >= x0 - 0.5 * hb && a.x <= x1 + 0.5 * hb) {
              this.hit(ECONOMY.hazardDamage, 'HEDGE WALL');
              break;
            }
          }
        }
      }
      // Depth markers.
      const depth = this.depth();
      for (const [m, label] of DEPTH_MARKERS) {
        if (depth >= m && !this.announced.has(m)) {
          this.announced.add(m);
          this.announce(label);
        }
      }
      // Win: the garden gate.
      if (depth >= 229.5 || a.z <= GATE_Z) {
        this.score += ECONOMY.gateBonus;
        this.endRun(true);
      }
    }

    // --- Pulse ring VFX ---
    if (this.pulseT < 0.6) {
      this.pulseT += dt;
      const k = this.pulseT / 0.6;
      this.pulseRing.position.set(a.x, 0.3, a.z);
      this.pulseRing.scale.setScalar(1 + k * 6);
      (this.pulseRing.material as THREE.MeshBasicMaterial).opacity = 0.8 * (1 - k);
    } else {
      (this.pulseRing.material as THREE.MeshBasicMaterial).opacity = 0;
    }

    // --- Palette: the lawn warms toward rose-gold near the gate ---
    const f = THREE.MathUtils.clamp(this.depth() / 230, 0, 1);
    const pal = PALETTE;
    const bg = new THREE.Color(pal[0].bg).lerp(new THREE.Color(pal[1].bg), Math.min(1, f * 2));
    if (f > 0.5) bg.lerp(new THREE.Color(pal[2].bg), (f - 0.5) * 2);
    (this.scene.background as THREE.Color).copy(bg);
    (this.scene.fog as THREE.Fog).color.copy(bg);

    // --- HUD ---
    if (playing || this.state !== 'title') {
      updateHud({
        curiosity: this.curiosity,
        score: this.score,
        depth: this.depth(),
        cups: this.cups,
        sizeState: this.sizeState,
        combo: this.combo,
      });
    }
  }

  private endRun(won: boolean): void {
    if (this.state !== 'playing') return;
    this.state = won ? 'won' : 'lost';
    this.alice.setTargetSpeed(0);
    showEnd(won, this.score);
    if (won) { audio.sfxGate(); audio.sfxWin(); } else { audio.sfxLose(); }
  }

  private render(): void {
    // Camera: chase behind Alice, mouse parallax, hit shake.
    const a = this.alice.group.position;
    const shakeX = this.shake > 0 ? (Math.random() - 0.5) * this.shake * 0.5 : 0;
    const shakeY = this.shake > 0 ? (Math.random() - 0.5) * this.shake * 0.3 : 0;
    if (this.state === 'title') {
      this.camera.position.set(4.5 + shakeX, 2.6 + shakeY, a.z + 7);
      this.camera.lookAt(0, 1.2, a.z - 8);
    } else {
      // Chase camera: close enough that Alice reads (she is the hero),
      // x locked to her (no lerp lag — at low fps a lagging camera pushes
      // her off-centre).
      this.camera.position.x = a.x * 0.55;
      this.camera.position.y = 2.6 + shakeY;
      this.camera.position.z = a.z + 6.5;
      this.camera.lookAt(a.x * 0.7 + shakeX, 1.2, a.z - 5);
    }
    // Sun follows Alice (shadows stay near her).
    this.sun.position.set(a.x + 20, 30, a.z + 10);
    this.sun.target.position.set(a.x, 0, a.z - 10);
    this.sun.target.updateMatrixWorld();

    resizeRenderer(this.renderer, this.camera);
    this.renderer.render(this.scene, this.camera);
    // Sample frame luminance + contrast for the scorecard (readPixels
    // in-frame). Five small patches spread across the frame (corners +
    // centre) so the number measures the WHOLE frame — sky vs lawn vs
    // trees — not one uniform patch of grass.
    try {
      const gl = this.renderer.getContext();
      const w = this.renderer.domElement.width;
      const h = this.renderer.domElement.height;
      const PW = 32;
      const PH = 18;
      const patches: Array<[number, number]> = [
        [0, h - PH],
        [w - PW, h - PH],
        [0, 0],
        [w - PW, 0],
        [(w - PW) / 2, (h - PH) / 2],
      ];
      const lum: number[] = [];
      const px = new Uint8Array(4 * PW * PH);
      for (const [px0, py0] of patches) {
        gl.readPixels(px0, py0, PW, PH, gl.RGBA, gl.UNSIGNED_BYTE, px);
        for (let i = 0; i < px.length; i += 4) {
          lum.push(0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]);
        }
      }
      const mean = lum.reduce((a, b) => a + b, 0) / lum.length;
      const variance = lum.reduce((acc, l) => acc + (l - mean) * (l - mean), 0) / lum.length;
      this.luminance = mean / 255;
      this.contrast = Math.sqrt(variance);
    } catch { /* headless without a GL context: keep the last value */ }
  }

  private debugState(): Record<string, unknown> {
    const a = this.alice.group.position;
    return {
      state: this.state,
      curiosity: this.curiosity,
      score: this.score,
      depth: this.depth(),
      cups: this.cups,
      combo: this.combo,
      sizeState: this.sizeState,
      sizeScale: this.sizeScale,
      pos: [a.x, a.y, a.z],
      invuln: this.invuln,
      elapsed: this.elapsed,
      heroStatus: { cheshire: 'procedural', cardSoldier: 'procedural', caterpillar: 'procedural', gateDoor: 'procedural' },
    };
  }
}

declare global {
  interface Window {
    __GARDEN?: Record<string, unknown>;
  }
}
