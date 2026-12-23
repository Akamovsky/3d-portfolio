import { describe, it, expect } from 'vitest'
import {
  flashlightShadowRebake,
  isInWindowZone,
  isWindowGlowInRange,
  shouldActivateGallery,
  shouldCullCorridorLights,
  shouldPlaySwapClick,
  shouldShowPaperFirstHint,
  resolveZoneHint,
  WINDOW_GLOW_END_MARGIN,
  WINDOW_GLOW_START_MARGIN,
  SKILL_WALL_HINT_Z,
  SKILL_WALL_HINT_MIN_X
} from '~/utils/three/tickDecisions'

/**
 * The tick's pure branches, extracted so they are tested directly
 * (the tick itself needs a live WebGL scene jsdom cannot provide).
 */
describe('tick decisions', () => {
  it('plays the swap click only when the boundary disagrees with the rig', () => {
    expect(shouldPlaySwapClick(true, false)).toBe(true)
    expect(shouldPlaySwapClick(false, true)).toBe(true)
    expect(shouldPlaySwapClick(true, true)).toBe(false)
    expect(shouldPlaySwapClick(false, false)).toBe(false)
  })

  it('window zone bounds are inclusive on both ends', () => {
    // Layout convention: zoneStartX > zoneEndX (corridor runs toward -x).
    expect(isInWindowZone(0, 0, -10)).toBe(true)
    expect(isInWindowZone(-10, 0, -10)).toBe(true)
    expect(isInWindowZone(-5, 0, -10)).toBe(true)
    expect(isInWindowZone(0.5, 0, -10)).toBe(false)
    expect(isInWindowZone(-10.5, 0, -10)).toBe(false)
  })

  it('window glow range extends past the gallery with margins and is inclusive on both ends', () => {
    // Generic bounds: start > end (corridor runs toward -x).
    const start = 0
    const end = -10
    expect(isWindowGlowInRange(start + WINDOW_GLOW_START_MARGIN, start, end)).toBe(true)
    expect(isWindowGlowInRange(start + WINDOW_GLOW_START_MARGIN + 0.01, start, end)).toBe(false)
    expect(isWindowGlowInRange(end - WINDOW_GLOW_END_MARGIN, start, end)).toBe(true)
    expect(isWindowGlowInRange(end - WINDOW_GLOW_END_MARGIN - 0.01, start, end)).toBe(false)
    expect(isWindowGlowInRange(-5, start, end)).toBe(true)

    // Actual layout: hidden at the archive doorway (x ≈ -20.385), so the glow
    // light never overlaps the room lamp's light set.
    const zoneStartX = -9.755
    const zoneEndX = -18.555
    expect(isWindowGlowInRange(-20.385, zoneStartX, zoneEndX)).toBe(false)
    expect(isWindowGlowInRange(-19.5, zoneStartX, zoneEndX)).toBe(true)
    expect(isWindowGlowInRange(-7.5, zoneStartX, zoneEndX)).toBe(false)
    expect(isWindowGlowInRange(-7.9, zoneStartX, zoneEndX)).toBe(true)
  })

  it('culls corridor lights when sealed away, and in Low the moment the player enters the room', () => {
    // Corridor visible & player outside: lights stay on in both tiers.
    expect(shouldCullCorridorLights(true, false, false)).toBe(false)
    expect(shouldCullCorridorLights(true, false, true)).toBe(false)
    // Corridor streamed out (sealed room): lights culled in both tiers.
    expect(shouldCullCorridorLights(false, true, false)).toBe(true)
    expect(shouldCullCorridorLights(false, true, true)).toBe(true)
    // Corridor still visible while reaching the doorway: High keeps lights,
    // Low already culls them as soon as the player is inside the room.
    expect(shouldCullCorridorLights(true, true, false)).toBe(false)
    expect(shouldCullCorridorLights(true, true, true)).toBe(true)
  })

  it('re-bakes the flashlight shadow while the paper moves and on its settle frame', () => {
    // This is the shadow-freeze regression: while the state reads 'onDesk'
    // after the key press, the sheet is still flying — paperMoved keeps the
    // map live; paperMovedPrev adds the exact final bake.
    expect(flashlightShadowRebake(false, false, false, true, false)).toBe(true)
    expect(flashlightShadowRebake(false, false, false, false, true)).toBe(true)
    // Idle frame: nothing moved, no bake.
    expect(flashlightShadowRebake(false, false, false, false, false)).toBe(false)
    // Camera motion and late door/crate settle frames still trigger it.
    expect(flashlightShadowRebake(true, false, false, false, false)).toBe(true)
    expect(flashlightShadowRebake(false, true, false, false, false)).toBe(true)
    expect(flashlightShadowRebake(false, false, true, false, false)).toBe(true)
  })

  it('gallery phase needs an active arrow and reaching the bend', () => {
    expect(shouldActivateGallery('on', -0.4)).toBe(true)
    expect(shouldActivateGallery('activating', -2)).toBe(true)
    expect(shouldActivateGallery('on', -0.39)).toBe(false)
    expect(shouldActivateGallery('off', -2)).toBe(false)
  })

  it('shows the paper-first hint only near the skills wall before the first pickup', () => {
    // On the way down the corridor: no hint yet.
    expect(shouldShowPaperFirstHint(0, 2, false)).toBe(false)
    // In front of the skills wall (main corridor side): hint visible.
    expect(shouldShowPaperFirstHint(0, SKILL_WALL_HINT_Z, false)).toBe(true)
    expect(shouldShowPaperFirstHint(0, -8.5, false)).toBe(true)
    // Once picked up (held or returned), the hint never returns.
    expect(shouldShowPaperFirstHint(0, -8.5, true)).toBe(false)
    // Stepping into the window-gallery branch (x < -1.9) hides it.
    expect(shouldShowPaperFirstHint(SKILL_WALL_HINT_MIN_X, -8.5, false)).toBe(true)
    expect(shouldShowPaperFirstHint(SKILL_WALL_HINT_MIN_X - 0.2, -8.5, false)).toBe(false)
  })
})

describe('nearby-item zone label', () => {
  const base = {
    paperX: 0,
    paperZ: 6.58,
    roomXWest: -29.022,
    roomXEast: -22.022,
    windowZoneStartX: -9.756,
    windowZoneEndX: -18.556
  }

  it('shows the desk/About label near the paper on the desk', () => {
    expect(resolveZoneHint({ ...base, playerX: 0, playerZ: 8.2 })).toBe('about')
    expect(resolveZoneHint({ ...base, playerX: 1.4, playerZ: 6.6 })).toBe('about')
    expect(resolveZoneHint({ ...base, playerX: 0, playerZ: 3.0 })).toBeNull()
  })

  it('shows the skills label from farther down the main corridor', () => {
    expect(resolveZoneHint({ ...base, playerX: 0.2, playerZ: -4.1 })).toBe('skills')
    expect(resolveZoneHint({ ...base, playerX: 0.2, playerZ: -5.6 })).toBe('skills')
    expect(resolveZoneHint({ ...base, playerX: 0.2, playerZ: -8.5 })).toBe('skills')
    // Stepping into hall 2 clears the skills label.
    expect(resolveZoneHint({ ...base, playerX: -2.2, playerZ: -7.0 })).toBeNull()
  })

  it('shows the work-experience label from well before the window gallery', () => {
    expect(resolveZoneHint({ ...base, playerX: -7.5, playerZ: -7.3 })).toBe('career')
    expect(resolveZoneHint({ ...base, playerX: -9.2, playerZ: -7.3 })).toBe('career')
    expect(resolveZoneHint({ ...base, playerX: -17.456, playerZ: -7.3 })).toBe('career')
    expect(resolveZoneHint({ ...base, playerX: -20.5, playerZ: -7.3 })).toBe('career')
    // Before the window zone starts: no label yet.
    expect(resolveZoneHint({ ...base, playerX: -7.0, playerZ: -7.3 })).toBeNull()
  })

  it('shows the projects label from the doorway approach through the archive room', () => {
    expect(resolveZoneHint({ ...base, playerX: -20.9, playerZ: -7.3 })).toBe('projects')
    expect(resolveZoneHint({ ...base, playerX: -22.5, playerZ: -7.3 })).toBe('projects')
    expect(resolveZoneHint({ ...base, playerX: -25.0, playerZ: -7.3 })).toBe('projects')
    expect(resolveZoneHint({ ...base, playerX: -28.0, playerZ: -7.3 })).toBe('projects')
  })

  it('keeps the correct label while interacting even from outside the proximity zone', () => {
    // e.g. a crate aimed at with the laser while the player is still near the door
    expect(resolveZoneHint({ ...base, playerX: -10, playerZ: -7.3 }, 'projects')).toBe(
      'projects'
    )
    // Paper picked up or a window TV active wins over position too.
    expect(resolveZoneHint({ ...base, playerX: 0, playerZ: 8.2 }, 'career')).toBe('career')
    expect(resolveZoneHint({ ...base, playerX: -17, playerZ: -7.3 }, 'about')).toBe('about')
  })
})
