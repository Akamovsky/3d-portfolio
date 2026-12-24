# Folany — 3D Portfolio Walkthrough

An explorable first-person portfolio built with **Nuxt 4 (SPA)**, **Vue 3**,
**TypeScript** and **Three.js**. Instead of scrolling a page you walk through a
dark corridor, explore a window gallery where CRT monitors play career
chapters, and enter a bright archive room where a laser pointer opens project
crates and social plaques. It runs with keyboard/mouse on desktop and with
touch controls (landscape) on phones/tablets.

> **Sample content notice:** the persona **Folany**, the projects, career
> chapters and social profiles shipped in `content/` are fictional sample
> copy for demonstration. Replace them with your own data — that is the main
> point of the content-driven structure. A short disclaimer is shown at the
> foot of the About sheet.

## Quick start

Requirements: Node.js 20+ (developed on Node 24/26) and npm.

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build → .output/
npm run preview    # preview production build (or: node .output/server/index.mjs)
```

After a production build restart the server (`PORT=3000 node .output/server/index.mjs`):
Nitro copies `public/` at build time and serves hashed assets from `.output/`, so a restart/re-build is needed to see new images/assets in production.

### Scripts

| Script | Purpose |
|---|---|
| `npm run dev` | Nuxt dev server on port 3000 |
| `npm run build` | Production build to `.output/` |
| `npm run preview` | Preview the production build |
| `npm test` | Full Vitest suite in jsdom (unit + spatial/gameplay checks) |
| `npm run test:watch` | Vitest watch mode |
| `npm run content:check` | Friendly content validator (errors + soft warnings) |

## Controls

**Desktop (pointer lock):** `W A S D` move · `Shift` sprint · mouse look · `E` / left click interact (prompt names the action) · `F` flashlight on/off · mouse wheel brightness · `↑`/`↓` scroll TV text · `Enter` opens the active crate's project link (or the TV link at a window) · `Esc` release cursor · `?` help popup · gear popup (graphics quality + sound) · fullscreen disc top-right.

The 2D UI layer is styled as in-world “archive instrument” glass: CSS perspective tilts, beveled/embossed slabs, brass 3D keycaps and discs, recessed slider/joystick wells, plus receding perspective grid floors on onboarding, loading and rotate screens. Tokens live in `app/assets/css/glass.css`; Low mode keeps the depth but drops blur for speed.

**Touch (landscape):** left joystick move (full tilt = walk) · `RUN` toggle sprint · drag anywhere to look · contextual `ACT` button (label mirrors the prompt) · in front of a TV a compact bottom pill offers `↑` / `↓` scroll buttons and a `Visit ↗` link button · brightness pill top-left · gear (graphics quality + sound), help and fullscreen discs top-right. Opening an archive crate plays out in the 3D world: the crate slides forward, its lid lifts aside, and a parchment dossier sheet rises from inside with the project title, full description, stack chips and link; `ACT` reads `CLOSE`, and a compact top pill offers `Visit project ↗` when the project has a link. Social plaques respond to tap: live URLs show `VISIT` and open on `ACT`, while `url: null` shows `NO DATA` and is inert. Portrait orientation shows a rotate gate.

## Graphics quality & settings

Open the gear popup (top-right, beside `?`) for **Graphics quality** and **Sound effects** (the sound toggle moved here from Help). There are two modes; the choice persists per device (`portfolio:quality:v3`) and changing it reloads the scene so materials are rebuilt for the selected fidelity tier:

- **High (default)** — maximum fidelity, matching/exceeding the pre-tiering original: original PBR/Physical materials, full-resolution decorative textures, up to **3× native DPR**, **full-resolution bloom**, every-frame flashlight shadows with **2048²** shadow map (far 40) and **1024²** room-lamp cube shadows, and 16× anisotropy on in-world text/wood/wall textures.
- **Low** — the optimized pipeline (unchanged from the approved experiment): diffuse Lambert/Phong surfaces, half-resolution wood/contact-shadow textures with scale-corrected strokes (text labels/posters/TV/paper stay full-res), 2× DPR cap, 640×360 bloom, 1024² flashlight shadows refreshed at 28 ms with far 22, 512² room cube shadows. Looks crisp and runs much lighter.
- Both modes share the non-visual performance work: streamed sections stay visibility-resident, all light-count shader variants are compiled **and drawn** behind the loading screen (tiny internal resolution), inactive lights are culled and the room lamp keeps two pre-baked cube shadow maps (closed/open door) swapped without any runtime 6-face cube-shadow bake.
- **Initial loading screen also waits for every async asset**: the desk, flashlight and laser-pointer GLB models, the About portrait pair, and the cached wall/floor/ceiling textures all resolve before the loader finishes, so models never pop in late after the scene appears.

## Experience flow

1. Spawn behind the desk; pick up the paper (`E` / `ACT`) to read the About sheet, then put it back to unlock arrow 1. The gallery overhead light and second arrow follow once you reach the bend.
2. Main corridor: neon arrows and the tech-stack **skills wall** at the far end. If you reach the skills wall before ever picking up the paper, a **PAPER FIRST** hint reminds you to pick it up on the desk.
3. Window gallery: four chapters (configurable count) behind glass; a broadcast cart glides on rails with the CRT monitor showing the active chapter — scrollable article text + optional company link (touch: bottom `TV ↑ ↓ Visit ↗` pill when facing a window).
4. Sensor sliding glass hall door opens on proximity (4 m wide) with roller-shutter sound.
5. Bright archive room: the flashlight swaps for the laser pointer. Aim at crates to lift/brighten labels and click/`E`/`ACT` to open one in place: the crate slides forward, its lid lifts aside and a large paper sheet rises from inside with the project title, full description, stack chips and link. Press `E`/click/`ACT` again (or look away and reopen) to close; `Enter` opens the open project's link (touch uses the compact top `Visit project ↗` pill). Aim at social plaques for `VISIT` and click/`ACT` to open the URL (or `NO DATA` and inert until `content/social.ts` has a URL).
6. Warm ceiling lamp has subtle random flicker + occasional electrical crackle.

## Make it yours (content-driven)

All user-facing data lives in the top-level **`content/`** folder and assets in **`public/content/`** — no engine edits needed for normal changes:

```
content/
  about.ts       # paper sheet: bio, portrait pair, disclaimer
  projects.ts    # archive crates + in-world dossier sheet (copy, tech chips, optional link)
  windows.ts     # career chapters: signage title + CRT heading/paragraphs + link
  skills.ts      # skills wall posters (count, names, colours, logos/monogram)
  social.ts      # social plaques (url: null → NO_URL/NO DATA hint)
  validate.ts    # structural validation + soft warnings
  README.md      # detailed field-by-field editing guide (English + فارسی)
public/content/about/  # portrait images (replace files or update paths)
```

**Start here → [`content/README.md`](content/README.md).** It documents every field, soft limits (e.g. up to 8 crates for the 6 m wall, built-in logo keys, how to add a new logo), image replacement, and running `npm run content:check` after edits. Short or long copy is allowed: the validator only errors on structural breakage and warns on readability/fit.

## Project structure

```
content/                  # user-editable data (see content/README.md)
public/
  content/about/          # about portrait pair
  models/                 # wood_table.glb, flashlight.glb, laser_pointer.glb
  draco/                  # DRACO decoder used by the GLB loaders
  textures/               # ground / wall / roof environment textures
  sounds/footsteps/       # CC0 sampled wood footsteps (Kenney Impact Sounds)
app/
  app.vue
  assets/css/glass.css    # shared frosted-glass design tokens + HUD grid
  components/three/
    ThreeCanvas.vue       # scene host
    hud/                  # HudTag/HudSettings/HudHelp/HudFullscreen/TouchControls + touch/* + hints/*
    overlays/             # GlassPanel, SceneStatus, LoadingScreen, SceneError, FpsReadout
  composables/            # useThreeScene, usePlayerControls, playerActions, useFullscreen, ...
  config/three/           # engine/render/lighting/player/quality configs (no content data)
  stores/                 # reactive state (paper, flashlight, device, tv, crate open state, quality...)
  utils/
    audio/                # context, footsteps, devices, neon, door, ambience (+ sfx facade)
    input/                # movement + touch helpers
    three/
      initStage.ts        # staged async bootstrap + warm-up renders
      createTickDriver.ts # per-frame gameplay systems (with tickDecisions helpers)
      layout/             # windowLayout (corridor geometry driven by window count)
      player/             # player, look, flashlight, laser pointer model/aim/targets
      quality.ts          # apply a quality preset to the live scene (bloom + shadows)
      textures/           # canvas generators: paper, portrait glitch, skills logos, posters,
                          #   crate labels/wood, project dossier sheets
      objects/
        stage/            # createStageEnvironment + stageStreaming
        room/             # createRoom + textures/walls/windowWall/brightRoomLamp/skirting
        hallDoor/         # createHallDoor + doorKit/frame/panels/sensors
        windows/          # createWindows + windowFrames/tvContentTexture/staticFrames/
                          #   titleTexture/tvScreenState/cartRail/createBroadcastCart
        props/            # desk, paper, neon, picture frames + fluorescent, crates, signs, starfield
tests/unit/               # Vitest suites mirroring app structure
docs/                     # architecture + verification workflow
```

More detail: [`docs/architecture.md`](docs/architecture.md) and
[`docs/verification.md`](docs/verification.md).

## Testing

```bash
npm test                 # full suite (Vitest + jsdom)
npm run content:check    # content validator convenience wrapper
./node_modules/.bin/nuxi typecheck
npm run build
```

The suite covers the paper state machine, content validation, gallery TV/channel scroll, cart/rails and window materials, window-wall flush placement (regression), sliding door geometry/sensor hysteresis, archive crate hover + in-world open choreography (slide, lid, sheet, raycast targets, pointer lock stays captured), project dossier canvas textures in both locales, laser raycast targets + corridor impact, flashlight↔laser strict XOR swap, visibility-only streaming sections, lighting budget/shadows, two quality tiers (Low optimized / High maximum fidelity) + persisted setting, async asset readiness (models/textures/portraits), dual pre-baked room-lamp shadow maps, flashlight constant light-count and shadow gating, audio mute/footstep logic, touch movement/ACT labels and fullscreen state.

## Credits & licenses

- **Footstep samples:** Kenney "Impact Sounds" (CC0) — trimmed/level-matched mono WAVs in `public/sounds/footsteps/` (see the README alongside them); a procedural fallback synth is kept for load failure.
- **3D models:** `wood_table.glb`, `flashlight.glb`, `laser_pointer.glb` — supplied project assets; keep/replace according to their original licenses.
- **Textures:** environment ground/wall/roof images and procedural canvas artwork generated at runtime.
- **About portraits:** fictional sample images for the Folany persona; replace with your own.
- **PostgreSQL logo:** official Slonik mark traced into `postgresqlLogoGeometry.ts` (used on the PostgreSQL skill poster); other brand marks are drawn procedurally for the portfolio's tech-stack wall.

## License / usage

Private portfolio project. All fictional persona/content is illustrative; replace before using as your own portfolio and check licenses of third-party assets you keep.
