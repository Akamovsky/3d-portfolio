import { describe, it, expect } from 'vitest'
import {
  joystickVector,
  isPortraitViewport,
  isTouchOnlyDevice,
  touchActionLabel,
  resolvePixelRatio,
  type TouchActionContext
} from '~/utils/input/touchControls'
import { rendererConfig } from '~/config/three/renderer.config'
import { createPlayerBody, updatePlayerBody } from '~/utils/three/player/body'
import type { MoveCommand } from '~/utils/input/moveInput'
import { playerConfig } from '~/config/three/player.config'

/**
 * Contract for the touch layer's pure math: the joystick shaping the
 * component feeds into the shared move command, and the analog speed
 * scaling in the movement integrator (booleans unchanged).
 */
describe('joystickVector', () => {
  it('centers at rest and inside the deadzone', () => {
    expect(joystickVector(0, 0, 100)).toEqual({
      axisX: 0,
      axisY: 0,
      magnitude: 0,
      offsetX: 0,
      offsetY: 0
    })
    // 10px of 100px travel = 0.10 < the 0.12 deadzone: no axes, but the
    // thumb still tracks the finger.
    const nudged = joystickVector(10, 0, 100)
    expect(nudged.axisX).toBe(0)
    expect(nudged.magnitude).toBe(0)
    expect(nudged.offsetX).toBe(10)
  })

  it('remaps magnitude past the deadzone so full tilt still reaches 1', () => {
    const half = joystickVector(50, 0, 100)
    // (0.5 - 0.12) / (1 - 0.12) ≈ 0.432
    expect(half.axisX).toBeCloseTo(0.432, 2)
    expect(half.axisY).toBe(0)
  })

  it('maps up to forward and clamps beyond the travel radius', () => {
    const up = joystickVector(0, -100, 100)
    expect(up.axisY).toBe(1)
    expect(up.magnitude).toBe(1)

    const beyond = joystickVector(0, -250, 100)
    expect(beyond.offsetY).toBe(-100)
    expect(beyond.axisY).toBe(1)
  })

  it('keeps diagonal direction instead of clipping per-axis', () => {
    const diagonal = joystickVector(100, 100, 100)
    expect(diagonal.axisX).toBeCloseTo(Math.SQRT1_2, 3)
    expect(diagonal.axisY).toBeCloseTo(-Math.SQRT1_2, 3)
    expect(diagonal.magnitude).toBe(1)
  })

  it('full tilt is walk only — the stick never sprints on its own', () => {
    const full = joystickVector(100, 0, 100)
    expect(full.magnitude).toBe(1)
    expect(full.axisX).toBe(1)
    expect(full).not.toHaveProperty('sprint')
  })

  it('returns a centered vector for degenerate input', () => {
    const centered = {
      axisX: 0,
      axisY: 0,
      magnitude: 0,
      offsetX: 0,
      offsetY: 0
    }
    expect(joystickVector(Number.NaN, 0, 100)).toEqual(centered)
    expect(joystickVector(10, 10, 0)).toEqual(centered)
    expect(joystickVector(10, 10, -5)).toEqual(centered)
  })
})

describe('device + orientation detection', () => {
  const matchesFor =
    (coarse: boolean, noHover: boolean) =>
    (query: string): { matches: boolean } => ({
      matches: query.includes('coarse') ? coarse : query.includes('hover') ? noHover : false
    })

  it('is touch-only only with a coarse pointer AND no hover', () => {
    expect(isTouchOnlyDevice(matchesFor(true, true))).toBe(true)
    expect(isTouchOnlyDevice(matchesFor(true, false))).toBe(false)
    expect(isTouchOnlyDevice(matchesFor(false, true))).toBe(false)
    expect(isTouchOnlyDevice(undefined)).toBe(false)
    expect(
      isTouchOnlyDevice(() => {
        throw new Error('no matchMedia')
      })
    ).toBe(false)
  })

  it('reads portrait strictly as taller than wide', () => {
    expect(isPortraitViewport(390, 844)).toBe(true)
    expect(isPortraitViewport(844, 390)).toBe(false)
    expect(isPortraitViewport(500, 500)).toBe(false)
    expect(isPortraitViewport(Number.NaN, 844)).toBe(false)
  })

  it('resolves desktop pixel ratio at the desktop cap', () => {
    expect(resolvePixelRatio(3, false)).toBe(rendererConfig.maxPixelRatio)
    expect(resolvePixelRatio(1, false)).toBe(1)
  })

  it('resolves touch pixel ratio up to the touch cap, never the desktop 1x', () => {
    expect(playerConfig.touch.maxPixelRatio).toBeGreaterThan(rendererConfig.maxPixelRatio)
    expect(playerConfig.touch.maxPixelRatio).toBeLessThanOrEqual(2)
    expect(resolvePixelRatio(3, true)).toBe(playerConfig.touch.maxPixelRatio)
    expect(resolvePixelRatio(1.5, true)).toBe(1.5)
    expect(resolvePixelRatio(0.5, true)).toBe(1)
  })
})

describe('touchActionLabel (ACT text harmonized with the HUD prompts)', () => {
  const base: TouchActionContext = {
    readerOpen: false,
    paperHeld: false,
    paperInteractable: false,
    boxHovered: false,
    socialHovered: false,
    laserEquipped: false
  }

  it('falls back to LIGHT with the flashlight in hand, ACT with the laser', () => {
    expect(touchActionLabel(base)).toBe('LIGHT')
    expect(touchActionLabel({ ...base, laserEquipped: true })).toBe('ACT')
  })

  it('reader open wins over everything and reads CLOSE (the single closer)', () => {
    expect(
      touchActionLabel({
        ...base,
        readerOpen: true,
        paperHeld: true,
        boxHovered: true,
        socialHovered: true
      })
    ).toBe('CLOSE')
  })

  it('paper states mirror InteractionPrompt wording exactly', () => {
    expect(touchActionLabel({ ...base, paperHeld: true })).toBe('PUT BACK')
    expect(
      touchActionLabel({ ...base, paperInteractable: true, boxHovered: true })
    ).toBe('PICK UP')
  })

  it('crate/social hovers mirror BoxHint/SocialHint wording', () => {
    expect(touchActionLabel({ ...base, boxHovered: true, socialHovered: true })).toBe('VIEW')
    expect(touchActionLabel({ ...base, socialHovered: true })).toBe('VISIT')
    expect(touchActionLabel({ ...base, socialHovered: true, socialAvailable: true })).toBe(
      'VISIT'
    )
    // A plaque with no URL yet reports NO DATA instead of promising a visit.
    expect(touchActionLabel({ ...base, socialHovered: true, socialAvailable: false })).toBe(
      'NO DATA'
    )
  })

  it('in front of a TV window the button reads OPEN LINK (paper still wins)', () => {
    expect(touchActionLabel({ ...base, tvActive: true })).toBe('OPEN LINK')
    expect(
      touchActionLabel({ ...base, tvActive: true, paperInteractable: true })
    ).toBe('PICK UP')
  })
})

describe('analog movement in the body integrator', () => {
  const emptyWorld = { boxes: [] }
  const command = (partial: Partial<MoveCommand>): MoveCommand => ({
    forward: false,
    backward: false,
    left: false,
    right: false,
    sprint: false,
    axisX: 0,
    axisY: 0,
    ...partial
  })

  function settleSpeed(cmd: MoveCommand, yaw = 0): number {
    const body = createPlayerBody(0, 0)
    for (let i = 0; i < 120; i++) updatePlayerBody(body, cmd, yaw, 1 / 60, emptyWorld)
    return Math.hypot(body.velocityX, body.velocityZ)
  }

  it('a half-tilted stick walks at half pace, full tilt at full pace', () => {
    expect(settleSpeed(command({ axisY: 0.5 }))).toBeCloseTo(playerConfig.walkSpeed * 0.5, 1)
    expect(settleSpeed(command({ axisY: 1 }))).toBeCloseTo(playerConfig.walkSpeed, 1)
    expect(settleSpeed(command({ axisX: 1 }))).toBeCloseTo(playerConfig.walkSpeed, 1)
  })

  it('analog sprint reaches sprint speed scaled by magnitude', () => {
    expect(settleSpeed(command({ axisY: 1, sprint: true }))).toBeCloseTo(
      playerConfig.sprintSpeed,
      1
    )
  })

  it('keys and axes sum but clamp to one full tilt (no double speed)', () => {
    expect(settleSpeed(command({ forward: true, axisY: 1 }))).toBeCloseTo(
      playerConfig.walkSpeed,
      1
    )
  })

  it('opposing axes cancel instead of drifting', () => {
    expect(settleSpeed(command({ forward: true, axisY: -1 }))).toBeLessThan(0.01)
  })
})
