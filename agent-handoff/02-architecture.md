# 02 — Architecture & Conventions

> ⚠️ MANDATORY: This file must be updated whenever the codebase changes in ways
> that affect it (new systems, changed wiring, new conventions, renamed files).
> Update the "Last verified" line in the same commit as the change. See README.md.

Last verified: 2026-12-11 (touch walk/sprint split, minimal touch HUD, fullscreen + auto-fullscreen on rotate, ACT dedup, touch pixel ratio, brightness slider, unified HudTag prompts, sampled footsteps, typecheck zeroed, tick helpers/reader/bake/info fixes, dead-code cleanup).

## Entry chain

`app.vue` → `components/three/ThreeCanvas.vue` (hosts the WebGL canvas + HUD
overlays) → `composables/useThreeScene.ts` (creates renderer/scene/camera/
composer/lights/environment/player rigs; owns the frame tick and disposal) +
`composables/usePlayerControls.ts` (input; also returns the shared action
surface the touch layer calls). Pinia stores bridge 3D state ↔ Vue
HUD (flashlightState, boxReader, interactionState, neonState, rendererState,
deviceState, socialLinkState).

## The tick (useThreeScene.ts) — the single wiring point

Per frame, roughly in order:
1. Player movement/look/collision (`createPlayer` + `body.ts` + `collision.ts`).
2. Flashlight brightness from store; `flashlight.update(enabled ? 'on':'off', …)`.
3. **Device XOR swap**: `insideRoom = player.body.x < environment.room.roomEnterX`.
   On boundary crossing (edge-triggered, plays click SFX):
   - entering: `flashlight.unmount()` + `laser.setEquipped(true)`
   - exiting: `laser.setEquipped(false)` + `flashlight.scheduleMount(camera, 1.6)`
     (delay > laser's full settle time, so the devices never overlap)
   - `flashlight.setHolstered(insideRoom)` every frame.
4. `const aim = laser.update(dt, camera, laserTargets)` — returns the hovered
   crate index AND social-plaque index (either or both null) from the beam's
   raycast.
5. Hover stores + 3D feedback:
   `setBoxHovered(aim?.boxIndex)` + `roomBoxes.setHovered/update(dt)`;
   `setSocialLinkHovered(aim?.socialIndex)` + `socialSigns.setHovered/update(dt)`
   (label glow). Both DOM hints (BoxHint / SocialHint) read the stores.
6. Interaction (E / click; touch ACT/LIGHT/−/+ replay the same handlers) →
   paper inspection, crate reader, or a social-plaque click
   (`window.open(url, '_blank', 'noopener,noreferrer')`).
7. Composer render (bloom on emissives, then tone-map to sRGB).

Pure tick branches live in `utils/three/tickDecisions.ts` (swap click,
shadow re-bake, window zone, gallery trigger) with truth-table tests in
`tests/unit/scene/tickDecisions.test.ts`; the tick calls them inline —
keep it that way instead of re-inlining the logic.

**Convention that causes silent bugs:** rig-level unit tests drive rigs
directly and hand-mimic the tick; they do NOT catch missing call sites in
`useThreeScene.tick`. When a feature "tests green but does nothing in app",
grep the tick for the rig's update/setters FIRST. (This exact bug class was
fixed in dd71bbb: crate hover was never wired.)

## Static bake & the `userData.dynamic` convention

`createStageEnvironment` bakes static geometry: it sets
`matrixAutoUpdate = false` on static objects (and freezes their world matrices)
to save per-frame matrix work, and streams/dedupes where possible.

**Anything that MOVES must set `userData.dynamic = true`** or the bake freezes
it. Current compliers: hall-door pivot, TV cart, paper, crate groups.
Caveat: the bake skips the flagged object but STILL freezes its CHILDREN
unless they carry the flag too — crate meshes (body/lid/posts/plate/label)
now do, so their raycast matrices track the 6 cm hover lift.

**Shadow-map policy (same trap, different mechanism):** the bright-room lamp
is a point light with a CUBE shadow map and `shadow.autoUpdate = false` (baked
once at load). Its re-bake is THE most expensive frame in the scene (six depth
passes over every caster), so it fires on a budget:
- **Door swing / crate lift: re-bake EVERY frame while a caster moves**, plus
  one exact bake when it settles. The 15 Hz throttle (≈7 bakes per swing) left
  the leaf's self-shadow alternating between stale and fresh poses — visibly
  hatched/striped across the door. Idle frames bake nothing. Trade-off: this is
  the heavy path that caused the old door-approach FPS drop; visual correctness
  won (user decision, 2026-11-24).
- **Section visibility flips do NOT re-bake** (visibility doesn't move a
  caster; the room's casters were always in the map). Baking at the door
  trigger was a guaranteed stall in the exact frame the door opened.
- Caster range: shadow camera `far = 8` (~the room's diagonal from the lamp),
  so the corridor behind the doorway wall never enters the six cube passes.

**Flashlight shadow:** the spot's map is 1024² (raised from 512² — the desk,
door and paper contact shadows were unreadably coarse on the dark floor), the
cone is 33° (was 27° — the narrow pool cramped the desk's shadow), and the
biases are bias −0.0002 / normalBias 0.0004 (tight contact; the old 1 mm
normalBias detached small shadows into mini-blobs).
It re-renders every frame by design (the light rides the camera).

**Streaming warm-up:** `init()` renders two throwaway frames with ALL sections
shown (doorway view + inside-room view) while the loading overlay is up, so
shader compiles and texture uploads happen at load, not at the first door
reveal. The ROOM and HALL1DEEP (desk/paper) sections use `keepResident: true`
(hide = visibility only, no GPU dispose) — both are looked at with no warning
and must never pay a synchronous re-upload in front of the player.

## Flashlight rig (player/flashlight.ts)

- Spotlight `lightGroup` is added to the camera ONCE at init and never
  unmounted (only intensity toggles); device meshes mount/unmount via the rig.
- `scheduleMount(camera, delay)` stages the re-mount after the laser settles.
- Brightness steps via store (0.35–2); lens emissive blooms in the composer.
- **Input gating**: while the laser is equipped the flashlight is holstered, so
  its toggles are dead — empty-space left-clicks and F are ignored
  (`flashlightInHand()` in usePlayerControls.ts). Otherwise a click in the
  room flipped the invisible flashlight and played its switch sound.

## Laser pointer rig (player/createLaserPointer.ts)

- Viewmodel: `laser_pointer.glb` loaded with GLTFLoader (+meshopt/DRACO),
  normalized: `scale = DEVICE_LENGTH(0.17) / rawLength`, centered by bbox
  center, rotated so the barrel aims down -Z. **All constants must be in
  gltf.scene WORLD space (full node hierarchy), NOT node-local space —
  see doc 04 for the verified measurements and the current mismatch bug.**
- `group` is parented to the camera at the laser hand offset; equip animation
  raises it from EQUIP_DROP 0.34 below over EQUIP_DELAY 0.28 s.
- Aiming per frame: `tipAnchor.getWorldPosition(tip)` → raycast from camera
  through screen center against `laserTargets` (crate meshes + social plaques +
  bright-room shell + corridor shell `environment.room.group` + door leaf) →
  `end` = hit point (or tip + forward * BEAM_RANGE 9) → orient the device so
  its barrel axis points tip→end (lookAt matrix converted to camera-local
  quaternion).
  **The corridor shell must stay in the target list** — without it the beam
  clipped through the wall the hall door is set into (fixed 957677f).
- **Red light emission**: two PointLights ride `beamGroup` (scene space) —
  `laser-impact-light` (0xff2a24, 2.4 intensity, 2.4 m, parked 5 cm off the hit
  point) and `laser-beam-light` (0xff2a24, 0.8, 3.6 m, at the beam's midpoint;
  0.35 when aiming into the void). Both stay in the graph with intensity 0
  while unequipped (no shader recompile on equip). They are why the scene light
  budget is 13 (see light-budget.test).
- **Beam + dot live in WORLD space**: `beamGroup` is added to the scene (not
  the camera) at init; beam mesh spans tip→end, dot sits at the hit. This is
  why the beam stays glued to world targets while the camera moves.
- `update()` returns `{ boxIndex, socialIndex } | null` — crate hover and
  social-plaque hover in one payload (dot enlarges on either).

## Doorway wall band (thin, DOOR_BAND_THICKNESS)

- The wall the hall door is set into is **0.125 m thick** (`DOOR_BAND_THICKNESS`
  in windowLayout.ts = the frame's depth: 0.1 jamb liner + 0.025 room-side
  stop), NOT the room's 0.2 m wall. Its EAST face stays flush with the corridor
  end plane (`layout.westEndX`); the room's north/south walls extend east 2 mm
  INTO the band (overlap, no coplanar butt joint) to seal the corners.
- The door frame's jamb/header/threshold liner spans that full band (inset 2 mm
  per face, so no end face is coplanar with a wall face). The wall thickness and
  the frame depth are the same number; do not thicken the frame to fit a wall.
- **Derived positions** — when the band changes, these MUST follow (all use
  `roomEastFaceX = westEndX − DOOR_BAND_THICKNESS`):
  - `roomEastFaceX`: room baseboard + crown on the doorway wall, and the
    north/south trim runs' east ends.
  - `ENTER_X = roomEastFaceX − 0.4`: the flashlight↔laser swap boundary
    ("0.4 m inside the doorway face").
  - `DOOR_BAND_THICKNESS/2`: door pivot/casing center in createHallDoor.
- **Void seal** (`doorway-void-seal`, `doorway-void-backer` in createRoom):
  dark plates 1.5 mm below floor level covering the wall band ± margins (the
  room floor streams out with its section; these are CORE geometry and hide the
  void through an ajar door). Geometry-rotated, not mesh-rotated, so the
  floor-probe tests keep finding the real floor; invisible under the loaded
  floor.

## Social plaques (objects/createSocialSigns.ts)

- **Data-driven**: `app/config/content/socialLinks.config.ts` →
  `SocialLinkItem { id, label, url, enabled }`. The rig builds ONE plaque per
  entry in `enabledSocialLinks()` — a disabled entry does not exist in 3D, is
  not raycastable and has no hint/click path. Indexes are positions in the
  ENABLED list; the rig, the hint and the click handler all key off them.
- Placement: west wall of the bright room, above the crate row —
  `x = bounds.xWest + 0.002 + PLATE_T/2` (2 mm off the wall; the old 24 mm
  float read as pasted-on), `y = 2.1`, z centred on the crate row with
  `SIGN_PITCH = 0.95`. Plate 0.62 × 0.30 × 0.012 m with a low-contrast board
  map (grain + lit top edge; metalness 0, roughness 0.85 — no plastic sheen),
  label plane 1 mm proud rotated `y = π/2` so it faces +x. Never coplanar with
  the plate (matches the crate z-fighting rule).
- **Contact shadow (what makes it sit on the wall)**: a 0.78 × 0.46 m plane
  1.2 mm off the wall behind each plate, MeshBasicMaterial + canvas shadow
  (transparent, depthWrite false, downward-biased for the overhead lamp).
  It is NOT in pickTargets.
- Raycast: plate + label both carry `userData.socialIndex`; both are in
  `socialSigns.pickTargets`, which the tick appends to `laserTargets`.
- Hover: label emissive 0.15 → 0.95 (damped λ=10) via `setHovered/update(dt)`.
  The low base keeps the plaque lamp-lit (a higher base glowed like a screen);
  the hover lift is interaction feedback. The DOM `SocialHint.vue` shows
  `LEFT CLICK — VISIT — <label>` in the same
  bottom-8% HUD slot as BoxHint (hidden while a crate reader is open).
- Click (`usePlayerControls.onPointerDown`): after the crate-reader branch,
  `enabledSocialLinks()[social.hovered]` → `window.open(url, '_blank',
  'noopener,noreferrer')` inside the pointerdown gesture. Empty-space clicks
  stay inert in the room (never toggle the holstered flashlight).
- The plaque group is a child of the ROOM streaming section (built in
  `createStageEnvironment`) — it shows/hides with the room and is GPU-resident.
- ⚠️ Telegram/LinkedIn URLs in the config are placeholders — fill them in.

## Crate rig (objects/createRoomBoxes.ts)

- One group per project (`archive-crate-i`, `userData.dynamic = true`),
  positioned along the west wall: x = bounds.xWest + 0.62, z centered run with
  pitch = CRATE_D + CRATE_GAP (0.70).
- Each crate: body mesh, overhanging lid, 4 corner posts, dark backing plate +
  paper label. **Four meshes per crate are raycast targets** (body, lid, plate,
  label — all `userData.boxIndex`): the lid is the visible top, and without it
  the beam stopped on the body's top face 3.4 cm INSIDE the lid and read as
  passing through the crate.
- `update(dt)`: damped `hover01` (λ=9) drives the label emissive (0.32→1.15)
  and the group lift (0→0.06 m). **No body glow, ever**: the crate body is
  plain untinted wood (white multiplier, emissive black, intensity 0) — hover
  feedback is the label glow + lift only.
- Procedural textures: seeded mulberry32 wood grain (512²), label canvas
  512×160 drawing ONLY the project title in a semibold system sans-serif
  (shrink-to-fit, centered), anisotropy 8. No accent bar / archive number.
- Geometry rule (hard-won): **never leave two faces coplanar** — flush lid and
  flush posts caused z-fighting. Lid is embedded 1 mm into the body, posts are
  5 mm proud. Any new trim piece must respect this.

## Touch controls (mobile, landscape only)

- **Detection** — `composables/useTouchMode.ts` + pure helpers in
  `utils/input/touchControls.ts`: touch-only = `(pointer: coarse)` AND
  `(hover: none)`; portrait = height > width. A touchscreen laptop with a
  fine primary pointer + hover stays on the desktop path. Updates live on
  resize / orientationchange / the orientation media query.
- **Layer** — `components/three/TouchControls.vue` (mounted by
  ThreeCanvas, emits `look` / `action`): exactly four on-screen elements —
  a fixed analog joystick (bottom-left) writing `axisX/axisY` into the
  shared move command via `setMoveAxes` (sprint comes only from the RUN
  toggle, never from the stick); drag anywhere else is
  drag-to-look via `lookBy` (`playerConfig.touch.lookSensitivity`); the
  ACT button is contextual (label and handler share one priority in
  `usePlayerControls`: reader open > paper in reach/held > crate > social
  plaque > flashlight toggle) — so there is no separate LIGHT button on
  touch; brightness is one tiny top-left slider (the wheel's touch
  equivalent, shown only with the flashlight in hand, via
  `setFlashlightBrightness`). Labels are
  harmonized word-for-word with the prompts via the pure
  `touchActionLabel()` helper (PICK UP / PUT BACK / VIEW / VISIT), and
  the reader panel has NO close button on touch — ACT labelled CLOSE is
  the single closer there (panel button is desktop-only). RUN is a
  separate toggle button: the joystick alone NEVER sprints (full tilt =
  full walk speed); sprint engages only while RUN is on, including
  mid-stride. The top-right fullscreen button toggles document
  fullscreen where the browser allows it and fails silently where it
  does not (iPhone Safari elements). Rotating back to landscape attempts
  it automatically too (silent no-op without transient activation).
  Render resolution is device-capped
  via `resolvePixelRatio()`: desktop 1x, touch min(dpr, 2) — applied at
  renderer creation and re-applied to renderer+composer on every resize
  (a 1x buffer upscaled to a DPR 2–3 panel reads as blur). Desktop handlers add their
  pointer-lock gates on top of the same internal functions — there is no
  parallel touch logic to drift.
- **No pointer lock on touch**: `onPointerDown` skips `requestPointerLock`
  when `isTouchOnlyDevice()` (and swallows async lock rejections on
  desktop). Movement itself was never lock-gated (the tick always reads
  `moveCommand`), so the joystick works through the existing singleton.
- **Analog in `body.ts`**: keyboard booleans and touch axes SUM then clamp
  to ±1 per axis; the input magnitude scales speed (half tilt = half pace,
  full tilt = full WALK — sprint exists only via Shift / the RUN toggle).
  Boolean-only paths are unchanged (single key = magnitude 1, key diagonal
  clamps to full speed). Joystick shaping (deadzone remap only, no sprint
  field) is the pure
  `joystickVector()` helper.
- **Device mirror**: the tick stamps `stores/deviceState.laserEquipped`
  from `laser.equipped` every frame for HUD rendering (LIGHT button
  visibility). Display-only — `flashlightInHand()` on the rig remains the
  logic authority for gating.
- **Landscape gate**: in portrait the controls unmount and an opaque
  "Rotate your device" overlay covers the screen. It is a SIBLING of the
  fixed touch root, not a child — a fixed element always forms a stacking
  context, which traps a child's z-60 under the HUD prompts (z-20 in the
  container's context; verified by screenshot). Entering portrait resets
  the stick/look trackers so a mid-drag rotation cannot strand input.
- **Responsive HUD**: all three hints render through the one `HudTag`
  shell (identical pill shape, size and slot — callers only pass key +
  body text, so prompts cannot drift apart again). Hints name the
  button's LIVE label on touch (`Tap PICK UP`, `Tap VIEW`, … — the
  shared `useActLabel` computed, so prompt text can never name a button
  that differs from the one on screen). On touch the tag shrinks
  (0.72rem, ~26px tall) and sits just above the bottom edge
  (`bottom: calc(safe-area + 0.9rem)`, squeezed between the controls) —
  a tip, not a mid-screen card; desktop keeps the bottom-8% slot; the
  reader centers with a capped, scrollable panel at z-25 (above the touch
  layer; on touch the panel shifts left of ACT so the CLOSE button stays
  tappable, and the in-panel button is not rendered) and drops the "(E)"
  suffix; the desktop
  mute button and FPS readout are hidden under `(pointer: coarse)` (no PC
  chrome on touch); the loading card is
  `min(30rem, 92vw)`. Viewport meta carries `maximum-scale=1,
  user-scalable=no, viewport-fit=cover`; the container is `100dvh` with
  `touch-action: none`; resize handling listens to the container
  ResizeObserver PLUS window resize/orientationchange/visualViewport
  (mobile URL-bar collapse and rotation can resize without the container
  changing). The old `TouchNotice` desktop gate is removed.

## Other systems (brief)

- `createWindows` + `windowLayout`: gallery windows with per-item title
  textures; the source of most pre-existing typecheck errors (doc 03).
- `createHallDoor`: proximity-triggered pivot door (dynamic-flagged).
- `createPaper` + `createInspectionLight`: desk paper inspection pose + warm
  spot while held; interaction gated by range 2.2 m + aim tolerance 14°. The
  sheet CASTS but does not RECEIVE shadows: it sits 2 mm off the desk, below
  one flashlight shadow-map texel, and self-shadowed into hatched acne stripes
  otherwise.
- Room lamp light gate: intensity and ceiling-panel emissive follow the door —
  up-fade λ=4.5 (lockstep with the swing), down-fade λ=16 with a snap below
  0.02. The faster down-fade kills the light-leak tail through the door's
  2 cm sliver that used to wash the corridor for ~1 s after the leaf shut.
- `sfx.ts` footsteps are SAMPLED first: five CC0 wood-step recordings
  (`public/sounds/footsteps/`, Kenney Impact Sounds, trimmed + globally
  level-matched) picked at random with a never-repeat-the-same rule and
  rate jitter; sprint weight comes from `intensity` (createPlayer plays
  steps at ~1.0 walking / ~1.3 sprinting). The procedural broadband
  synth remains as the pre-load/failure fallback.
- `createNeon`: two arrow signs with faint red glow lights; neonState store.
- `createStarfield`, `createPictureFrames`: corridor dressing.
- `createComposer`: bloom pass + tone mapping; `renderer.info` only shows the
  final pass (calls=1) unless `autoReset=false` (on-hold item 6, doc 05).
- `createDracoLoader`: note three's DRACOLoader exposes `decoderPaths.{js,wasm}`
  (not `decoderPath`).

## Test architecture

- `tests/unit/**` mirrors app structure; vitest + jsdom; alias `~` → `app/`
  via vitest.config.ts. Test files sit OUTSIDE the Nuxt tsconfig, so LSP
  errors about `~` imports in tests are noise, not real.
- jsdom here has NO canvas 2d/WebGL and no usable localStorage: texture
  generators guard `if (ctx)`; rigs use a VITEST proxy mesh; modules reading
  localStorage at load need `vi.hoisted` stubs (pattern: tests/unit/audio/mute.test.ts).
- Rig tests assert both the rig behavior AND the bake/dynamic contract
  (e.g. crateHover.test.ts pins the dynamic flag and the lift).