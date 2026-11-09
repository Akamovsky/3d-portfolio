import { describe, it, expect } from 'vitest'
import { clampPixelRatio, computeAspect } from '~/utils/three/math'

describe('three math utils', () => {
  it('clamps pixel ratio between 1 and max', () => {
    expect(clampPixelRatio(0.5, 2)).toBe(1)
    expect(clampPixelRatio(1.5, 2)).toBe(1.5)
    expect(clampPixelRatio(4, 2)).toBe(2)
  })

  it('computes aspect ratio and guards invalid sizes', () => {
    expect(computeAspect(1920, 1080)).toBeCloseTo(1.7777, 3)
    expect(computeAspect(0, 600)).toBe(1)
    expect(computeAspect(800, 0)).toBe(1)
    expect(computeAspect(-10, 600)).toBe(1)
  })
})
