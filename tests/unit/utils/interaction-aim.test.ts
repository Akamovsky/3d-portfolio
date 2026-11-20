import { describe, it, expect } from 'vitest'
import { isAimedAtTarget, nextPaperStateOnInteract } from '~/utils/three/interaction'
import { lookDirection } from '~/utils/three/player/look'

/**
 * Aim tolerance is the second half of the paper interaction check: distance
 * alone let the player pick the paper up with their back turned. These tests
 * pin the yaw convention (forward = -sin(yaw), -cos(yaw), matching body.ts)
 * and the tolerance boundary.
 */
describe('isAimedAtTarget', () => {
  it('accepts a target dead ahead (yaw 0 faces -z)', () => {
    expect(isAimedAtTarget(0, 0, 0, -2, 0, 35)).toBe(true)
  })

  it('rejects a target directly behind the player', () => {
    expect(isAimedAtTarget(0, 0, 0, 2, 0, 35)).toBe(false)
  })

  it('accepts within tolerance and rejects outside it', () => {
    // Target 30 degrees off the forward axis, 2m away.
    const rad = (30 * Math.PI) / 180
    const tx = 2 * Math.sin(rad)
    const tz = -2 * Math.cos(rad)
    expect(isAimedAtTarget(0, 0, tx, tz, 0, 35)).toBe(true)
    expect(isAimedAtTarget(0, 0, tx, tz, 0, 25)).toBe(false)
  })

  it('zero tolerance still accepts a perfectly aligned target', () => {
    expect(isAimedAtTarget(0, 0, 0, -3, 0, 0)).toBe(true)
    expect(isAimedAtTarget(0, 0, 0.01, -3, 0, 0)).toBe(false)
  })

  it('standing exactly on the target counts as aimed (degenerate case)', () => {
    expect(isAimedAtTarget(1.5, -2.5, 1.5, -2.5, 2.1, 10)).toBe(true)
  })

  it('matches the lookDirection yaw convention at arbitrary yaw', () => {
    const yaw = 1.1
    const dir = lookDirection({ yaw, pitch: 0 })
    // Target placed along the actual look direction must be aimed-at.
    expect(isAimedAtTarget(0, 0, dir.x * 3, dir.z * 3, yaw, 5)).toBe(true)
    // ...and the exact opposite must not.
    expect(isAimedAtTarget(0, 0, -dir.x * 3, -dir.z * 3, yaw, 5)).toBe(false)
  })

  it('is rotation-invariant: turning player and target together keeps the result', () => {
    const yaw = 0.7
    const rad = (20 * Math.PI) / 180
    // Target 20 degrees right of forward, expressed in world space for yaw.
    const angle = yaw + rad
    const tx = -3 * Math.sin(angle)
    const tz = -3 * Math.cos(angle)
    expect(isAimedAtTarget(0, 0, tx, tz, yaw, 25)).toBe(true)
    expect(isAimedAtTarget(0, 0, tx, tz, yaw, 15)).toBe(false)
  })
})

describe('nextPaperStateOnInteract', () => {
  it('toggles onDesk -> held -> onDesk while in range', () => {
    expect(nextPaperStateOnInteract('onDesk', true)).toBe('held')
    expect(nextPaperStateOnInteract('held', true)).toBe('onDesk')
  })

  it('never changes state out of range', () => {
    expect(nextPaperStateOnInteract('onDesk', false)).toBe('onDesk')
    expect(nextPaperStateOnInteract('held', false)).toBe('held')
  })
})
