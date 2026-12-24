# Architecture

This is a Nuxt 4 SPA (`ssr: false`) rendering one continuous first-person 3D
walkthrough with Three.js. The app is split into a data layer (`content/`),
reusable UI/engine helpers, scene modules, and reactive game stores.

## High-level layout

```
content/                     user-editable data + validate.ts + README.md (see content/README.md)
public/content/about/        about portrait pair
public/models/ draco/ textures/ sounds/   runtime assets (referenced by the scene)

app/
  app.vue
  assets/css/glass.css       shared 3D archive-instrument design tokens + HUD grid vars
  components/three/
    ThreeCanvas.vue          mounts canvas, runs useThreeScene + usePlayerControls, composes overlays
    hud/                     HUD chrome + touch controls
      HudTag, HudSettings, HudHelp, HudFullscreen, FullscreenIcon, TouchControls
      touch/                 TouchJoystick, TouchLookSurface, TouchActionCluster,
                             TouchBrightness, TouchFullscreenButton, RotateGate
      hints/                 BoxHint, SocialHint, InteractionPrompt, PaperFirstHint, TvTip
    overlays/                GlassPanel, SceneStatus, LoadingScreen, SceneError, FpsReadout
  composables/
    useThreeScene.ts         rAF loop, timing/FPS sampling, resize, diagnostics, dispose
    usePlayerControls.ts     DOM input wiring (keyboard/mouse pointer lock + touch look drag)
    playerActions.ts         shared click/E/F/ACT action semantics (paper, crates, socials, TV, devices)
    useFullscreen.ts         shared Fullscreen API wrapper (desktop + touch)
    useActLabel.ts           touch ACT label derived from stores (matches HUD hints)
    useTouchMode.ts          coarse-pointer / portrait detection
  config/three/              ENGINE config only: scene, camera, renderer, lighting, player,
                             two quality presets (low optimized / high maximum), ...
  stores/                    reactive state: interaction, flashlight, device, neon, boxReader,
                             socialLinkState, tvState, rendererState, qualityState
  utils/
    audio/
      context.ts             single AudioContext/master gain/noise buffer/mute/unlock hooks
      footsteps.ts           CC0 sampled steps + procedural fallback
      devices.ts neon.ts door.ts ambience.ts
      sfx.ts                 public re-export facade
    input/                   moveInput, touchControls (pure joystick/label math)
    three/
      initStage.ts           staged async scene bootstrap + GPU tier detection + quality init
                             + warm-up renders + applySceneSize(container, quality)
      quality.ts             apply a quality preset (bloom, shadow sizes, flashlight far, both room-lamp maps)
      materialQuality.ts     isLowGraphics(): reads the persisted tier at scene construction
      createTickDriver.ts    per-frame gameplay systems (paper/shadow, device swap, TV, hover,
                             streaming, lamp shadow re-bake, starfield, zone lock)
      tickDecisions.ts       pure per-frame decision helpers (unit-tested)
      createScene/Renderer/Camera/Composer/Lights/DracoLoader, collision, interaction, math
      layout/windowLayout.ts corridor/window layout math (number of windows grows corridor)
      player/                createPlayer, body, look, flashlight, createLaserPointer,
                             laserModel (GLB load/orientation), laserTargets (raycast list)
      textures/              canvas generators + data modules:
                             createPaperTexture + paperTextureDraw + aboutPhotoGlitch,
                             createTechPosterTexture + skillLogos + postgresqlLogoGeometry,
                             crateTextures, projectSheetTexture, cartTextures
      objects/
        stage/               createStageEnvironment (assembly) + stageStreaming
        room/                createRoom (assembly) + textures + walls + windowWall +
                             brightRoomLamp + skirting
        hallDoor/            createHallDoor + doorKit (materials/helpers) + frame + panels + sensors
        windows/             createWindows (orchestrator) + windowFrames + tvContentTexture +
                             staticFrames + titleTexture + tvScreenState + cartRail +
                             createBroadcastCart + constants
        props/               createDesk, createPaper, createNeon, createPictureFrames +
                             createFluorescentFixture, createRoomBoxes, createSocialSigns,
                             createStarfield, createInspectionLight
tests/unit/                  Vitest suite mirroring app structure (jsdom, no WebGL)
docs/                        architecture + verification workflow
```

## Runtime flow

`ThreeCanvas.vue` calls `useThreeScene().init(container, canvas)` on mount:

1. **Bootstrap** (`utils/three/initStage.ts`): scene constructors read the
   persisted Low/High tier via `isLowGraphics()` and build matching
   material/texture sets → create camera, renderer, composer → resolve the
   preset via `initializeQuality` → stage environment → player + flashlight +
   laser → full-stage laser raycast targets → `applySceneSize` +
   `applyQualityPreset`. Behind the loader (tiny 64×36 internal framebuffer,
   all sections visible) every light-count variant is compiled AND drawn for
   four poses (spawn, doorway, room, gallery) so shader programs and GPU
   pipelines already exist; then both room-lamp cube shadow maps (closed and
   open door) are pre-baked and the real canvas size is restored. Progress is
   reported through `stores/rendererState.loading` (5 stages:
   `LOADING_STAGES`), consumed by the full-page `LoadingScreen`.
2. **Per frame** (`useThreeScene.tick`): sample dt/fps, apply a changed
   preset (rare; Settings persists + reloads for material fidelity), call
   `createTickDriver().tick(ctx, dt, elapsed)`, reset composer info and render
   via `post.render(dt)` — the linear composer chain with bloom/OutputPass.
   **Default High**: maximum fidelity (original PBR/Physical materials, full
   textures, up to 3× DPR, uncapped bloom, 2048²/1024² shadows, 16×
   anisotropy). **Low** (manual): lighter diffuse materials, half-resolution
   wood/contact textures, 2× DPR cap, 640×360 bloom, throttled/far-22
   flashlight shadows. Switching quality persists and reloads the scene.
   Dark/inactive neon, fluorescent, room-lamp and laser lights are culled
   from the fragment loop; the flashlight shadow pass is skipped while the
   beam is off/zone-locked/holstered.
3. **Tick systems** (`createTickDriver.ts`): paper pose + flashlight shadow
   gate → interactable + paper-first hint → gallery phase activation → neon /
   frames / window series / door / room / streaming update → strict
   flashlight↔laser swap at `room.roomEnterX` → laser raycast + crate/social
   hover → crate open state drives the in-world slide/lid/sheet choreography
   (laser beam suppressed while reading) → room lamp shadow re-bake on moving
   casters → starfield animation → window zone flashlight lock. Pure branch
   decisions live in `tickDecisions.ts`.
4. **Dispose**: cancels rAF, disconnects observers, disposes materials/geometries/
   textures on the scene graph, rigs and renderer, clears the room texture cache.

## Scene systems

- **Streaming** (`objects/stage/stageStreaming.ts`): four sections (`hall1Deep`,
  `hall1Vista`, `hall2`, `room`) that hide their meshes strictly behind
  occlusion and mutate the collision master array in place. Hiding is
  visibility-only: GPU buffers stay resident (uploaded once during the load
  warm-up) so doorway transitions never pay a synchronous re-upload stall.
- **Window gallery** (`objects/windows/*`): layout grows the corridor with the
  number of `content/windows` items. `windowFrames` builds 4 frame borders +
  clear glass + text-only title decal + recessed string-light wire/bulbs per
  window. `createWindows` runs the cart glide, pooled warm glow light and
  delegates screen state (`tvScreenState`) + article texture drawing/scroll
  (`tvContentTexture`) to small modules. `createBroadcastCart` builds the walnut
  plinth/casters + CRT monitor on its swivel pedestal.
- **Archive room** (`objects/room/*`): `createRoom` assembles floor/ceilings,
  doorway void seal, walls (`walls.ts`), streaming window-wall bands/piers
  (`windowWall.ts`), bright room shell, lamp (`brightRoomLamp.ts`: door-gated
  fade + random flicker + crackle; two paired PointLights carry pre-baked
  closed-door/open-door cube shadow maps that swap with the door, so no cube
  shadow is ever re-rendered at runtime) and trim (`skirting.ts`). Crate
  row/count comes from `content/projects`; each crate is a hollow open-top
  body + dark interior liner + overhanging lid group (`createRoomBoxes.ts`).
  Its `setOpen`/`update` choreography slides the selected crate forward,
  arcs its lid onto the floor beside it, and raises/tilts a dossier sheet
  whose localized canvas (`textures/projectSheetTexture.ts`) carries the
  title, full description, stack chips and link. Crate meshes stay out of the
  pre-baked lamp shadow cubes and use a grounded contact-shadow decal that
  follows the slide. Social plaques come from enabled `content/social`.
- **Hall door** (`objects/hallDoor/*`): 4 m sensor sliding smoked-glass door;
  `doorKit` owns materials/reflection env/helpers, `frame` static frame + fixed
  panes, `panels` the two sliding leaves, `sensors` ceiling pods; uniform-time
  hysteresis sensor in `createHallDoor`.
- **Skills wall** (`objects/props/createPictureFrames.ts` +
  `createFluorescentFixture.ts`): poster grid from `content/skills` + overhead
  fluorescent fixture whose state machine turns on in gallery phase.
- **Paper/About** (`props/createPaper.ts` + `textures/createPaperTexture.ts` +
  `textures/paperTextureDraw.ts` + `textures/aboutPhotoGlitch.ts`): sheet born
  in the `hall1Deep` streaming section, attaches to the camera while held,
  settles with exact rest-pose snap, redraws its canvas when the portrait mood
  flips on the deterministic scare schedule (`aboutPhotoGlitch.ts`).
- **Player/devices**: `player/createPlayer.ts` body/look/movement with sampled
  CC0 footsteps via `audio/footsteps.ts`; flashlight rig with manual shadow-map
  updates driven by `flashlightShadowRebake` (time-throttled per quality tier;
  the spotlight stays in the light list at intensity 0 when off so toggling
  never recompiles shaders); laser pointer viewmodel
  (`laserModel.ts` loads/orients the meshopt GLB, `createLaserPointer.ts` owns
  beam/dot/one red point light/aim). `laserTargets.ts` collects every solid stage mesh
  (skipping clear films/decals and the held paper) so the beam always lands on
  visible geometry within its 28 m range.

## UI & HUD

All floating UI shares the archive-instrument 3D tokens from
`assets/css/glass.css` (`--glass-bg`, `--glass-border`, `--glass-shadow`,
`--glass-disc-bg`, `--ui-amber`, `--hud-edge-*`, `--hud-btn-size`). The 2D
layer is styled to belong inside the walkthrough with CSS only: tilted
perspective glass slabs, hard extruded lower edges, brass keycap labels and
buttons, convex domed disc controls, recessed input wells and receding
perspective floor grids behind onboarding/loading/rotate gates. Low mode
keeps every bevel/depth layer but swaps translucent glass for the opaque
gradient stock and drops `backdrop-filter` for 60 FPS. `GlassPanel.vue` is the
single popup shell (settings, help) with compact coarse-pointer sizing.
Top-right corner discs run settings (gear, left) → help (`?`) → fullscreen
(far right).
`HudSettings.vue` hosts the two-mode quality selector (Low optimized / High
original default, backed by `config/three/quality.config.ts` +
`stores/qualityState.ts`; changing it reloads the scene) and the sound toggle
moved there from Help. Hints are `HudTag` variants (`BoxHint`,
`SocialHint`, `InteractionPrompt`, `PaperFirstHint`, `TvTip`). On touch,
`TvTip` becomes a compact bottom pill with `↑`/`↓` scroll buttons and a
`Visit ↗` link button. Crate projects are read in-world, not in a DOM panel:
`createRoomBoxes` slides the selected crate forward, lays its lid aside and
raises the dossier sheet; `BoxHint` keeps only a quiet top `E · CLICK` close
hint on desktop and a compact top `Visit project ↗` pill on touch, with
pointer lock kept captured. `Enter` opens the active project link. The
proximity zone label hides while reading. Touch controls live in
`components/three/hud/touch/` split from the orchestrator
`TouchControls.vue`. `SceneStatus.vue` composes `LoadingScreen`, `SceneError`
and `FpsReadout`.

## Content pipeline

`content/*.ts` are plain typed config modules imported via the root alias
`~~/content/...`. There is no Nuxt Content module and no runtime schema
dependency: `content/validate.ts` performs structural validation (errors) and
soft readability/fit warnings; `npm run content:check` runs it through Vitest.
The engine config barrel (`app/config/three/index.ts`) deliberately does not
re-export content data, keeping user data separate from renderer config.

## Testing & verification

`tests/unit/**` (Vitest + jsdom) covers pure math, stores, scene rigs
constructed with null-guarded canvas calls, and regression tests for content
validation, camera/TV cart, lighting budget, streaming, door hysteresis,
laser impact, audio mute/footsteps, and touch/pointer controls. See
[`verification.md`](verification.md) for the gate checklist and headless QA
workflow.
