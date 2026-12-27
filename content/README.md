# Content guide / راهنمای محتوا

Everything a visitor reads or interacts with in the walkthrough comes from this
folder and `public/content/`. No component or engine code needs editing for
normal content changes. After editing, run `npm run content:check` (friendly
validator) and `npm test`.

همهٔ متن‌ها، لینک‌ها، عکس‌ها و اسم‌ها از همین پوشه و `public/content/` خوانده
می‌شوند؛ برای تغییر محتوای معمولی لازم نیست کد صحنه را دست بزنید. بعد از
ویرایش `npm run content:check` و سپس `npm test` را اجرا کنید.

| فایل | Where it appears / کجا دیده می‌شود |
|---|---|
| `about.ts` | The paper sheet on the desk and the full-screen sheet when picked up (bio, portrait pair, disclaimer). / برگهٔ روی میز و حالت خواندن آن: بیو، عکس عادی/ترسناک و متن سلب‌مسئولیت. |
| `projects.ts` | Wooden archive crates in the bright room + the in-world dossier sheet (title, paragraphs, tech chips, optional link). / جعبه‌های آرشیو اتاق روشن و برگهٔ پروژه در صحنه. |
| `windows.ts` | Career chapters behind the gallery windows: signage title and the CRT screen's heading/paragraphs + optional link. / پنجره‌های گالری و متن تلویزیون هر فصل. |
| `skills.ts` | Tech-stack posters on the wall at the far end of the main corridor. / پوسترهای مهارت‌ها روی دیوار انتهای راهروی اصلی. |
| `social.ts` | Three social plaques above the archive crates (hover/click with the laser in the room). / پلاک‌های شبکه‌های اجتماعی بالای جعبه‌ها. |
| `validate.ts` | Structural checks + soft warnings (used by `npm run content:check`). / اعتبارسنجی ساختاری و هشدارهای نرم. |
| `index.ts` | Re-exports everything if you prefer one import. / خروجی یکجا. |

Images live in `public/content/about/`. Replace the files keeping the same names,
or update `photoSrc` / `photoCreepySrc` in `about.ts` (public paths starting
with `/`). `photoCreepySrc` is the variant that flickers in the short scare
loop on the sheet.

عکس‌ها در `public/content/about/` هستند. یا فایل‌ها را با همان اسم جایگزین
کنید، یا مسیر را در `about.ts` عوض کنید. عکس دوم (`photoCreepySrc`) در حلقهٔ
کوتاه ترس روی برگه ظاهر می‌شود. برای جایگزینی عکس‌ها در نسخهٔ production بعد از
تغییر فایل‌ها یک بار `npm run build` و ری‌استارت سرور لازم است.

## Notes & soft limits / نکته‌ها و محدودیت‌های نرم

`validate.ts` errors only for things that would actually break the scene
(empty required fields, duplicate ids, malformed colours or URLs). Everything
else is a warning, so your own copy is never rejected for being shorter or
longer than the sample.

- **About:** 1–4 paragraphs fit comfortably; only the first 2 disclaimer lines
  are printed. Heading and paragraphs are auto-wrapped; very long bios shrink
  or crowd the sheet (warning above ~900 characters).
- **Projects:** 1–8 crates fit the 6 m archive wall (more than 8 overflow the
  wall). Titles should stay short (~16 chars) for the crate label; paragraphs
  are auto-fitted on the crate's in-world dossier sheet; 3–6 tech chips fit
  one line cleanly. `link` is optional and must be `https://` (or `http://`).
- **Windows:** add/remove entries and the corridor physically grows or shrinks
  — there is no fixed count. Titles are uppercase and auto-shrink on the
  signage decal; TV headings auto-fit and paragraphs word-wrap + scroll (9
  lines at a time with ↑/↓ keys, Enter/click on desktop, vertical drag on
  touch). `link` is optional.
- **Skills:** the poster grid is generated from the list; up to 30 posters fit
  the end wall (the grid switches to 5–6 columns and scales uniformly to clear
  the ceiling fixture). Each entry has an `enabled: true / false` toggle in
  `content/skills.ts` — set it to `false` to hide that poster in both English
  and Persian (the Persian copy inherits visibility by `id`). If `id` is one of
  the built-in logo keys it draws that mark; any other id is valid and falls
  back to a letter monogram (a warning reminds you). Built-in keys: `vue`,
  `nuxt`, `typescript`, `threejs`, `nodejs`, `tailwind`, `react`, `postgresql`,
  `redis`, `docker`, `nextjs`, `svelte`, `angular`, `vite`, `astro`, `redux`,
  `sass`, `python`, `go`, `rust`, `java`, `nestjs`, `mongodb`, `graphql`,
  `kubernetes`, `terraform`, `aws`, `nginx`, `linux`, `githubactions`. To add a
  permanent logo, add a drawer in `app/utils/three/textures/skillLogos.ts`
  (see README there). / در `content/skills.ts` هر مهارت یک کلید
  `enabled: true/false` دارد؛ مقدار `false` آن را از دیوار مهارت‌ها در هر دو
  زبان حذف می‌کند.
- **Social:** one plaque per `enabled: true` entry above the crates (about 6
  fit the wall). `url: null` keeps the plaque visible with a `NO DATA` hint
  and a safe, inert click until you have a real profile URL — no need to
  hide the plaque. Set a real URL to make it clickable.

Run `npm run content:check` while editing. It prints errors/warnings and exits
non-zero only for errors. Then run `npm test` for the full suite.

## Premium sample notice

The committed dataset (persona **Folany**, projects, career chapters and
social links) is fictional sample content for demonstration; keep or replace
the disclaimer in `about.ts` as appropriate for your own data.
