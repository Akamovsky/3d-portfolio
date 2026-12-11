# 05 — Pending Work (ACTIVE tasks + ON-HOLD audit items)

> ⚠️ MANDATORY: This file must be updated whenever the codebase changes:
> mark completed items DONE with the commit hash, add newly discovered work,
> and keep statuses honest. Any agent finishing an item MUST update this file
> in the same commit. See README.md.

Last verified: 2026-12-11 (dead-code cleanup; on-hold items 2–6 fixed; typecheck debt zeroed; sampled footsteps).

## DONE — dead-code cleanup (unused files/exports/duplicates) (this commit, 2026-12-11)

- **User follow-up**: after the on-hold items, hunt anything unused
  (files/functions/variables/folders, test leftovers) and anything
  duplicated doing the same job — carefully, without breaking the app.
- **Method**: export-reference census over app+tests (word-boundary
  counts excluding the defining file), file-reference scan, duplicate
  export-name scan, `vue-tsc --noUnusedLocals --noUnusedParameters`
  sweep (clean), tracked-junk scan (none), TODO/console scan.
- **Deleted**: `createFloorTexture.ts` (zero references anywhere — the
  floor uses the ground texture asset) and the unused barrels
  `app/utils/three/index.ts` + `app/utils/three/objects/index.ts`
  (no import of either path anywhere; the duplicate-name list was
  entirely these re-exports — `config/three/index.ts` IS used by
  rendererState and stays). Deleted zero-reference `resetDeviceState`.
- **Unexported (kept, now file-local)**: 37 symbols with zero external
  references — config sub-interfaces in `types.ts` (16), rig/store
  internal types (FluorescentRig, FrameInstance, LaserAimResult,
  NeonState, PaperPose, PaperTexture, ProjectItem, RendererStatus,
  RoomBoxCrate, ScreenState, SocialSign, StageSection(s), TouchMode,
  TouchConfig, NeonNoiseSeed/Options, JoystickVector, ViewportSize,
  AboutContentConfig), constants BASE_CORRIDOR_LENGTH /
  CORRIDOR_EXTENSION_FACTOR, and `drawTechPoster` (internal to its
  texture module). All verified zero-ref by census before touching.
- **Deduped**: `resumeAudio` collapsed (getAudioContext already resumes
  internally — the second suspended-check was dead logic).
- **Kept deliberately**: `__THREE_GAME_DIAGNOSTICS__` hook (doc 06
  verification + any future Playwright smoke depend on it), GLB-failure
  `console.warn`s (real diagnostics), social-link TODO URLs (user's
  profiles to fill), test-only reset/setter store helpers that tests
  do reference, empty untracked local dirs (not in git).
- **Verification**: typecheck still 0, `vue-tsc --noUnused*` clean,
  full suite + production build green (barrel/auto-import safety net),
  browser walkthrough on :3000 unchanged.

## DONE — on-hold items 2–6 (tick helpers, placeholders, reader UX, bake children, renderer.info) (commit `bbe4b64`, 2026-12-11)

- **Item 2 (tick untested)**: pure branches extracted to
  `utils/three/tickDecisions.ts` (swap click, shadow re-bake incl. settle
  edges, window zone, gallery trigger) + truth-table tests
  (`tests/unit/scene/tickDecisions.test.ts`); tick calls them inline —
  single grep-verifiable call sites, no behavior change.
- **Item 3 (placeholder tests)**: both `void beam` stubs in
  `laserRoom.test.ts` replaced with real assertions — unequipped: all
  beam-group meshes + dot invisible; equipped: both beam layers visible
  with scale.z spanning the tip→hit distance and the dot parked at the
  aim point.
- **Item 4 (reader UX)**: in-panel close button dropped on desktop too
  (it was unreachable under pointer lock; touch already closed via ACT).
  One closer per platform, named by the panel hint: "Press E or click…"
  / "Tap CLOSE…". The earlier empty-space-click fallthrough fix stands.
- **Item 5 (bake freezes crate children)**: every crate child mesh
  (body/lid/posts/plate/label) now carries `userData.dynamic = true`
  alongside the group, so the bake cannot freeze their matrices behind
  the hover lift. Pinned in laserRoom tests (group + children flagged).
- **Item 6 (renderer.info)**: `autoReset=false` at renderer creation +
  one manual `info.reset()` per tick before the composer renders, so
  stats accumulate across all passes instead of only the final one.
- **Verification**: targeted suites green (tickDecisions/laserRoom/
  crateHover/sceneSetup/composer/controls, 44 tests), build green,
  typecheck still 0. Full-suite count and browser spot-checks land
  with the cleanup phase that follows.

## DONE — typecheck debt zeroed (49 → 0 errors) (commit `790b9d4`, 2026-12-11)

- **On-hold item 1 closed**: `npx nuxi typecheck` is now clean.
  - 9 × `process` refs (test-env detection in createDesk/flashlight/
    createLaserPointer) → one shared `isTestEnv` in `math.ts`
    (`import.meta.env.MODE === 'test'`; no @types/node needed in the
    browser bundle, and the three duplicated expressions collapsed).
  - 29 × createWindows strict-indexed-access → runtime-equivalent guards
    (`?? 0` / `?? null` / `continue` on undefined centers, points,
    windowGlow/windows entries; `nearestX` hoisted for the cart/settled
    math; rail/cart/glow first-center via `??`).
  - 11 × strict-null: `sectionBoxes` explicitly typed (kills 7),
    guarded wallMeshes[3] UV patch, pier-center guard, starfield
    uTime guard.
- **Verification**: typecheck 0 errors (was 49), targeted suites green
  (windows/streaming/grounding/flashlight/laser/player/sceneSetup),
  behavior unchanged (guards only fire on values the loops already
  guarantee; the one new error they introduced in sampled footsteps —
  indexed buffer — was caught and fixed in-gate).

## DONE — sampled footsteps (real CC0 recordings) (commit `b58a1e4`, 2026-12-11)

- **User feedback**: the procedural redesign (bandpass sole layer) still
  sounded like hammering. User approved replacing the sound entirely
  (web research/copying explicitly allowed) and committing once it
  sounded like actual human steps, walk and sprint alike.
- **Fix**: five real wood-footstep recordings from Kenney's Impact
  Sounds pack (CC0), decoded/trimmed/level-matched as mono 22050 Hz
  wavs in `public/sounds/footsteps/` (license note alongside). The
  engine lazy-loads them via `decodeAudioData` on first context
  creation; playback picks randomly with a never-repeat-the-same rule,
  rate jitter, and sprint rate/gain lift via the existing intensity
  (createPlayer: ~1.0 walk / ~1.3 sprint). The previous procedural
  synth (broadband redesign from the uncommitted round) remains only
  as the pre-load/failure fallback, so steps work before/without the
  samples. Supersedes the `554a066` bandpass design, which stays in
  history as the fallback's predecessor.
- **Verification**: 285/285 tests / 34 files (+2 sampled-path tests over
  the fake graph: random no-repeat picking from injected buffers,
  sprint gain > walking gain; fallback spectrum tests retained),
  build green, typecheck at the 49 baseline (one new indexed-access
  error found and fixed in-gate). Samples serve `200 audio/wav` on
  :3000; browser touch walk clean, zero console errors. Final
  listen/approval was the user's on-device check before this commit.

## DONE — footstep audibility on small speakers (commit `554a066`, 2026-12-11)

- **User report**: footsteps don't reach the ear at all (on the phone).
  Root cause was spectral, not routing: every footstep layer sat below
  ~135 Hz (sine thump 74→38 Hz through a 92 Hz lowpass, sub 50→26 Hz,
  friction noise lowpassed at 120 Hz). Phone/laptop speakers reproduce
  almost nothing there, so the step was silent on-device while the
  flashlight click (2.2–2.9 kHz) worked fine.
- **Fix**: added a mid-band sole slap — bandpass-filtered noise struck
  at 640 Hz (left) / 760 Hz (right), peak gain 0.22, 4 ms attack — and
  widened/raised the friction noise (320/360 Hz lowpass, peak 0.1);
  thump resonance lifted (184/200 Hz, peak 0.34) and the inaudible sub
  layer trimmed (0.18 → 0.1) for headroom. Low layers kept for
  headphones/full-range speakers.
- **Verification**: 282/282 tests / 34 files (+3 in new
  `tests/unit/audio/footstep.test.ts`: fake AudioContext records the
  real graph — bandpass layer in 300–2000 Hz with ≥0.15 peak, L/R
  centers differ, low thump layers retained), build green. Browser
  walk on :3000 (touch joystick) moved with zero console/page errors.
  Audibility itself is by construction (band energy now sits where
  small speakers respond); the fake-context test pins it permanently.

## DONE — unified HudTag prompts (small/low on touch) + auto-fullscreen on rotate (commit `5c6687e`, 2026-12-11)

- **User feedback**: the guide tags looked different in every area (they
  were three hand-styled components), were huge on mobile and landed
  mid-screen; make them one simple shape, smaller and lower. Also:
  entering fullscreen automatically when the player rotates to landscape
  is better.
- **Fix**: one shared `HudTag.vue` shell (pill, key+body slots) now
  renders the paper, crate and social hints — identical shape/size/slot
  everywhere; per-component prompt CSS deleted. On touch it shrinks
  (0.72rem, ~26px) and sits 0.9rem above the bottom edge between the
  controls; desktop keeps its bottom-8% slot. Rotating back to
  landscape attempts `requestFullscreen` automatically (silent no-op
  where the browser requires a tap's transient activation — the
  fullscreen button remains the reliable path).
- **Verification**: 279/279 tests / 33 files (unchanged count — SFC
  shell, no new unit surface), build green. Headless Chrome touch
  (844×390): prompt measured 25.8px tall with a 14.4px bottom gap
  (was ~130px up-screen), unified `.hud-tag` class, "Tap PICK UP"
  text; portrait → landscape flip entered fullscreen with controls
  intact and no errors; desktop prompt measured at the 8% slot
  (57.6px gap at 720p) with "Press E". Screenshot inspected.

## DONE — tiny brightness slider + prompts name the real button (commit `7483b97`, 2026-12-11)

- **User feedback**: flashlight brightness must be adjustable on touch
  (one tiny control); prompts said "press action" while no button is
  named ACT — button and message must agree.
- **Fix**: one tiny top-left slider pill (sun icon + native range,
  `touch-brightness`), rendered only while the flashlight is in hand,
  driving the new clamped `setFlashlightBrightness()` store setter.
  Prompts moved from hardcoded "Tap ACT" to the button's live label via
  the shared `useActLabel` computed (also now used by TouchControls
  itself): paper prompt reads "Tap PICK UP · the paper" / "Tap PUT BACK
  · the paper"; crate/plaque hints read "Tap VIEW"/"Tap VISIT" followed
  by the bare title/label (verb lives in the key span only, no
  duplication). Desktop wording ("Press E", "LEFT CLICK — VIEW") kept.
- **Verification**: 279/279 tests / 33 files (+1 setter bounds test),
  build green. Headless Chrome touch: slider sets `state.brightness`
  1 → 1.8 → 0.5; ACT/prompt pairs matched at spawn and while held; no
  "Tap ACT" text remains in the DOM; desktop has no slider and still
  says "Press E". Zero console errors. Screenshot inspected (tiny pill
  top-left, otherwise the minimal four controls).

## DONE — touch render resolution (pixel ratio cap 2) (commit `82d3c83`, 2026-12-11)

- **User report**: on the phone the project looked very low quality —
  nothing was readable. Cause: the render pixel-ratio cap was the
  desktop 1x for every device, so on DPR 2–3 phone panels a CSS-sized
  framebuffer was upscaled (labels/paper mush).
- **Fix**: `resolvePixelRatio()` in `touchControls.ts` — desktop keeps
  `rendererConfig.maxPixelRatio` (1), touch uses
  `playerConfig.touch.maxPixelRatio` (2). Applied in `createRenderer`
  (before composer creation, so the composer inherits it) and
  re-applied to renderer+composer on every `handleResize` (rig gained
  `setPixelRatio`). Full 3x stays unused: at DPR 3 the extra fill-rate
  through the bloom chain buys little over 2x downscaled by the panel.
- **Verification**: 278/278 tests / 33 files (+2 resolvePixelRatio
  contract tests), build green. Headless Chrome at DPR 3 (844×390
  touch): canvas buffer 1688×780 = 2.0× CSS (was 1.0×); desktop
  context stays 1.0×; screenshot inspected (desk grain/paper edges
  crisp); zero console errors.

## DONE — ACT duplicate removal + wording harmonization (commit `5d77c7d`, 2026-12-11)

- **User feedback**: ACT and the reader's "Put it back" button duplicated
  each other on touch, and ACT labels (TAKE/OPEN) clashed with prompt
  wording. Replace one, align the texts, remove/disable when unneeded.
- **Fix**: the reader panel button is now desktop-only
  (`v-if="!touchOnly"`); on touch ACT labelled CLOSE is the single
  closer, and the coarse reader panel shifts left clear of ACT so it
  stays tappable while open. ACT labels moved to a pure tested helper
  (`touchActionLabel` in `utils/input/touchControls.ts`) mirroring the
  prompts word-for-word: PICK UP ↔ "pick up", PUT BACK ↔ "put back",
  VIEW ↔ "VIEW —", VISIT ↔ "VISIT —", CLOSE, LIGHT, ACT.
- **Verification**: 276/276 tests / 33 files (+4 label-priority tests),
  build green. Headless Chrome touch at spawn: ACT = PICK UP beside
  prompt "Tap ACT pick up"; tap → paper held, ACT = PUT BACK beside
  "Tap ACT put back"; tap again → onDesk, ACT = PICK UP. Zero console
  errors. Reader-button absence on touch is by the `v-if` (panel does
  not render it); desktop panel button unchanged.

## DONE — walk/sprint split, minimal touch HUD, fullscreen (commit `51b3bcc`, 2026-12-11)

- **User feedback on `a2107cf`**: full-tilt joystick = running (wrong —
  walking and running must be separate), pointless buttons on screen, no
  fullscreen button, PC guide chrome visible on mobile, keep the screen
  uncluttered. Also: serve on port 3000.
- **Fix**: the joystick NEVER sprints (full tilt = walk 1.4 m/s; sprint
  threshold removed from `joystickVector` + config); sprint is the new
  RUN toggle button (applies mid-stride; off by default, reset on
  portrait). Removed from touch: LIGHT pill (ACT's last branch already
  toggles the light), brightness −/%/+ (desktop wheel only), first-run
  help pill. Hidden on touch: desktop Sound button + FPS readout (PC
  chrome). Added top-right fullscreen button (document fullscreen,
  silent no-op where unsupported). Touch screen: joystick / RUN / ACT /
  fullscreen only. `deviceToggleAction`/`brightnessAction` exports
  removed from the shared action surface (F/wheel internal paths kept).
- **Verification**: 272/272 tests / 33 files (full-tilt-is-walk-only
  pinned in touchControls tests), build green. Headless Chrome touch
  (844×390 → served on :3000): minimal testids present, removed ones
  absent, Sound/FPS hidden, RUN aria-pressed flips; full-tilt velocity
  1.34 m/s WITHOUT run vs 4.99 m/s with RUN on (diagnostics
  `player.velocity`); ACT paper pick/put-back; fullscreen actually
  entered; portrait gate hides all four controls; desktop unchanged
  (no touch layer, mute visible); zero console errors. Screenshot
  inspected — screen carries only the four elements + contextual prompt.

## DONE — mobile touch controls, landscape gate, responsive HUD (commit `a2107cf`, 2026-12-10)

- **Origin**: the 2026-11-26 Hermes request ("adapt all desktop features for
  mobile, landscape on mobile, fully responsive") was interrupted after
  read-only exploration — no code had changed. Completed here from scratch
  on top of `d38e284`, following the same handlers the desktop uses.
- **Controls** (`TouchControls.vue`, emitted into the shared actions in
  `usePlayerControls` — one implementation per gesture, no parallel touch
  logic): analog joystick (bottom-left; deadzone remap, push-to-edge
  sprint) writes `axisX/axisY` that `body.ts` sums/clamps with the keys
  and scales speed by magnitude; drag-to-look anywhere else
  (`touch.lookSensitivity` 0.0042 rad/px); contextual ACT button
  (priority reader > paper > crate > social > light, label mirrors the
  handler); LIGHT = F (rendered only with the flashlight in hand,
  gated by `flashlightInHand()`); −/+ = wheel brightness with
  hold-to-repeat (only while the flashlight is in hand and on). No
  pointer lock is requested on touch devices. A first-run hint pill
  fades out once the player has both moved and looked.
- **Landscape gate**: portrait on touch devices shows an opaque
  "Rotate your device" overlay (a sibling of the fixed touch root — see
  doc 02's stacking-context note) and flips live on rotation/resize.
- **Responsive HUD**: device-aware prompt wording ("Tap ACT" /
  "TAP ACT"), the shared hint slot raised clear of the controls on
  coarse pointers, centered capped reader with a tappable close button
  (+ ACT also closes), safe-area insets and 44px targets on
  mute/FPS, `100dvh` + `touch-action: none`, viewport meta
  (`maximum-scale=1, user-scalable=no, viewport-fit=cover`), and
  window/orientation/visualViewport resize listeners beside the
  ResizeObserver. `TouchNotice` (the old "best on desktop" gate) removed.
  The tick stamps the new `deviceState.laserEquipped` mirror for the
  LIGHT button; input gating still reads the rig directly.
- **Verification**: 273/273 tests / 33 files (+22: joystick shaping,
  analog body scaling/clamping, touch actions with no pointer lock,
  touch-mode flip, moveInput contract), build green, typecheck at the
  49 baseline with no new errors. Headless Chrome touch emulation
  (844×390, CDP touch events + diagnostics): joystick forward
  (0, 8.2) → z 7.51; ~380px look drag turned the heading (next push
  +x 1.36 m, dz −0.10 m); LIGHT/ACT flipped `state.flashlight`;
  brightness 1 → 1.15 → 1; portrait gate + live flip; desktop
  1280×720 unchanged (no touch layer); zero console errors.
  Screenshots inspected (a stacking-context bug where the HUD prompt
  painted over the rotate gate was found this way and fixed).

## DONE — thin doorway wall, laser lighting, crate tops, door shadows (commit `d38e284`, 2026-11-25)

- **Wall vs frame direction**: the doorway wall band is now
  `DOOR_BAND_THICKNESS = 0.125 m` (the frame's depth) — the WALL was thinned to
  the frame, not the frame thickened to a 0.2 m wall. Its east face stays flush
  with the corridor end plane; the room's north/south walls extend 2 mm into the
  band and the frame liner spans the band (2 mm inset).
- **Trim + trigger follow the new face**: room baseboard/crown on the doorway
  wall and the north/south trim runs end at `roomEastFaceX`;
  `ENTER_X = roomEastFaceX − 0.4` restores the flashlight↔laser swap boundary
  0.4 m inside the doorway face (it had drifted to 0.475 m).
- **Door shadow hatching**: the room-lamp cube now re-bakes EVERY frame while
  the door swings (15 Hz alternated the leaf's self-shadow between stale/fresh
  poses → stripes). Heavy path; the FPS issue stays parked by the user.
- **Laser red light**: two point lights on the beam group — impact spill
  (0xff2a24, 2.4, 2.4 m) + beam fill (0.8, 3.6 m); intensity 0 when unequipped.
  Light budget raised to 13 with the reason recorded in light-budget.test.
- **Crate tops**: body, lid, label plate and label are all raycast targets
  (4/crate) — the beam stops on the visible lid instead of the body's top face
  3.4 cm inside it, which read as punching through the crate.
- **Void under the door**: CORE `doorway-void-seal` + `doorway-void-backer`
  plates (1.5 mm under floor level) hide the unloaded room through an ajar door.
- **Verification**: 251/251 tests, build green, typecheck 49 baseline.

## DONE — paper acne + light leak after the door shuts (commit `839ca14`, 2026-11-24)

- **Paper hatched/striped artifacts**: the sheet had `receiveShadow = true` and
  lies 2 mm above the desk — thinner than one texel of the flashlight's shadow
  map (1024² over a 33° cone) — so it self-shadowed into acne stripes. It now
  casts but does NOT receive shadows (nothing else can shadow it).
  inspection.test.ts updated to the new contract.
- **Corridor wash after the door closes**: the room lamp faded down at the
  swing rate (λ=4.5, ~1 s tail) AFTER the leaf sealed. The sealed leaf still
  leaves a 2 cm sliver, so the fading lamp kept washing the dark corridor
  through it for a moment. Down-fade is now λ=16 (+ snap below 0.02): the lamp
  is dark ~60-100 ms after the leaf shuts; the up-fade keeps the 4.5 lockstep.
- **Verification**: 251/251 tests, build green, typecheck 49 baseline.

## DONE — plaques look natural on the wall (commit `4528409`, 2026-11-24)

- **Symptom**: the plaques read as artificial — flat UI cards pasted on the
  wall.
- **Cause**: (1) the plate's back face sat 24 mm off the wall with no contact
  shadow, so it floated; (2) the board was a perfectly uniform dark box with
  metalness 0.25 (plastic sheen); (3) the label's emissive base (0.28) made it
  self-lit like a screen regardless of the room lamp.
- **Fix (design unchanged)**: plate seated 2 mm off the wall; a soft canvas
  contact-shadow plane (0.78 × 0.46 m, downward-biased) behind each plaque
  grounds it; board gets a subtle grain + lit-top-edge map with metalness 0 /
  roughness 0.85; label emissive base 0.15 so the lamp lights the text (hover
  still ramps to 0.95).
- **Verification**: suite 251/251 (signs tests unchanged and green), build
  green.

## DONE — data-driven social plaques (commit `f4cb97b` + `32d1571`, 2026-11-24)

- Three plaques (Telegram / GitHub / LinkedIn) on the bright room's WEST wall
  above the crate row. `app/config/content/socialLinks.config.ts` is the single
  source of truth: one `SocialLinkItem { id, label, url, enabled }` per plaque.
  **`enabled: false` removes that plaque entirely** — 3D rig, laser hover and
  the click path all read `enabledSocialLinks()`, so display is data-driven.
- Laser hover: `createLaserPointer.update()` now returns
  `{ boxIndex, socialIndex }`; the hovered plaque's label glows (emissive
  0.28→1.05) and `SocialHint.vue` shows `LEFT CLICK — VISIT — <label>` in the
  same bottom-8% HUD slot as the crate hint.
- Click: `usePlayerControls.onPointerDown` opens
  `enabledSocialLinks()[social.hovered].url` via
  `window.open(url, '_blank', 'noopener,noreferrer')` inside the gesture.
  Empty-space clicks stay inert (never toggle the holstered flashlight).
- Tests: `tests/unit/spatial/socialSigns.test.ts` — toggle removes the plaque
  everywhere, wall placement above the crates, raycast targets carry
  `userData.socialIndex`, hover glow ramp, laser returns `socialIndex`.
  Suite 251/251, build green, typecheck at the 49 baseline.
- ⚠️ Telegram/LinkedIn URLs are placeholders in the config — fill them in.

## DONE — shadow responsiveness + desk shadow (commit `dd6e62a` + `5c38642`, 2026-11-21/24)

- **Symptom**: after the door-FPS fix the room's shadows visibly stepped/lagged
  (the door leaf and the crates), and the desk had no visible shadow.
- **Cause**: (1) the settle-only / 4 Hz re-bake budget was too stingy — the
  shadow only snapped after motion ended; (2) the desk's shadow comes from the
  FLASHLIGHT spot (verified: the room lamp is 29 m away), whose 512² map over
  a 54° cone was too coarse to read on the dark floor, and the desk's section
  (hall1Deep) was disposed and re-uploaded whenever the player walked past
  the bend.
- **Fix**:
  1. Room-lamp cube re-bakes at 15 Hz while the door swings or a crate lifts,
     plus one exact settle bake — ~4x fewer bakes than the old per-frame
     requests, but the shadow tracks the motion instead of jumping.
  2. Flashlight shadow map 512² → 1024² — readable contact shadows for the
     desk, door and paper (this pass is a single 54° cone, cheap).
  3. `hall1Deep` (desk + paper) is `keepResident` — no dispose/re-upload cycle,
     so the desk and its shadow are there the instant you look back.
- **Trade-off**: 15 Hz during a ~0.5 s swing is ~6-8 bakes — far cheaper than
  per-frame but not free; the FPS issue is explicitly parked by the user.
- **Follow-up tuning (same commit series, 2026-11-24)**: the desk-area shadow
  still read as a cramped, detached blob. Flashlight cone 27° → 33° (the
  narrow pool left the desk's silhouette no room to read) and shadow biases
  tightened (bias −0.0002, normalBias 0.0004) so contact shadows hug their
  caster instead of shrinking away from it. shadow-system.test.ts updated to
  allow a small negative bias (still bounded at ≤0.001).
- **Verification**: 245/245 tests, build green, typecheck at the 49 baseline;
  an isolated two-renderer test confirms the desk + flashlight shadow pipeline
  renders (the weak contrast was resolution/beam-falloff, not a dead pipeline).

## DONE — door-approach FPS drop (commit `579a4dc`, 2026-11-21)

- **Symptom**: FPS collapsed to ~25 whenever the player approached/passed the
  door (60 elsewhere).
- **Root cause**: the room lamp's cube-shadow re-bake (six depth passes over
  every caster) was requested on EVERY frame of the door swing (~90 bakes per
  swing in the original design; ~15 with the interim 10 Hz throttle). Each
  bake costs 20-40 ms on a real GPU, so the whole approach ran at bake-frame
  speed — measured: bake frames were the only 200-500 ms outliers in
  long-task traces; ordinary door frames cost ~30% more only.
- **Also found**: (a) the door area paid a cold shader-compile/texture-upload
  stall at the trigger (the door fills the screen exactly then, but the
  warm-up only covered the room view); (b) the section-change handler
  requested an extra bake at the trigger, and the room section was disposed
  while hidden so its reveal re-uploaded synchronously.
- **Fix (all in this commit)**:
  1. Shadow re-bakes now fire ONLY on settle: exactly one per door swing
     (+ one per swing when it closes). Never during the swing.
  2. Crate hover bakes at 4 Hz + settle.
  3. Section visibility flips no longer request a bake.
  4. Room lamp shadow camera far 14 → 8 (corridor behind the doorway wall
     never enters the cube passes).
  5. Warm-up renders at init for BOTH the doorway and inside-room views.
  6. Room section `keepResident: true` — hide = visibility only.
- **Verified**: long-task traces through the doorway no longer show bake
  storms during the swing (the remaining single tasks are the settle bake and
  one-off compiles/audio); frame-time medians hold through the doorway.
- **Trade-off**: during a 0.5s swing the leaf shadow lags until the settle
  bake — masked by the lamp ramping in lockstep with the door.

## DONE — flashlight switch sound in the archive room (commit `dbda1ff`, 2026-11-20)

- **Symptom**: with the laser equipped, a left-click on empty space played the
  flashlight's on/off switch sound (and F did the same) — the holstered
  flashlight was being toggled invisibly.
- **Cause**: `usePlayerControls.onPointerDown` fell through to
  `toggleFlashlight()` when the click hit no crate, and the KeyF handler
  toggled unconditionally. `toggleFlashlight()` always plays the switch sound.
- **Fix**: both paths now call `flashlightInHand()` (false while
  `laser.equipped`); empty-space clicks and F are inert in the room. Exiting
  the room re-enables them the moment the laser is unequipped.
- **Test**: `tests/unit/player/controls.test.ts` (3 cases: equipped click is
  inert, unequipped click toggles, F gated the same way).

## DONE — follow-up fixes (commit `957677f`, 2026-11-20)

1. **Laser beam clipped through the door wall** — the laser target list held
   only crate bodies + the bright-room shell; the corridor shell (which owns
   the wall the hall door is set into) was missing, so the ray passed through
   it into the corridor. Fix: the raycast targets now also include every mesh
   of `environment.room.group` and `environment.hallDoor.group` (the door leaf
   itself must block the beam too). Regression test: `laserRoom.test.ts`
   "stops on the wall the hall door is set into" — camera inside the room,
   facing a wall section off the doorway axis; asserts a real hit at <4 m
   instead of the full 9 m beam.
2. **Static crate shadows while lifting** — the bright-room lamp's cube shadow
   map bakes ONCE (`shadow.autoUpdate = false`) and only re-baked on the door
   swing, so a lifting crate's shadow stayed on the floor. Fix:
   `roomBoxes.update(dt)` now returns true while any `hover01` is still
   changing, and the tick calls `environment.room.requestShadowUpdate()` on
   those frames (same mechanism the door uses). Test: "reports animation
   activity so the tick can re-bake the frozen shadow map".
3. **Crate hint too high** — `BoxHint.vue` used `top: 56%`; the paper prompt
   (`InteractionPrompt.vue`) uses `bottom: 8%`. The crate hint now uses
   `bottom: 8%` too, so both HUD prompts share one vertical slot.

## DONE — user-requested fixes (commit `f1dc183`, 2026-11-20)

The user tested `b8df0ef` hands-on and reported three issues. All three were
fixed and verified:

### A. Laser beam alignment — DONE

- Root cause: `BARREL_AXIS_TO_TAIL` / `NOZZLE_APERTURE` were measured in
  node-local space but consumed in gltf.scene world space (Sketchfab wrapper
  adds −90° X rotation + 1.633× scale) → beam 40.55° off, tip 1.224 units from
  the lens. Full analysis: doc 04.
- Fix: world-space constants; verified in-page (nozzle → (0,0,−1) exact,
  0.00°; tip on the barrel axis 0.7 mm off, −0.0784 m; det +1). Pixel audit
  of the built app shows the beam running from the lens area to the crosshair.

### B. Crate z-fighting + no color/tint — DONE

- Z-fighting came from exactly coplanar faces: lid bottom = body top (0.44),
  post outer faces = body sides (±0.28).
- Fix: lid embedded 1 mm (bottom 0.439), posts 5 mm proud (outer ±0.285).
  Verified on the real built rig: **0 coplanar face pairs** across all 8
  meshes of a crate.
- Color removed: body color is plain white (1,1,1) — the wood texture carries
  the color; body emissive is black with `emissiveIntensity: 0` and is never
  touched by `update()` — no glow even on hover. Hover feedback = label glow
  (0.32→1.15) + lift (0.06 m) only.
- Tests updated: laserRoom.test.ts now pins "untinted and unlit, not even on
  hover".

### C. Labels: clean soft font, name only, compact — DONE

- 512×160 canvas → 0.32×0.10 m plane (fits the 0.56×0.44 m face; backing
  plate 0.01×0.115×0.345). Semibold system sans-serif (600 weight, Segoe UI /
  SF Pro / Helvetica Neue / Arial stack), shrink-to-fit, centered.
- Removed: accent bar, archive number footer, all extra ornament — the label
  carries ONLY the project title.
- Verified on the real canvas: 90.1% parchment, 9.04% ink, **0% saturated
  color**; ink bbox centered (254 vs 256 on a 512 canvas).

Workflow used (repeat for future user requests): fix in place → `npm test`
(update affected tests) → `npm run build` → visual/numeric verification per
doc 06 → commit locally (no remote) → update these docs → report with exact
commands.

## ON HOLD — audit items (user explicitly deferred; do not start unprompted)

1. **Typecheck debt — DONE (this commit)**: was 49 errors (29 createWindows
   strict-indexed-access, 9 `process` refs, 11 possibly-undefined); now
   `npx nuxi typecheck` is clean (0 errors). Details in DONE above.
2. **tick() untested — DONE (pure-helper path)**: swap-click, shadow
   re-bake, window-zone and gallery decisions extracted to
   `utils/three/tickDecisions.ts` with truth-table tests; the tick calls
   them inline (grep-verifiable single call sites). A full Playwright
   e2e remains available via the diagnostics hook if ever wanted.
3. **Placeholder tests — DONE**: both `void beam` stubs in laserRoom.test.ts
   replaced with real beam/dot assertions (visibility, scale span, dot
   position).
4. **Reader UX — DONE**: empty-space click fallthrough FIXED earlier
   (flashlight toggle gated while the laser is equipped). The unreachable
   desktop close button is now DROPPED on every platform: one closer per
   platform (E/click desktop, ACT-labelled CLOSE touch), named by the
   panel hint.
5. **Bake freezes crate CHILD meshes — DONE**: every crate child mesh now
   carries `userData.dynamic = true` with the group, so raycast matrices
   track the hover lift.
6. **renderer.info.autoReset — DONE**: `autoReset=false` at creation +
   manual `info.reset()` once per tick before the composer renders, so
   stats cover all passes.

## User preferences & working style (observe these)

- Terse, non-native English; bug reports arrive as prose + screenshots.
  Reply simply and directly; no filler.
- Tests everything hands-on and gives candid quality/polish feedback. Expect
  follow-up correction rounds; verify visually before claiming done.
- Wants exact commands and explicit file paths in reports.
- Visual fidelity matters: NO unsolicited color/tint (the crate no-tint rule
  is one instance of a general preference); keep the dark, monochrome-leaning
  aesthetic; "clean and soft" typography.
- Workflow: fix in place → build → user re-tests. Commits are local (no
  remote configured). Keep commits focused; update agent-handoff docs in the
  same commit (mandatory rule in README.md).