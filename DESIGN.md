# ALICE HOLE v2 — Design Brief (Queen's Garden)

Rebuild of Alice Hole in a fresh repo (`alice-hole-v2`), with the newly
installed 3D game skills. The old game (repo `alice-hole`, v3 live site)
stays untouched.

## Why rebuild

v3 was stopped by Toni (4 Dec ~21:16 WIB: "Stop bro jelek game nya") — the
game was judged ugly. The v3 scorecard (see `../v3-scorecard.md`, scored
first) names the failing categories; this rebuild must fix every one.

## Design brief (threejs-gameplay-systems)

- **Player promise:** "Chase the White Rabbit through the Queen's garden
  and reach the garden gate before your curiosity runs out."
- **Target feeling:** bright, curious, hurried — a sunny garden chase, not
  a dark fall.
- **Primary verb:** RUN (steer Alice through the garden).
- **Secondary verbs:** collect (teacups, watches, keys), grow/shrink (cake /
  bottle), pulse (repel the Cat, costs curiosity).
- **What the player repeats every 5–30 s:** steer between hedges, grab a
  teacup, dodge a soldier or a rose bush, watch the Cat fade in.
- **What changes across 1–5 min:** the garden thickens (more hedges,
  soldiers, rose bushes), the Rabbit pulls ahead, the gate comes into view.
- **How they lose:** Curiosity hits 0 → "TOO DULL". **Learn:** the end
  screen names the cause (ran dry / hit too often). **Restart:** Enter —
  instant, one key.
- **Rewarded:** teacups (+14 Curiosity, combo score), watches/keys (+150),
  reaching the gate (+500). **Risk:** Cat −12, soldiers −10, hazards −6,
  pulse −6, drain 0.65/s.
- **A better player does:** chains teacups for combo ×5, uses grow to step
  over hedges and shrink to slip under them, pulses only when the Cat is
  close, stays on the guide path.
- **Next decision communicated:** the Rabbit is always visible ahead (the
  chase target); teacups lie on a winding guide path; the gate glows from
  ~50 m out (sparkles + light).
- **Non-goals for this slice:** no Meshy GLB assets (procedural only), no
  multiplayer, no mobile touch controls (desktop-first), no campaign submit.

## Core loop contract

`Player RUNS to reach the garden gate (230 m) while Curiosity drains and
threats hit her; success gives score + the gate (+500), failure costs the
run (TOO DULL) and a fast restart.`
- Verb mapped to real input: WASD/arrows + mouse steer; Space/click pulse.
- Objective visible: the gate + distance in HUD + the Rabbit ahead.
- Pressure inside the first minute: drain starts at once, first soldier
  ~30 m, first Cat ~55 m.
- Reward changes state: teacups refill Curiosity (not just visuals).
- Failure teaches: end screen + hit popups name what happened.
- Restart is one key (Enter / R).

## Level / encounter plan

- **Spatial format:** a 230 m garden path along −Z, ~26 m wide, flat lawn
  (y = 0). Start z = +8, gate z = −222 (230 m to the gate mouth).
- **Camera:** chase behind Alice (z +8), sees ~30 m ahead; lateral view
  ±13 m.
- **Player start:** centre of the path, Rabbit 12 m ahead. **First
  decision:** steer to the first teacup (~10 m). **First reward:** teacup
  +14. **First threat:** card soldier ~30 m.
- **Landmarks:** rose arch at 50 m, croquet lawn 80–140 m (hoops +
  mallets), topiary garden 150–190 m, gate arch 220–230 m.
- **Escalation every ~30 m:** more hedges / soldiers / rose bushes;
  Cat pair from 55 m.
- **Recovery beats:** teacup clusters after each threat band; cake/bottle
  pairs before hedge walls.
- **Telegraphs:** Cat fades in (visible 3.5 s before it can lunge); soldiers
  march in formation; hazards (rose bushes, croquet balls) are big and red.

## Art direction — the Queen's Garden

- **World:** outdoor daylight garden. Green hedges, red + white roses,
  croquet hoops and mallets, grass lawn, blue sky + drifting clouds.
- **Palette:** green (#4a8a4a lawn, #2a5a2a hedge) + red (#d02030 roses,
  #c02030 soldiers) + white (#f8f4e8 roses, apron) + sky blue (#7ec8e8).
  Gold trim (#c9a227) for the gate and watches.
- **Style:** low-poly flat-shaded, same visual language as v3 Alice
  (faceted geometry, chunky forms) — but a NEW world, not a reskin.
- **Lighting rig (v3 lesson):** warm key sun WITH shadows (2048),
  hemisphere + ambient fill, cool rose rim. ACES tone mapping, exposure
  1.05. Bloom threshold 1.0 (only hot cores bloom).
- **Materials:** one named role per surface (MAT kit), procedural canvas
  textures (grass, hedge leaf, rose petal) — no external assets, no paid APIs.

### DISTINCT-THEME RULE (Toni, standing)

| Game | Theme — must NOT repeat |
| --- | --- |
| Lumen Drift | dark neon underwater reef |
| Alice v1 | dark tunnel + Wonderlight |
| Alice v2/v3 | bright Rabbit House indoor shaft (cream/sage/dusty-rose, wallpaper, bookshelves) |
| **Alice v2 (this)** | **outdoor daylight garden — green hedges, red/white roses, croquet, grass, sky** |

Nothing that reads as a shaft, a tunnel, or a reef. First sight must say
"garden".

### BACKGROUND — headline requirement (Toni's steer, 4 Dec ~23:15 WIB:
"Dalam 3d bro Dan background yang menarik")

Full real 3D (Three.js). The BACKGROUND is a headline requirement, not an
afterthought: it must be interesting, layered, deep, and alive — never a
flat skybox or a plain backdrop. Built in layers:

- **Near:** hedge walls + rose arches framing the path, topiary, flower beds.
- **Mid:** croquet lawn with hoops/mallets/balls, trees, the Rabbit's trail.
- **Far:** distant castle silhouette + big trees + rolling hills on the
  horizon, sky with drifting clouds.
- **Atmosphere:** soft fog for depth, warm sun light, floating rose petals
  drifting through the air, butterflies (2–3, slow).

The background must carry the scene on its own — someone looking at a
still frame should want to look at the background, not just Alice. It is
scored explicitly in the graphics-builder scorecard (World/environment
category, before/after); the visuals are NOT done while the background
reads flat or empty.

## Animation (CHARACTER ANIMATION RULE, Toni, standing)

- Alice RUNS through the garden chasing the White Rabbit — natural run
  cycle via `three-procedural-locomotion`, evaluated on Alice first.
- **Evaluation plan:** build Alice as a real skeleton (THREE.Bone +
  SkinnedMesh parts, single-bone weights) with a custom rig mapping;
  standalone showcase mode `?show=char` runs her on a treadmill/ground
  and samples poses at multiple timestamps (poses must differ: legs,
  arms, bob). Footstep events must fire. If the library fails on Alice,
  fall back to the v3 hand-rolled articulated cycle (proven) and report
  the evaluation honestly — never ship a stiff slide.
- Card soldiers MARCH with stepping legs (v3 pattern). Cheshire Cat floats
  with tail sway + bob. White Rabbit hops ahead (bounding hop cycle).
- Idle motion on the title screen (gentle jog in place, breathing).

## Scoring economy (proven, kept from v3 — do not retune)

| Thing | Effect |
| --- | --- |
| Teacup | +14 Curiosity, +100 × combo score, cups +1 |
| Pocket watch / key | +150 score |
| Eat Me cake | +50 score, GROW 1.45× (step over hedges, faster, drain ×1.6) |
| Drink Me bottle | +50 score, SHRINK 0.62× (slip under hedges, slower drain ×0.55) |
| Cheshire Cat hit | −12 Curiosity, 3 s cooldown between hits, grin lingers 1.6 s |
| Card soldier hit | −10 Curiosity |
| Hazard (rose bush / croquet ball) | −6 Curiosity |
| Curiosity pulse (Space/click) | −6 Curiosity, 1.5 s cooldown, repels Cat, stuns soldiers |
| Drain | 0.65/s × size multiplier |
| Gate at 230 m | +500 score, WIN ("THE GATE OPENS") |
| Curiosity 0 | LOSE ("TOO DULL") |

Controls: WASD/arrows + mouse steer, Space/click pulse, R restart,
Enter start/restart. HUD: Curiosity bar (rose → gold), score, distance,
teacups, size badge, combo popup.

## Scorecard targets (threejs-aaa-graphics-builder, 10 categories)

Premium bar: every category ≥ 2, average ≥ 2.3, renderer diagnostics
reported. Background/environment is scored explicitly (before/after) and
must reach ≥ 2 with layered-depth evidence — a flat background is an
automatic failure for this build.

### v3 BEFORE (scored 4 Dec ~23:20 WIB, full file `../v3-scorecard.md`):
average **1.1/3.0** — 9 of 10 categories fail. Only UI/HUD (2) passes
(themed serif HUD — carried over, not redone).

| Category | v3 | What the rebuild must fix |
| --- | --- | --- |
| Art direction | 1 | theme drives forms/materials/UI/world/feedback, not just colours |
| Hero / player | 1 | authored Alice: trim/decals, readable face, state cues, run feedback |
| Obstacles / enemies | 1 | role-specific forms + telegraphs (Cat fade-in, soldier march) |
| Rewards / interactables | 1 | readable at distance in motion, clear interaction states |
| World / environment | 1 | layered fg/mg/bg + landmarks; **background carries the scene** |
| Materials / textures | 1 | shared roles, procedural decals/trim/wear; no flat-colour boxes |
| Lighting / render | 1 | key/fill/rim, contact shadows, disciplined fog/bloom; luminance contrast > ~60 (v3: 39–45) |
| VFX / motion | 1 | event-driven VFX: anticipation → impact → aftermath |
| UI / HUD | 2 | keep the themed serif HUD |
| Performance | 1 | **instance the repeats** — v3: 978 draw calls / 895 geometries (~3× the 300 budget); run the official canvas inspector; report rendererInfo |

Automatic failures standing on v3 (all must be cleared): fog/bloom
standing in for missing geometry (everything past ~50 m was white haze);
no renderer diagnostics after graphics work; mid/far distance empty fog
wash. Background evidence: v3 has NO background — white void, flat
ceiling plane, no sky, no silhouette, no second depth layer, nothing
alive. The rebuild's background must read as a place with the player
removed.

## Build plan (guizang 8-stage flow)

| Stage | Output | Check |
| --- | --- | --- |
| 0 Research + brief | this file + v3 scorecard | brief read, scorecard filed |
| 1 Render base | sky, fog, lighting rig, ground, bloom | screenshot: bright, layered |
| 2 World | hedges, roses, arches, croquet, trees, castle, clouds, petals | screenshot: background carries the scene |
| 3 Characters + motion | Alice (locomotion eval) + Rabbit + Cat + soldiers | `?show=char` poses differ, footsteps fire |
| 4 Gameplay | economy, collisions, win/lose, HUD | playtest functional checks pass |
| 5 Polish + VFX | pickup rings, hit feedback, gate sparkles, petals | motion evidence |
| 6 UI + audio | title/end screens, HUD, WebAudio waltz + SFX | audio triggers verified |
| 7 QA + ship | playtest 3/3 wins, real playthrough, Vercel live | live HTTP 200 + plays |

Per-stage verification checklists live in `artifacts/game-progress.md`.
Debug hooks: `window.__GARDEN` (state/start/warp/score/setSize/forceCat/
collectNearest/rendererInfo/sceneInfo), URL params `?auto=1 ?fx=0
?speed=N ?god=1 ?show=char`.

## Standing rules

- NO PAID APIs (Toni, standing): never call Tripo, ElevenLabs, Gemini
  image API, Suno, or any paid service; never probe for or use a paid API
  key. Free/procedural paths only.
- TEST-BEFORE-REPORT: test first, report only when perfect. Real
  playthrough, not just automated tests + screenshots.
- VIDEO RULE: demo video (only when perfect) shows REAL MOTION footage of
  the game being played, never static images with zoom. Narration explains
  what is on screen in short human sentences.
- NO upload to YouTube, NO submit to Meshy or any campaign. Demo video is
  shown to Toni first by the parent.
- Old repo `alice-hole` + v3 live site are untouched.
