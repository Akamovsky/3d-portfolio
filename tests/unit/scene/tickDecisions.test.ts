import { describe, it, expect } from 'vitest'
import {
  flashlightShadowRebake,
  isInWindowZone,
  shadowRebakeNow,
  shouldActivateGallery,
  shouldPlaySwapClick,
  shouldShowPaperFirstHint,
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

  it('re-bakes the room cube shadow only once when a caster settles, never while moving/idle', () => {
    // Idle stays idle.
    expect(shadowRebakeNow(false, false, false, false)).toBe(false)
    // Motion in progress (either caster) must NOT re-bake the 6-face cube map.
    expect(shadowRebakeNow(true, false, false, false)).toBe(false)
    expect(shadowRebakeNow(false, true, false, false)).toBe(false)
    // Still moving after moving: still no bake.
    expect(shadowRebakeNow(false, true, true, false)).toBe(false)
    // Settle edges: previous frame moved, this frame stopped → exact bake.
    expect(shadowRebakeNow(false, false, true, false)).toBe(true)
    expect(shadowRebakeNow(false, false, false, true)).toBe(true)
  })

  it('window zone bounds are inclusive on both ends', () => {
    // Layout convention: zoneStartX > zoneEndX (corridor runs toward -x).
    expect(isInWindowZone(0, 0, -10)).toBe(true)
    expect(isInWindowZone(-10, 0, -10)).toBe(true)
    expect(isInWindowZone(-5, 0, -10)).toBe(true)
    expect(isInWindowZone(0.5, 0, -10)).toBe(false)
    expect(isInWindowZone(-10.5, 0, -10)).toBe(false)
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
