import { LOW_RENDER_SCALE } from '~/config/three/quality.config'

export interface LowRenderScaleState {
  scale: number
  lowStreak: number
  highStreak: number
}

export function createLowRenderScaleState(): LowRenderScaleState {
  return { scale: LOW_RENDER_SCALE.max, lowStreak: 0, highStreak: 0 }
}

/**
 * Pure per-FPS-sample decision for Low-mode adaptive resolution.
 * - after `samplesToDrop` consecutive samples below 55 FPS, step scale down
 *   (down to 0.6), so a short one-off hitch doesn't immediately soften;
 * - after `samplesToRaise` samples above 59 FPS, step scale back up slowly
 *   (up to 1) with hysteresis to prevent oscillation.
 */
export function stepLowRenderScale(
  state: LowRenderScaleState,
  fps: number,
  active: boolean
): LowRenderScaleState {
  if (!active) return createLowRenderScaleState()
  let { scale, lowStreak, highStreak } = state
  if (!Number.isFinite(fps) || fps <= 0) {
    return { scale, lowStreak: 0, highStreak: 0 }
  }
  if (fps < LOW_RENDER_SCALE.dropBelowFps) {
    lowStreak += 1
    highStreak = 0
  } else if (fps > LOW_RENDER_SCALE.raiseAboveFps) {
    highStreak += 1
    lowStreak = 0
  } else {
    lowStreak = 0
    highStreak = 0
  }
  if (lowStreak >= LOW_RENDER_SCALE.samplesToDrop) {
    if (scale > LOW_RENDER_SCALE.min) {
      scale = Math.max(LOW_RENDER_SCALE.min, Number((scale - LOW_RENDER_SCALE.stepDown).toFixed(2)))
    }
    lowStreak = 0
  }
  if (highStreak >= LOW_RENDER_SCALE.samplesToRaise) {
    if (scale < LOW_RENDER_SCALE.max) {
      scale = Math.min(LOW_RENDER_SCALE.max, Number((scale + LOW_RENDER_SCALE.stepUp).toFixed(2)))
    }
    highStreak = 0
  }
  return { scale, lowStreak, highStreak }
}
