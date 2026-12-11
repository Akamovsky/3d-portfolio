# 01 — Project Overview

> ⚠️ MANDATORY: This file must be updated whenever the codebase changes in ways
> that affect it (stack, commands, structure, datasets, config values). Update
> the "Last verified" line below in the same commit as the change. See README.md.

Last verified: 2026-12-11 (typecheck zeroed; sampled footsteps; on-hold 2–6 fixes; dead-code cleanup).

## What it is

A first-person 3D portfolio walkthrough: the visitor walks through a dark
corridor with a flashlight, passes a window gallery, opens a proximity hall
door, and enters a bright archive room where a laser pointer replaces the
flashlight. Six wooden archive crates (one per project) line the west wall;
aiming the laser at a crate lifts it slightly and brightens its label; clicking
/ pressing E opens a reader panel with the project's description.

Project root: `/mnt/514D38400E9B9714/General folder/programming/3d portfolio`
**The path contains spaces — quote it in every shell command.**

## Experience flow (spatial)

1. Spawn behind a desk in a dark corridor (flashlight ON, starts on).
2. Walk down the corridor; neon arrows guide the way; paper on the desk is
   inspectable (E) with a warm reading light.
3. Window gallery along the corridor (tech-stack windows with title textures).
4. Hall door opens on proximity (pivot animation).
5. Bright archive room: crossing `room.roomEnterX` swaps flashlight → laser
   pointer (strict XOR, staged animations both directions).
6. Crates along the room's west wall; laser hover = lift + label glow;
   click/E = reader panel (BoxReader.vue).

On touch devices (coarse pointer + no hover) the same walkthrough runs
with touch controls in **landscape only**: analog joystick + drag-to-look
+ contextual buttons (TouchControls.vue); portrait shows a rotate gate.
Desktop pointer-lock/keyboard flow is unchanged.

## Tech stack

- Nuxt 4 SPA (`ssr: false`), Vue 3, TypeScript, Pinia stores
- Three.js 0.185.1 (WebGL), postprocessing composer (bloom + tone mapping)
- GLB models (meshopt-compressed; DRACO loader also wired), procedural canvas textures
- Vitest + jsdom unit tests; nitro server output for production
- Node 24 on the dev machine (Manjaro Linux). No remote git repo configured.

## Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Dev server (port 3000) |
| `npm run build` | Production build → `.output/` (does NOT typecheck) |
| `npm run preview` | Preview the build |
| `PORT=3111 node .output/server/index.mjs` | Serve build on 3111 (used for headless verification) |
| `npm test` | Vitest unit suite (289 tests / 35 files at last verify) |
| `npx nuxi typecheck` | Real type gate (49 pre-existing errors — see doc 03) |

**Nitro caches the asset manifest at startup: RESTART the server after every
rebuild**, otherwise new hashed entry JS 404s (page loads with empty body, no
console error).

## Directory map

```
app/
  app.vue                     # root
  components/three/           # ThreeCanvas.vue (canvas host) + HUD:
                              #   HudControls, InteractionPrompt, SceneStatus,
                              #   BoxHint, BoxReader, TouchControls
  composables/
    useThreeScene.ts          # orchestrator: init + tick + dispose (THE wiring point)
    usePlayerControls.ts      # keyboard/mouse/pointer-lock + shared touch actions
    useTouchMode.ts           # reactive touch-only / portrait detection
  stores/                     # Pinia: flashlightState, boxReader, interactionState,
                              #   neonState, rendererState, deviceState, socialLinkState
  config/
    three/                    # ALL tunables: camera, constants, environment,
                              #   flashlight, lighting, player, postprocessing,
                              #   renderer, scene, types, index
    content/                  # datasets: projects, windows, techStack, about
  utils/
    audio/sfx.ts              # WebAudio blips (flashlight click etc.)
    input/moveInput.ts        # key state + analog touch axes → move vector
    input/touchControls.ts    # pure joystick shaping + device/orientation checks
    three/
      createRenderer/Scene/Camera/Composer/Lights/DracoLoader.ts
      collision.ts, interaction.ts, math.ts
      player/                 # createPlayer, body, look, flashlight, createLaserPointer
      objects/                # createRoom, createStageEnvironment (bake+stream),
                              #   createWindows, windowLayout, createHallDoor,
                              #   createRoomBoxes (crates), createDesk, createPaper,
                              #   createNeon, createPictureFrames, createStarfield,
                              #   createInspectionLight, texture generators
tests/unit/                   # vitest suites mirroring app structure (35 files)
public/
  models/                     # flashlight.glb, laser_pointer.glb, wood_table.glb
  textures/                   # ground.jpeg, roof.jpeg, wall.jpeg
  sounds/footsteps/           # CC0 wood step samples (Kenney Impact Sounds)
scripts/                      # build-time helpers
agent-handoff/                # THIS folder
```

## Content datasets (app/config/content/)

- `projects.config.ts` — `ProjectItem { id, title, lines: string[], accentColor }`.
  6 entries: AURORA DASH, LEDGERLITE, POSTMORTEM.IO, KILNWATCH, WAYFARER,
  TINY TERRAIN. One crate per entry; adding an entry grows the room's crate row.
  `lines` feed the reader panel; `accentColor` is used by BoxReader.vue
  (`--accent` CSS var) and currently by crate labels/hover (the crate usage is
  slated for removal — see doc 05).
- `socialLinks.config.ts` — wall plaques above the crates:
  `SocialLinkItem { id, label, url, enabled }` (Telegram / GitHub / LinkedIn).
  `enabled: false` removes the plaque completely — 3D rig, hover hint and the
  click path all read `enabledSocialLinks()`, so display is controlled purely
  from data. Telegram/LinkedIn URLs are placeholders — fill in real profiles.
- `windows.config.ts` — gallery window entries (title, content, accentColor).
- `techStack.config.ts` — tech poster items (accentColor optional).
- `about.config.ts` — about-panel text.

## Key config values (app/config/three/)

- `player.config.ts`: eyeHeight 1.65, walkSpeed 1.4, sprintSpeed 5.2,
  acceleration 12, lookSensitivity 0.0021 (yaw -= movementX * 0.0021),
  pitchLimitDeg 85, playerRadius 0.35, interactKey 'KeyE', bobbing 5.8 Hz;
  touch: lookSensitivity 0.0042 rad/px drag, deadzone 0.12, maxPixelRatio 2
  (the joystick alone never sprints — full tilt is walk speed; the RUN
  toggle sprints).
- `flashlight.config.ts`: color 0xffd9a3, intensity 7, distance 30, angle 27°,
  penumbra 0.65, decay 2, brightness 0.35–2 step 0.15 (start 1), startsOn true,
  castShadow true (512² map, normalBias 0.001), handOffset (0.24, -0.2, -0.45).
- `environment.config.ts`: corridor room 4 × 18.6667 × 3.2 (w×d×h),
  wallThickness 0.2; desk at (0, 6.6); paper at (0, 0.782, 6.58) with
  interactionRange 2.2 / aimTolerance 14°; spawn (0, 8.2) yaw 5° pitch -23°;
  two neon arrows at (1.982, 1.6, 3.6) and (-2.8, 1.6, -9.3153).
- Laser hand offset = flashlight handOffset + (-0.06, -0.36, +0.04)
  = (0.18, -0.56, -0.41) — set in useThreeScene.ts init.
- Crate geometry constants live in `createRoomBoxes.ts` (not config):
  CRATE_W 0.56, CRATE_H 0.44, CRATE_D 0.56, GAP 0.14, HOVER_LIFT 0.06,
  LABEL_BASE 0.32, LABEL_HOVER 1.15, rowX = bounds.xWest + 0.62.