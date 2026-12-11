# 06 — Verification Workflow (build, test, headless visual checks)

> ⚠️ MANDATORY: This file must be updated whenever the codebase or environment
> changes in ways that affect verification (commands, ports, hooks, test
> conventions, browser quirks). Update the "Last verified" line in the same
> commit as the change. See README.md.

Last verified: 2026-12-11 (touch walk/sprint split, minimal touch HUD, fullscreen + auto-fullscreen on rotate, ACT dedup, touch pixel ratio 2x, brightness slider, unified HudTag prompts, sampled footsteps).

All commands run from the project root (quote the path — it contains spaces):
`cd "/mnt/514D38400E9B9714/General folder/programming/3d portfolio"`

## Unit tests

- `npm test` — vitest, jsdom, alias `~` → `app/` (vitest.config.ts).
  285 tests / 34 files at last verify. Fast; run after every change.
- jsdom limitations: no canvas 2d/WebGL, no usable localStorage (Node 24
  experimental warning). Texture generators guard `if (ctx)`; rigs use a
  VITEST proxy mesh; stub localStorage with `vi.hoisted` BEFORE importing
  modules that read it at load (pattern: tests/unit/audio/mute.test.ts).
- Test files live outside the Nuxt tsconfig → LSP errors about `~` imports in
  tests are noise.
- Rig tests drive rigs directly and hand-mimic the tick; they do NOT prove
  the tick calls the rig. After wiring changes, grep useThreeScene.ts.

## Type gate

- `npx nuxi typecheck` — 49 pre-existing errors (breakdown in doc 03).
  `npm run build` does NOT typecheck. Compare error COUNT against the
  baseline; don't chase pre-existing errors inside unrelated work.

## Build & serve

```bash
npm run build
PORT=3111 node .output/server/index.mjs
```

- **RESTART the server after EVERY rebuild.** Nitro caches the asset manifest
  at startup; otherwise the new hashed entry JS 404s — the page loads with an
  empty body and NO console error (very confusing).
- Nuxt SPA: index.html is NOT in .output/public (nitro generates it) — a plain
  static file server shows a directory listing. Always use nitro.

## Headless browser verification (browser_exec / Chromium)

Environment quirks:
- Renders via SwiftShader at 2–5 FPS — environmental, NOT an app bug. dt
  clamps to 0.05, so sim runs ~15% realtime; hold movement keys longer.
- Keep each browser call under ~50 s or the daemon websocket dies; persist
  walk state (position/yaw) between calls instead of re-walking.
- Pointer lock needs a TRUSTED click: `cdp('Input.dispatchMouseEvent', …)`
  pressed+released at canvas center. Synthetic JS clicks are rejected.
- Steer with cdp `mouseMoved` steps; events coalesce — verify the resulting
  yaw/position, don't assume exact deltas.

Walking route (from spawn to the crates):
1. Spawn (x 0, z 8.2), faces −z (yaw≈0; forward = (−sin yaw, −cos yaw)).
2. Sprint W to z ≈ −8.9 (the bend).
3. Steer left ~712 px of mouse movement (yaw −= movementX * 0.0021) to face
   −x; sprint to x ≈ −21.4 (end wall).
4. Strafe to the doorway z ≈ −7.33 ± 0.6 (at yaw 90°: A = +z, D = −z).
5. Enter the room (crosses roomEnterX → device swap); crates at x ≈ −27.8.

Diagnostics hook: `window.__THREE_GAME_DIAGNOSTICS__` exposes frame/player/
state (NOT the scene). For scene inspection, hook the GameEngine chunk via
dynamic import. `renderer.info` shows only the composer's final pass
(calls=1) unless autoReset=false.

Visual checks: `capture_screenshot()` → `vision_analyze` on the saved path.
For the laser fix: verify the beam emerges from the lens disc at several aim
angles; for crates: verify no shimmering faces (z-fighting), neutral wood
color, compact clean labels.

Standalone three.js debug pages (if needed): three.module.js re-exports
three.core.js — copy BOTH. Chrome's per-document module map caches failed
imports: after fixing a missing dep, navigate fresh (query-busting the parent
does not refresh its bare-URL deps).

## Mobile touch verification (headless Chrome + CDP touch)

Recipe used for the touch-controls commit (Playwright driving system
Chrome, SwiftShader; the same steps work with any CDP touch driver):

1. Mobile landscape context: viewport 844×390, `has_touch`, `is_mobile`.
   Assert exactly the minimal controls exist (`touch-joystick`,
   `touch-run`, `touch-action`, `touch-fullscreen`), the removed ones do
   not (`touch-light`, `touch-brightness-up`, `touch-help`), `.mute-toggle`
   and `.fps-readout` are hidden, the ACT label matches the context
   (PICK UP at spawn — the paper is in reach, mirroring the prompt
   "Tap ACT pick up"), and no rotate overlay is
   present. Screenshot and inspect visually. Capture touch screenshots
   at `deviceScaleFactor` 2–3 and assert `canvas.width / innerWidth` ≈ 2
   (touch pixel-ratio cap) vs 1 on desktop — a 1x cap upscales the whole
   framebuffer and blurs every label. Measure the visible prompt's rect:
   on touch its bottom gap should be ~0.9rem and height ~26px (a tip at
   the bottom edge, class `hud-tag`); on desktop the gap is 8% of height.
2. Joystick: read its `bounding_box()`, then CDP
   `Input.dispatchTouchEvent` — touchStart at the center, touchMove to
   full-up tilt (track the point `id`), hold, and poll
   `__THREE_GAME_DIAGNOSTICS__.player.position` until it advances
   (SwiftShader runs ~1-3 FPS here and dt clamps to 0.05, so sim time
   crawls — poll position, don't sleep a fixed duration). touchEnd.
3. Look: touch-drag ~380px right on the look surface, then push the
   joystick forward again — from spawn heading the next push must go
   mostly +x. Direction-of-travel is the observable; the diagnostics
   hook has no yaw.
4. Walk vs sprint: hold full-tilt joystick and sample
   `diagnostics.player.velocity` magnitude — without RUN it must settle
   near walk speed (~1.4), never sprint speed; tap `touch-run`
   (`aria-pressed` flips) and the same hold must reach ~5.2. Tap ACT for
   paper held/onDesk via `diagnostics.state.paper`, and assert the
   prompt names the button's LIVE label ("Tap PICK UP" at spawn,
   "Tap PUT BACK" while held — never a generic "Tap ACT"). Set the
   `touch-brightness` slider (value + bubbling `input` event) and read
   `diagnostics.state.brightness`. Tap fullscreen
   (headless Chrome enters; some mobile browsers deny element
   fullscreen — the tap must fail silently, no page error). Footstep
   spectrum is pinned in `tests/unit/audio/footstep.test.ts` (fake
   AudioContext records the graph — a step needs a 300–2000 Hz layer
   with real gain or phone speakers won't reproduce it). Primary steps
   are sampled recordings (`public/sounds/footsteps/`, Kenney CC0):
   assert the wavs serve 200 `audio/wav` and that injected-sample
   playback picks randomly without repeating the previous sample.
5. Portrait gate: 390×844 touch context shows `[data-testid=rotate-overlay]`
   and no joystick; screenshot it and CHECK NO HUD PROMPT PAINTS OVER
   THE GATE (stacking contexts — see doc 02). Flip with
   `set_viewport_size` to landscape and WAIT FOR the joystick with
   `wait_for_function`, not a fixed sleep — under SwiftShader load a
   fixed 1s wait flaked once while the handler itself was fine. Flip
   back to landscape WITHOUT any tap: the touch layer attempts
   fullscreen automatically (headless Chrome enters; browsers needing
   transient activation silently no-op — assert no page error either
   way and that the controls still work).
6. Desktop regression: 1280×720 no-touch context must have none of the
   touch testids, the normal "Press E" prompt, and a VISIBLE mute button
   (hidden only on touch).

## GLB asset measurements

`node agent-handoff/scripts/laser_measure.mjs` — decodes laser_pointer.glb
(meshopt) and prints hierarchy, bboxes, axes, lens plane in both coordinate
spaces, and compares against the code constants. Details + current numbers:
doc 04. Re-run after any asset or loader change.

## Commit checklist

1. `npm test` green (update tests whose contracts you changed).
2. `npm run build` green; typecheck error count ≤ baseline (49).
3. Visual verification for anything user-visible (recipe above).
4. Update affected agent-handoff docs + their "Last verified" lines —
   MANDATORY, same commit (README.md rule).
5. Commit locally with a focused message (no remote configured).
6. Report to the user: what changed, file paths, exact commands to re-test.