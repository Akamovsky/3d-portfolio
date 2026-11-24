# 05 — Pending Work (ACTIVE tasks + ON-HOLD audit items)

> ⚠️ MANDATORY: This file must be updated whenever the codebase changes:
> mark completed items DONE with the commit hash, add newly discovered work,
> and keep statuses honest. Any agent finishing an item MUST update this file
> in the same commit. See README.md.

Last verified: 2026-11-20 (fix: flashlight toggle gated while the laser is equipped).

## DONE — flashlight switch sound in the archive room (this commit, 2026-11-20)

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

1. **Typecheck debt (49 errors)**: 29 createWindows strict-indexed-access,
   9 `process` refs (@types/node or import.meta.env), 11 possibly-undefined.
   Build doesn't typecheck; `npx nuxi typecheck` is the real gate.
2. **tick() untested**: rig tests hand-mimic the tick; missing call sites slip
   through (caused the dd71bbb bug class). Recommended: Playwright smoke test
   (diagnostics hook already exists) or extract pure tick helpers.
3. **Placeholder tests**: tests/unit/spatial/laserRoom.test.ts still has
   `void beam` no-assertion placeholders (the old body-emissive test was
   replaced in f1dc183) — remove or strengthen.
4. **Reader UX**: empty-space click fallthrough — FIXED (flashlight toggle
   now gated while the laser is equipped; see DONE above). Remaining: the
   reader's close button is unreachable while pointer-locked — the panel
   closes with E or another click instead; decide whether to surface the
   cursor or drop the button.
5. **Bake freezes crate CHILD meshes**: raycast matrices lag the visual by the
   6 cm lift. Acceptable today; if lift grows, flag children dynamic too.
6. **renderer.info.autoReset**: composer makes info show only the final pass
   (calls=1). Set autoReset=false + manual reset per frame for real stats.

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