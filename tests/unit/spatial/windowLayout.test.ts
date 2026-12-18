import { describe, it, expect } from 'vitest'
import { windowItems, windowsLayoutConfig } from '~~/content/windows'
import { computeWindowLayout } from '~/utils/three/layout/windowLayout'

describe('window series layout math (data-driven corridor extension)', () => {
  it('derives the corridor length from the number of windows', () => {
    const four = computeWindowLayout(windowItems, windowsLayoutConfig)
    expect(four.count).toBe(4)
    // Base length × the one-third hallway extension + the far-end vestibule
    const base =
      windowsLayoutConfig.startAfterJunction -
      2 +
      4 * windowsLayoutConfig.pitch +
      windowsLayoutConfig.westMargin
    expect(four.corridorLength).toBeCloseTo(base * (4 / 3) + windowsLayoutConfig.endExtension, 4)
    expect(four.westEndX).toBe(-(2 + four.corridorLength))

    // The vestibule extends the tail only — the window zone stays put
    const noVestibule = { ...windowsLayoutConfig, endExtension: 0 }
    const baseline = computeWindowLayout(windowItems, noVestibule)
    expect(four.zoneStartX).toBeCloseTo(baseline.zoneStartX, 6)
    expect(four.zoneEndX).toBeCloseTo(baseline.zoneEndX, 6)
    expect(four.westEndX).toBeLessThan(baseline.westEndX)

    // More windows → longer corridor
    const eight = computeWindowLayout(
      [...windowItems, ...windowItems.map((w, i) => ({ id: `${w.id}-extra-${i}` }))],
      windowsLayoutConfig
    )
    expect(eight.count).toBe(8)
    expect(eight.corridorLength).toBeGreaterThan(four.corridorLength)
    expect(eight.westEndX).toBeLessThan(four.westEndX)
  })

  it('preserves the base corridor when no windows are configured', () => {
    const empty = computeWindowLayout([], windowsLayoutConfig)
    expect(empty.count).toBe(0)
    expect(empty.corridorLength).toBeCloseTo((7 * 4) / 3 + windowsLayoutConfig.endExtension, 5)
    expect(empty.westEndX).toBeCloseTo(-(2 + (7 * 4) / 3 + windowsLayoutConfig.endExtension), 5)
    expect(empty.windowCentersX).toHaveLength(0)
  })

  it('places the window zone a little after the second arrow, spaced by pitch', () => {
    const layout = computeWindowLayout(windowItems, windowsLayoutConfig)
    // Second arrow tail reaches ~x = -2.85, tip ~x = -3.85; zone starts further west
    expect(layout.zoneStartX).toBeLessThan(-4.5)

    expect(layout.windowCentersX).toHaveLength(layout.count)
    for (let i = 1; i < layout.windowCentersX.length; i++) {
      const spacing = layout.windowCentersX[i - 1] - layout.windowCentersX[i]
      expect(spacing).toBeCloseTo(windowsLayoutConfig.pitch, 5)
    }
    // Zone spans exactly count × pitch
    expect(layout.zoneStartX - layout.zoneEndX).toBeCloseTo(layout.count * windowsLayoutConfig.pitch, 5)
    // Glazing vertical placement
    expect(layout.sillY).toBe(windowsLayoutConfig.sillHeight)
    expect(layout.headY).toBe(windowsLayoutConfig.sillHeight + windowsLayoutConfig.windowHeight)
    expect(layout.centerY).toBeCloseTo((layout.sillY + layout.headY) / 2, 5)
  })
})
