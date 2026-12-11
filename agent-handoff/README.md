# Agent Handoff — 3D Portfolio Walkthrough

This folder is the shared knowledge base for ANY agent (or human) working on this
project. Read it before touching code. It captures the project's architecture,
current state, verified asset measurements, pending work, and the exact
verification workflow — so work can continue seamlessly across sessions/agents.

## ⚠️ MANDATORY UPDATE RULE

**These documents MUST be updated whenever any change is made to the codebase.**

- Any agent that modifies code, config, assets, tests, or build setup MUST update
  every affected file in this folder IN THE SAME COMMIT as the change.
- Update the "Last verified" line of each touched file (commit hash + date).
- If a pending-work item is completed, move it out of `05-pending-work.md`
  (mark DONE with the commit hash) and reflect the new reality in the other docs.
- If you discover a doc is wrong or stale, fix it immediately — do not work
  around it silently. Stale handoff docs are worse than none: the next agent
  will trust them and repeat solved bugs.
- New hard-won lessons (pitfalls, measurement techniques, environment quirks)
  belong here too, in the relevant file.

## Reading order

1. `01-project-overview.md` — what this project is, stack, commands, layout
2. `02-architecture.md` — how the code is organized + conventions that cause silent bugs
3. `03-current-state.md` — git state, test/typecheck/build health, what is verified working
4. `05-pending-work.md` — **the active task list** (user requests + on-hold audit items)
5. `04-laser-asset-measurements.md` — verified GLB measurements + root cause of the laser alignment bug (needed for the active laser fix)
6. `06-verification-workflow.md` — how to build, test, and visually verify changes

## File index

| File | Contents |
|---|---|
| `01-project-overview.md` | Concept, experience flow, tech stack, commands, directory map, content datasets, key config values |
| `02-architecture.md` | Scene graph, tick orchestration, device swap, beam design, static-bake convention, file roles |
| `03-current-state.md` | Git history, health metrics (tests/typecheck/build), runtime-verified behaviors |
| `04-laser-asset-measurements.md` | laser_pointer.glb node hierarchy, decoded geometry measurements in BOTH coordinate spaces, the space-mismatch root cause, corrected constants |
| `05-pending-work.md` | DONE history (incl. mobile touch controls). ON HOLD: 6 audit items. User preferences |
| `06-verification-workflow.md` | Build/serve pitfalls, vitest/jsdom conventions, headless-browser walking recipe, diagnostics hook |
| `scripts/laser_measure.mjs` | Re-runnable Node script that decodes the GLB and re-derives all measurements in doc 04 |

## 30-second quick start

```bash
cd "/mnt/514D38400E9B9714/General folder/programming/3d portfolio"   # path has spaces — always quote
npm test                    # vitest unit suite (fast, no browser)
npm run build               # production build (does NOT typecheck)
PORT=3111 node .output/server/index.mjs   # serve the build; RESTART after every rebuild
npx nuxi typecheck          # the real type gate (has pre-existing errors — see doc 03)
```

## Snapshot

- Last verified: 2026-12-11, latest fix commit (on-hold items 2–6: pure tick
  helpers + tests, laser placeholders strengthened, reader button dropped,
  crate children dynamic, renderer.info manual reset; on top of typecheck
  zeroing `790b9d4`).
- 289 unit tests passing / 35 files. Build green. Typecheck clean (0 errors).
- Latest: all reported issues FIXED — laser alignment, crate z-fighting +
  no tint, compact clean labels, beam wall stop, moving crate shadows, HUD
  prompt alignment, no stray flashlight sound in the room, door-approach FPS
  (shadow re-bake storm), shadow responsiveness + desk shadow, the social
  plaques, paper shadow acne, the door-close light-leak wash, the thin
  doorway wall + laser red light, and full mobile touch support in
  landscape (portrait shows a rotate gate), then the walk/sprint split
  (RUN toggle), fullscreen button and minimal-HUD trim — details in
  `05-pending-work.md`.
- Next: the on-hold audit items in `05-pending-work.md` (do not start without
  the user asking).