import { describe, it, expect } from 'vitest'
import {
  LOW_LIGHT_WARMUP_VARIANTS,
  lowLightVariantKey
} from '~/utils/three/lowLightLadder'

describe('Low-mode precompile light ladder', () => {
  it('has 15 unique variants and the first runs with the flashlight spotlight on', () => {
    expect(LOW_LIGHT_WARMUP_VARIANTS).toHaveLength(15)
    const keys = LOW_LIGHT_WARMUP_VARIANTS.map(lowLightVariantKey)
    expect(new Set(keys).size).toBe(LOW_LIGHT_WARMUP_VARIANTS.length)
    expect(LOW_LIGHT_WARMUP_VARIANTS[0]).toEqual({
      spotOn: true,
      pointCount: 0,
      roomLampShadow: false
    })
  })

  it('covers every reachable spotlight × point-count × room-lamp-shadow combination', () => {
    const covered = new Set(LOW_LIGHT_WARMUP_VARIANTS.map(lowLightVariantKey))
    const expected = [
      // Corridor / gallery / spawn — room lamp off.
      '1:0:0',
      '0:0:0',
      '1:1:0',
      '0:1:0',
      '1:3:0',
      '0:3:0',
      '0:4:0',
      '1:4:0',
      '0:5:0',
      // Archive-room lamp visible (cube shadow adds a point-light shadow slot).
      '1:1:1',
      '0:1:1',
      '0:2:1',
      '0:3:1',
      '1:4:1',
      '0:4:1'
    ]
    expect(covered).toEqual(new Set(expected))
  })

  it('never uses negative or room-only light counts', () => {
    for (const variant of LOW_LIGHT_WARMUP_VARIANTS) {
      expect(variant.pointCount).toBeGreaterThanOrEqual(variant.roomLampShadow ? 1 : 0)
      expect(variant.pointCount).toBeLessThanOrEqual(5)
    }
  })
})
