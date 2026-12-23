import { describe, it, expect } from 'vitest'
import {
  createLowRenderScaleState,
  stepLowRenderScale
} from '~/utils/three/adaptiveResolution'
import { LOW_RENDER_SCALE } from '~/config/three/quality.config'

describe('Low-mode adaptive resolution', () => {
  it('starts at full scale and resets when inactive (High)', () => {
    expect(createLowRenderScaleState().scale).toBe(1)
    const stepped = stepLowRenderScale({ scale: 0.7, lowStreak: 0, highStreak: 0 }, 30, false)
    expect(stepped.scale).toBe(1)
  })

  it('steps down after consecutive low FPS samples and never below the floor', () => {
    let s = createLowRenderScaleState()
    // First low sample: no change yet (avoids reacting to a one-off hitch).
    s = stepLowRenderScale(s, 45, true)
    expect(s.scale).toBe(1)
    // Second consecutive low sample: drops one step.
    s = stepLowRenderScale(s, 45, true)
    expect(s.scale).toBeCloseTo(1 - LOW_RENDER_SCALE.stepDown, 2)
    // Repeated dips eventually clamp at the floor.
    for (let i = 0; i < 20; i++) s = stepLowRenderScale(s, 40, true)
    expect(s.scale).toBe(LOW_RENDER_SCALE.min)
  })

  it('recovers slowly only after sustained high FPS and ignores mid-band noise', () => {
    let s = { scale: LOW_RENDER_SCALE.min, lowStreak: 0, highStreak: 0 }
    for (let i = 0; i < LOW_RENDER_SCALE.samplesToRaise - 1; i++) {
      s = stepLowRenderScale(s, 60, true)
    }
    expect(s.scale).toBe(LOW_RENDER_SCALE.min)
    s = stepLowRenderScale(s, 60, true)
    expect(s.scale).toBeCloseTo(LOW_RENDER_SCALE.min + LOW_RENDER_SCALE.stepUp, 2)
    // Mid-band (56 FPS) resets the raise streak without lowering.
    const before = s.scale
    s = stepLowRenderScale({ ...s, highStreak: 5 }, 57, true)
    expect(s.scale).toBe(before)
    expect(s.highStreak).toBe(0)
  })
})
