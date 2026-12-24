# Verification workflow

## Fast checks

Run from the project root (the path contains spaces — quote it in shell commands):

```bash
npm run content:check          # friendly content validator (errors + warnings)
npm test                       # full Vitest suite (jsdom, no WebGL)
./node_modules/.bin/nuxi typecheck
npm run build
```

`npm run build` must complete without warnings that reference missing modules.
Production is served from `.output/`:

```bash
PORT=3000 HOST=0.0.0.0 node .output/server/index.mjs
```

**After every build or `public/` change, restart the server.** Nitro serves
hashed build assets and copies `public/` at build time, so a running server
keeps serving old public images/textures until restarted.

## What to inspect in manual/headless QA

The scene runs at low FPS under headless SwiftShader (~1–4 FPS at 1280×720);
use a fixed 1280×720 viewport for screenshots and wait for frames via the
diagnostics hook:

```js
window.__THREE_GAME_DIAGNOSTICS__.frame
window.__THREE_GAME_DIAGNOSTICS__.player.position // { x, y, z }
window.__THREE_GAME_DIAGNOSTICS__.player.look     // { yaw, pitch }
window.__THREE_GAME_DIAGNOSTICS__.state
// { flashlight, brightness, paper, paperEverPicked, paperFirstHint,
//   aboutPhotoMood, neon, quality, qualitySetting }
```

Recommended spot checks:

1. **Load & spawn**: staged full-page loader completes; desk sheet visible with
   the About portrait pair; no console errors; FPS pill appears on desktop only.
2. **Paper flow**: `E`/ACT picks the sheet up (reading pose, creepy flicker
   loop), returns it to the desk (arrow 1 unlocks at the bend). Approaching the
   skills wall without ever picking it up shows the `PAPER FIRST` hint; after
   the first pickup it never returns.
3. **Content replacement**: replace a portrait in `public/content/about/` (or
   change paths in `content/about.ts`), rebuild, hard-refresh and confirm the
   new normal/creepy images render on the held sheet (use the freeze trick
   below so the scare loop cannot advance between mood check and capture:
   CDP `Page.setWebLifecycleState` frozen while taking the screenshot).
4. **Window gallery**: clear glass shows pure black starfield + stars (no
   grey film), title decals are text-only, CRT screen scrolls with ↑/↓ and
   `Enter` opens its link, cart rides the rail with wheels resting on it.
   On touch (e.g. 844×390 with `hasTouch`/`isMobile`), facing a window shows
   the compact bottom `TV ↑ ↓ Visit ↗` pill; its buttons scroll and open the
   active chapter link.
5. **Hall door**: slides open on proximity from either side with roller-shutter
   sfx; closed leaves block the room lamp; streaming hides hall2 behind the
   sealed leaf and unloads the room out in the gallery.
6. **Archive room**: warm flickering ceiling lamp; crate hover lifts/brightens
   the label, and click/`E`/`ACT` opens the selected crate in-world — it slides
   forward, its lid lifts aside and a parchment dossier sheet rises inside with
   the project title, full copy, stack chips and link (crisp in both locales;
   pointer lock stays captured so the view never unlocks). The laser beam/dot
   suppress while reading; `E`/click/`ACT` closes, and the proximity zone label
   hides while open. On desktop `Enter` opens the open project's link; on touch
   a compact top `Visit project ↗` pill opens it. Laser pointer swaps strictly
   with flashlight, impact dot appears on crates, walls, floor, ceiling and
   (from the doorway band) down the gallery corridor; social plaques without a
   URL report `NO DATA` and taps/clicks are inert, while a plaque with a live
   URL (GitHub in the sample data) shows `VISIT` and opens it on click / touch
   `ACT`.
7. **Settings & graphics quality**: gear disc opens the Settings panel with
   only **Low / High** + Sound On/Off (`portfolio:quality:v3`, default High).
   Clicking the other mode persists it and reloads the scene so materials are
   rebuilt. High: original PBR/Physical materials + full textures, DPR up to
   3× (DPR 3 mobile → 960×540 canvas for 320×180 CSS), uncapped bloom,
   2048²/1024² shadows, anisotropy 16. Low: Lambert/Phong + half-res
   wood/contact textures, DPR cap 2× (640×360 at the same viewport),
   640×360 bloom, 1024²/512² shadows. Fonts/text stay crisp in both. Help
   lists the gear but no longer has its own sound toggle.
8. **Asset loading**: the 6-stage initial loader includes `Loading models &
   textures` and waits for the desk/flashlight/laser GLBs, About portrait pair
   and cached wall/floor/ceiling textures before finishing; delaying `/models/*`
   requests keeps the loader up and the scene appears complete on the first
   ready frame (no late model pop-in).
9. **Door / room frame rate**: approaching the automatic door swaps the room
   lamp's pre-baked closed/open cube shadow map (two PointLights, one visible;
   no runtime 6-face cube-shadow re-bake). All light-count shader variants are
   compiled and drawn during the loading warm-up (program count stays constant
   through the whole paper → arrow → gallery → door → room path). Flashlight
   shadow passes are skipped while the beam is off/zone-locked/holstered.
   Approaching the door should show no shader-compile or shadow-bake frame
   cliff; no console errors entering/leaving the room.
10. **Content validation**: `npm run content:check` passes on the shipped dataset
   with no errors/warnings; short custom copy produces warnings only, not
   errors.

## Debug tips

- Headless browser flags used in previous QA:
  `--no-sandbox --disable-dev-shm-usage --enable-unsafe-swiftshader --use-angle=swiftshader --ignore-gpu-blocklist`.
- `page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__.frame)` is the most
  reliable frame boundary; wait 2–3 frames after viewport changes.
- For screenshots of time-varying states (About mood, TV transition), check the
  store/diagnostic value first, then freeze page lifecycle for capture.
- If a page is blank after `npm run build`, confirm the server was restarted
  (stale `.output` manifest causes hashed entry JS 404s).
- jsdom has no canvas 2D contexts: every canvas/texture builder must guard
  `typeof document === 'undefined'` and `ctx == null` so tests can construct
  scene rigs.

## Content QA

`content/validate.ts` separates structural errors (empty required fields,
duplicate ids, malformed colours/URLs) from soft warnings (copy length,
missing built-in logo, wall capacity >8 crates, >12 skills, >6 plaques, etc.).
`npm run content:check` exits non-zero only on errors. Keep the sample dataset
warning-free; custom datasets are allowed to carry warnings.
