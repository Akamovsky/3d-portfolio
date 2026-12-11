# 03 — Current State (git, health, verified behavior)

> ⚠️ MANDATORY: This file must be updated whenever the codebase changes
> (every commit changes the git state; test/typecheck/build counts must be
> re-measured, not guessed). Update the "Last verified" line in the same
> commit as the change. See README.md.

Last verified: 2026-12-11 (dead-code cleanup; on-hold 2–6 fixes; typecheck debt zeroed 49→0; sampled footsteps).

## Git

- Branch: `master`. **No remote configured** — commits are local only.
- Working tree: clean at last verify.
- Full history (newest first, actual `git log` subjects):

| Commit | Subject |
|---|---|
| *(this commit)* | chore: dead-code cleanup — delete unused createFloorTexture + two unused barrel files (utils/three, utils/three/objects), unexport 37 file-local symbols, delete unused resetDeviceState, simplify resumeAudio |
| `bbe4b64` | fix: on-hold items 2–6 — pure tickDecisions helpers + tests, laser placeholder tests strengthened (beam visibility/scale/dot), reader panel button dropped on all platforms (hint names the closer), crate child meshes flagged dynamic for the bake, renderer.info manual per-frame reset (autoReset off) |
| `790b9d4` | fix: typecheck debt zeroed (49→0 errors): process test-detection → shared isTestEnv (import.meta.env.MODE), createWindows indexed-access guards, explicit sectionBoxes type |
| `b58a1e4` | fix: sampled footsteps (Kenney CC0 wood steps in public/sounds/footsteps, random no-repeat pick, sprint rate/gain) with procedural synth as fallback — user-approved natural redesign after the bandpass version read as hammering |
| `554a066` | fix: footstep audibility on small speakers — mid-band sole-slap layer (640/760 Hz bandpass noise) + louder/wider friction noise; all-sub-150Hz step was inaudible on phone/laptop speakers |
| `5c6687e` | fix: unified HudTag shell for all HUD prompts (identical pill shape/size/slot; small + bottom-edge on touch, desktop bottom-8% unchanged) + auto-fullscreen attempt on rotate back to landscape |
| `7483b97` | fix: tiny top-left brightness slider on touch (setFlashlightBrightness, flashlight-in-hand only) + prompts name the live ACT label via shared useActLabel (Tap PICK UP/PUT BACK/VIEW/VISIT, never generic Tap ACT) |
| `82d3c83` | fix: touch render pixel ratio cap 2 (resolvePixelRatio: desktop 1x, touch min(dpr,2), re-applied on resize) — 1x framebuffer upscaled to DPR 2–3 phones was unreadable blur |
| `5d77c7d` | fix: remove ACT/reader-panel duplicate closer on touch (panel button desktop-only, ACT CLOSE is the single touch closer), harmonize ACT labels with prompt wording (PICK UP/PUT BACK/VIEW/VISIT via pure touchActionLabel) |
| `51b3bcc` | fix: touch walk/sprint split (RUN toggle; joystick never sprints alone), fullscreen button, minimal touch HUD (LIGHT/brightness/help removed, PC Sound/FPS hidden on touch) |
| `a2107cf` | feat: mobile touch controls (analog joystick + drag-look + contextual ACT/LIGHT/brightness), landscape rotate gate, responsive HUD; shared action handlers, deviceState mirror |
| `d38e284` | fix: thin doorway wall to frame depth (0.125 m), laser red light, crate-top raycast hits, per-frame door shadow bakes, doorway void seal |
| `839ca14` | fix: paper acne (cast-only sheet) + room-lamp down-fade λ=16 (kills the post-close light-leak wash) |
| `4528409` | fix: seat social plaques flush + contact shadow — natural wall mounting, same design |
| `32d1571` | fix: raise social plaques to y = 2.1 m |
| `f4cb97b` | feat: data-driven social plaques (Telegram/GitHub/LinkedIn) above the crates — laser hover hint + click opens a new tab |
| `5c38642` | fix: desk shadow reads at caster size — wider flashlight cone (33°), tight contact biases, 1024 shadow map |
| `dd6e62a` | fix: responsive shadows (15 Hz + settle), sharper flashlight shadow (1024), resident desk section |
| `579a4dc` | fix: door-approach FPS drop — settle-only room shadow re-bakes, no trigger bake, warmer init, resident room section |
| `dbda1ff` | fix: flashlight toggle inert while the laser is equipped — no switch sound in the archive room |
| `957677f` | fix: beam stops on corridor shell, crate shadows re-bake while lifting, crate hint aligned with paper prompt |
| `f1dc183` | fix: laser barrel in world space, untinted crates without coplanar faces, compact labels. All three user-reported issues fixed + verified (doc 05). |
| `b8df0ef` | fix: laser alignment, beam rendering and crate/label redesign. ⚠️ The re-measured barrel/aperture constants landed in the WRONG coordinate space (node-local vs world) — root cause + corrected values in doc 04. |
| `dd71bbb` | fix: crate hover feedback wiring + laser swap typing, expand unit coverage (the "tests green but nothing in app" bug class: hover was never called from the tick; +56 tests). |
| `40f4dbd` | fix: crates from the projects dataset, tight side-by-side row + restore lost laser wiring |
| `5dcbee6` | feat: laser pointer swap + interactive archive crates in the bright room |
| `75aa7d0` | fix: room light gate rides the door state (synced reveal at the doorway) |
| `357dbcc` | fix: section unload timed to the leaf seal, not the close trigger |
| `e7da3b7` | feat: matte wood finish + vintage knob set for the hall door |
| `f70d1bf` | fix: door leaf clipped through down-shifted header + snappier swing |
| `03921e9` | fix: paper pickup frozen by static bake + door trigger hysteresis (FPS) |
| `d5bcc08` | feat: dynamic section streaming with occlusion-gated GPU unloading |
| `9f4d9a6` | feat: far-door bright room + procedural door + perf shadow passes |
| `cac80f2` | feat: swap in optimized GLB flashlight + vintage incandescent lighting |
| `463e2c8` | fix: TV frame invisible (metalness, not colour) and redundant light behind frames |
| `e0959ee` | fix: restore 4 fluorescent segment lights and make the TV frame visible |
| `862609e` | perf: cut light budget 15->9 and fix desk proximity frame drop |
| `c445bc6` | perf: stop preloading 1.3MB of unused Draco decoder |
| `e7d6d2e` | chore: reconcile lockfile after dropping rolldown binding |
| `4b94ace` | chore: initial commit — restore point before Phase 0 cleanup |

## Health metrics (measured at the latest commit)

- `npm test`: **289 passing / 35 files**, 0 failures.
- `npm run build`: **green** (client ~2.3 s, server ~1.1 s, nitro prerenders `/`).
- `npx nuxi typecheck`: **0 errors** (debt zeroed this commit — was 49:
  29 createWindows indexed-access, 9 `process` refs now the shared
  `isTestEnv`, 11 strict-null). `npm run build` still does not typecheck;
  keep the count at zero.

## Runtime-verified behaviors (headless Chromium walkthrough, 2026-11-20)

Verified end-to-end in the built app (see doc 06 for the recipe):
- Spawn → corridor walk → bend → window gallery → hall door opens on approach.
- Flashlight ON at spawn; brightness steps work; lens blooms.
- Room boundary crossing: flashlight unmounts, laser equips (and reverse on
  exit, staged so they never overlap). Click SFX plays on swap.
- Laser beam renders tip→target in world space; dot lands on crate faces.
- **Laser alignment (f1dc183)**: verified numerically in-page against the real
  GLB — nozzle maps exactly to (0,0,−1), tip on the barrel axis (0.7 mm),
  det +1 — and by pixel audit: the beam runs from the device's lens to the
  crosshair, no detached beam.
- **Crates (f1dc183)**: 0 coplanar face pairs on the real built rig; body
  white/emissive 0 (no tint, no hover glow); label glow + lift intact.
- **Labels (f1dc183)**: 512×160 canvas, 90.1% parchment / 9.04% ink / 0%
  saturated color, title only, centered, 0.32×0.10 m plane.
- **Beam wall stop (957677f)**: unit test on the real stage environment —
  aiming at a wall section off the doorway axis hits at <4 m instead of the
  full 9 m range. Door leaf blocks too.
- **Shadow re-bake (957677f)**: `roomBoxes.update()` reports motion; the tick
  calls `requestShadowUpdate()` on those frames, so crate shadows follow the
  lift. At rest no re-bakes (perf preserved).
- **HUD prompts (957677f)**: crate hint and paper prompt both sit at
  `bottom: 8%` (BoxHint.vue / InteractionPrompt.vue).
- **Flashlight toggle gating (dbda1ff)**: empty-space clicks and F are
  inert while the laser is equipped — no switch sound in the archive room.
  Regression: tests/unit/player/controls.test.ts.
- **Door-approach FPS (579a4dc)**: settle-only room shadow re-bakes fixed the
  swing storm; superseded by the 15 Hz policy in this commit for smoother
  shadow tracking.
- **Shadow responsiveness + desk shadow (this commit)**: room-lamp cube bakes
  at 15 Hz during door/crate motion + settle; flashlight shadow map 1024²
  (desk/door/paper contact shadows readable); hall1Deep (desk/paper) kept
  GPU-resident. Isolated two-renderer test confirms the desk+flashlight shadow
  pipeline renders.
- Click / E on hovered crate opens BoxReader with the project's lines.
- **Social plaques (f4cb97b / 32d1571 / 4528409)**: three plaques
  (Telegram/GitHub/LinkedIn) on the room's west wall above the crates;
  `enabled: false` in `socialLinks.config.ts` removes a plaque from 3D + hint
  + click path. Laser hover returns `socialIndex`, glows the label and shows
  "LEFT CLICK — VISIT — <label>"; clicking opens the URL in a new tab.
  Plaques are seated 2 mm off the wall with a soft contact shadow, so they
  read as mounted boards, not decals. Covered by
  tests/unit/spatial/socialSigns.test.ts.
- **Paper acne + door light-leak (`839ca14`)**: the desk sheet casts but no
  longer receives shadows (it lay below one flashlight shadow-map texel and
  self-shadowed into hatched stripes); the room lamp's down-fade is λ=16 with
  a snap below 0.02, so the corridor no longer stays washed through the sealed
  door's 2 cm sliver after closing.
- **Thin doorway wall (this commit)**: the wall band is 0.125 m
  (DOOR_BAND_THICKNESS) with the frame liner spanning it; trims and the
  flashlight↔laser swap boundary follow `roomEastFaceX`; a core void seal hides
  the unloaded room under an ajar door.
- **Laser red light + crate tops (`d38e284`)**: two red point lights ride the
  beam (impact + fill); body/lid/plate/label are all crate raycast targets, so
  the beam stops on the visible lid top. Light budget 13.
- **Mobile touch controls (this commit)**: verified in headless Chrome with
  touch emulation (844×390, CDP `Input.dispatchTouchEvent`, diagnostics
  hook): joystick push moved the player (0, 8.2) → z 7.51; a ~380 px look
  drag turned the heading ~90° (next joystick push went +x 1.36 m vs
  dz −0.10 m); LIGHT and ACT toggled `state.flashlight` true→false→true;
  brightness stepped 1 → 1.15 → 1; ACT label read TAKE at spawn (paper in
  reach) and LIGHT once clear. Portrait (390×844) showed only the opaque
  rotate gate and flipped live to the controls on resize to landscape.
  Desktop 1280×720 rendered no touch layer. Zero console/page errors.
  Screenshots inspected for all three viewports. Unit side: analog
  half-tilt = half pace, key+axis clamp, touch actions without pointer
  lock, touch-mode flip on resize.

- **Walk/sprint split + minimal touch HUD (this commit)**: user feedback —
  full-tilt joystick read as running, and the touch screen carried
  pointless chrome. The stick now walks only (full tilt measured
  1.34 m/s in headless Chrome); sprint is the separate RUN toggle
  (measured 4.99 m/s with it on). Removed from touch: LIGHT pill,
  brightness −/%/+, first-run help pill; hidden on touch: desktop mute
  button + FPS readout. Added: top-right fullscreen button (entered
  fullscreen in headless Chrome; fails silently where unsupported).
  Touch screen now shows exactly joystick / RUN / ACT / fullscreen.
  ACT still picks up/puts back the paper (diagnostics-verified) and
  desktop keeps its mute button + "Press E" wording.

- **ACT duplicate cleanup (this commit)**: on touch the reader panel no
  longer renders its "Put it back" button — ACT labelled CLOSE is the
  only closer (panel shifted clear of ACT so it stays tappable), and
  ACT labels now mirror the prompt verbs exactly (PICK UP ↔ "pick up",
  PUT BACK ↔ "put back", VIEW ↔ "VIEW —", VISIT ↔ "VISIT —") via the
  pure `touchActionLabel()` helper. Verified in headless Chrome at
  spawn: ACT = PICK UP with prompt "Tap ACT pick up"; after tap ACT =
  PUT BACK with prompt "Tap ACT put back"; paper returns onDesk. Zero
  console errors. Desktop reader button + "Press E" unchanged.

- **Touch pixel ratio (this commit)**: phones rendered at the desktop 1x
  cap, so a CSS-sized buffer was upscaled to DPR 2–3 panels (labels/paper
  unreadable). `resolvePixelRatio()` now caps touch at min(dpr, 2)
  (`touch.maxPixelRatio`), applied in `createRenderer` and re-applied to
  renderer+composer in `handleResize`. Verified headless at DPR 3:
  canvas buffer 1688px wide (2.0× CSS) vs 844px (1.0×) before; desktop
  stays 1.0×. Zero console errors.

- **Brightness slider + prompt labels (this commit)**: touch gains one
  tiny top-left slider pill (flashlight in hand only) driving
  `setFlashlightBrightness()` (clamped to the wheel bounds; NaN-safe).
  HUD prompts no longer say "Tap ACT" — they render the button's live
  label from the shared `useActLabel` computed (`Tap PICK UP · the
  paper`, `Tap PUT BACK · the paper`, `Tap VIEW` + bare title,
  `Tap VISIT` + bare label), so text and button always agree.
  Verified headless Chrome touch: slider 1 → 1.8 → 0.5 via
  `state.brightness`; prompt/button labels matched at spawn (PICK UP)
  and while held (PUT BACK); no "Tap ACT" string anywhere; desktop
  slider absent and prompt still "Press E". Zero console errors.

- **Unified HudTag + auto-fullscreen (this commit)**: paper/crate/social
  hints restyled as one shared pill component (`HudTag.vue`), identical
  shape on desktop and touch. On touch the tag shrank (measured 25.8px
  tall, 14.4px above the bottom edge at 844×390 — a tip between the
  controls, not a mid-screen card); desktop keeps the bottom-8% slot
  (measured 57.6px gap at 720p). Rotating portrait → landscape now
  attempts fullscreen automatically (entered in headless Chrome; real
  browsers without transient activation silently no-op and the button
  remains). Zero console errors.

- **Footstep audibility (this commit)**: the step was synthesized
  entirely below ~135 Hz (74→38 Hz thump, 50→26 Hz sub, 120 Hz noise
  LP) — correct on headphones, literally inaudible on phone/laptop
  speakers. Added a mid-band sole slap (bandpass noise 640/760 Hz,
  peak 0.22), widened/raised the friction noise (320/360 Hz LP, 0.1),
  and trimmed the sub layer for headroom. Spectrum pinned by
  `tests/unit/audio/footstep.test.ts` (fake AudioContext records the
  real graph: bandpass layer in 300–2000 Hz with L/R difference, low
  thump layers retained). Browser walk on :3000 moved with zero
  console/page errors.

- **Sampled footsteps (this commit)**: user-approved replacement of the
  procedural step (bandpass version read as hammering). Five Kenney CC0
  wood recordings (trimmed, one global gain, mono 22050 Hz) in
  `public/sounds/footsteps/` load lazily via `decodeAudioData`; playback
  picks randomly with a never-repeat rule + rate jitter, sprint steps
  rate/gain up via the existing intensity. Procedural synth kept as
  pre-load/failure fallback. Verified: 285 tests (sampled-path tests
  pin random no-repeat picking + sprint gain over the fake graph),
  build green, typecheck at the 49 baseline, samples serve 200
  `audio/wav` on :3000, browser walk clean.

- **On-hold items 2–6 (this commit)**: tick decisions extracted to
  `tickDecisions.ts` + truth-table tests (tick remains thin wiring);
  laser `void beam` placeholders replaced with beam/dot visibility,
  scale-span and dot-position assertions; reader panel button dropped
  on desktop too (hint names E/click vs Tap CLOSE); crate child meshes
  flagged `dynamic` so raycast matrices track the hover lift;
  `renderer.info.autoReset=false` with a manual `reset()` per tick so
  stats cover all composer passes. Targeted suites green (44 tests),
  build green, typecheck still 0.

- **Dead-code cleanup (this commit)**: verified-zero-reference hunt
  across app+tests (export reference counts, file references,
  `vue-tsc --noUnusedLocals/Parameters` clean). Deleted:
  `createFloorTexture.ts` (never imported; floor uses the ground texture
  asset) and the two unused barrels `utils/three/index.ts` +
  `utils/three/objects/index.ts` (the `config/three` barrel is used and
  stays). Unexported 37 file-local symbols (config sub-interfaces,
  rig-internal types, two windowLayout constants, drawTechPoster) —
  declarations kept, only the export keyword dropped. Deleted unused
  `resetDeviceState`; `resumeAudio` collapsed to the internal resume in
  `getAudioContext`. Kept deliberately: the diagnostics hook (doc 06
  verification depends on it), GLB-failure console.warns, social-link
  TODO URLs (user's to fill), low-reference test-reset store helpers.

## Known limitations / not done

- No CI, no Playwright/e2e suite (unit tests only; tick decision logic is
  covered via tickDecisions helpers, full-frame wiring rests on browser
  walkthroughs). GitHub origin exists (`Akamovsky/3d-portfolio`); the two
  footstep-audio commits are deliberately unpushed (local master ahead of
  origin by user choice).
- Touch devices are landscape-gated by design (portrait = rotate overlay);
  hybrid devices with a fine primary pointer + hover use the desktop
  mouse/keyboard path, not the touch layer.
- Headless rendering runs on SwiftShader at 2–5 FPS (environmental, not an app
  bug); dt clamps to 0.05 so simulation runs ~15% realtime in headless walks.
- `renderer.info` stats are misleading under the composer (on-hold item 6).
- Placeholder assertions in `tests/unit/spatial/laserRoom.test.ts`
  (`void beam`, no expectations) — on-hold item 3.