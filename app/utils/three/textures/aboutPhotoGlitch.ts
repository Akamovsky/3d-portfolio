/**
 * Scare-flicker schedule for the About sheet portrait.
 *
 * The sheet rests on the normal portrait for ~1 s, then the creepy variant
 * flashes over it in a short rapid stutter (always landing back on the normal
 * portrait), stays normal for several seconds, and repeats on a fixed cycle.
 * Pure time → mood so it is deterministic in tests and only costs a canvas
 * redraw when the mood actually changes.
 */
export type AboutPhotoMood = 'normal' | 'creepy'

/** Time on the normal portrait before the first flicker burst (~1 s). */
export const ABOUT_PHOTO_FIRST_SCARE_MS = 1000
/** Start-to-start period of the flicker bursts. */
export const ABOUT_PHOTO_GLITCH_CYCLE_MS = 5200

interface FlickerStep {
  mood: AboutPhotoMood
  durationMs: number
}

// Alternating stutter during a burst; ends on normal so the sheet always
// rests on the friendly portrait between scares. Total = 1000 ms.
const GLITCH_BURST: ReadonlyArray<FlickerStep> = [
  { mood: 'creepy', durationMs: 95 },
  { mood: 'normal', durationMs: 70 },
  { mood: 'creepy', durationMs: 150 },
  { mood: 'normal', durationMs: 60 },
  { mood: 'creepy', durationMs: 85 },
  { mood: 'normal', durationMs: 70 },
  { mood: 'creepy', durationMs: 210 },
  { mood: 'normal', durationMs: 80 },
  { mood: 'creepy', durationMs: 130 },
  { mood: 'normal', durationMs: 50 }
]

/** Length of one flicker burst (1 s). */
export const ABOUT_PHOTO_GLITCH_DURATION_MS = GLITCH_BURST.reduce(
  (sum, step) => sum + step.durationMs,
  0
)

/** Which portrait the About sheet shows at `timeMs` since scene start. */
export function aboutPhotoMoodAt(timeMs: number): AboutPhotoMood {
  if (!Number.isFinite(timeMs) || timeMs < ABOUT_PHOTO_FIRST_SCARE_MS) return 'normal'
  const cyclePos = (timeMs - ABOUT_PHOTO_FIRST_SCARE_MS) % ABOUT_PHOTO_GLITCH_CYCLE_MS
  let acc = 0
  for (const step of GLITCH_BURST) {
    if (cyclePos < acc + step.durationMs) return step.mood
    acc += step.durationMs
  }
  return 'normal'
}
