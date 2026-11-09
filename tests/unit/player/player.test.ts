import { describe, it, expect } from 'vitest'
import { createPlayerLook, updatePlayerLook, lookDirection } from '~/utils/three/player/look'
import { createPlayerBody, updatePlayerBody } from '~/utils/three/player/body'
import { buildCollisionWorld, collidesAt } from '~/utils/three/collision'
import { playerConfig } from '~/config/three/player.config'
import { environmentConfig } from '~/config/three/environment.config'

const emptyWorld = { boxes: [] }

describe('player look', () => {
  it('starts with configured spawn yaw and pitch', () => {
    const look = createPlayerLook(environmentConfig.spawn.yawDeg)
    const expectedPitch = (environmentConfig.spawn.pitchDeg * Math.PI) / 180
    expect(look.pitch).toBeCloseTo(expectedPitch)
  })

  it('accumulates yaw without limit and clamps pitch', () => {
    const look = createPlayerLook(0)
    look.pitch = 0
    for (let i = 0; i < 1000; i++) updatePlayerLook(look, 0.05, 0.2)
    expect(look.yaw).not.toBe(0)
    const limit = (playerConfig.pitchLimitDeg * Math.PI) / 180
    expect(look.pitch).toBeCloseTo(-limit)
  })

  it('look direction matches yaw/pitch convention', () => {
    const look = createPlayerLook(0)
    look.pitch = 0
    expect(lookDirection(look).z).toBeCloseTo(-1)

    look.yaw = Math.PI
    const backward = lookDirection(look)
    expect(backward.z).toBeCloseTo(1)
  })
})

describe('player movement and collision', () => {
  it('moves forward in the look direction', () => {
    const body = createPlayerBody(0, 0)
    for (let i = 0; i < 120; i++) {
      updatePlayerBody(body, { forward: true, backward: false, left: false, right: false }, 0, 1 / 60, emptyWorld)
    }
    expect(body.z).toBeLessThan(-1)
    expect(Math.abs(body.x)).toBeLessThan(0.001)
  })

  it('strafes sideways relative to yaw', () => {
    const a = createPlayerBody(0, 0)
    const b = createPlayerBody(0, 0)
    for (let i = 0; i < 120; i++) {
      updatePlayerBody(a, { forward: false, backward: false, left: true, right: false }, 0, 1 / 60, emptyWorld)
      updatePlayerBody(b, { forward: false, backward: false, left: false, right: true }, 0, 1 / 60, emptyWorld)
    }
    expect(a.x).toBeLessThan(0)
    expect(b.x).toBeGreaterThan(0)
  })

  it('blocks movement through collision boxes', () => {
    const world = buildCollisionWorld([{ minX: -1, maxX: 1, minZ: 2, maxZ: 4 }])
    const body = createPlayerBody(0, 0)
    for (let i = 0; i < 600; i++) {
      updatePlayerBody(body, { forward: false, backward: true, left: false, right: false }, Math.PI, 1 / 60, world)
    }
    expect(body.z).toBeLessThan(2 - playerConfig.playerRadius)
  })

  it('slides along walls instead of sticking', () => {
    const world = buildCollisionWorld([{ minX: -10, maxX: 0.5, minZ: 2, maxZ: 4 }])
    const body = createPlayerBody(0, 0)
    for (let i = 0; i < 120; i++) {
      updatePlayerBody(body, { forward: false, backward: true, left: false, right: false }, 0, 1 / 60, world)
      updatePlayerBody(body, { forward: false, backward: false, left: true, right: false }, 0, 1 / 60, world)
    }
    expect(body.z).toBeLessThan(2 - playerConfig.playerRadius)
    expect(body.x).toBeLessThan(-0.1)
  })

  it('collidesAt respects the player radius', () => {
    const world = buildCollisionWorld([{ minX: -1, maxX: 1, minZ: -1, maxZ: 1 }])
    expect(collidesAt(0, 1.3, world)).toBe(true)
    expect(collidesAt(0, 1.5, world)).toBe(false)
  })

  it('spawns outside of all collision boxes', () => {
    const world = buildCollisionWorld([
      { minX: -5.2, maxX: 5.2, minZ: -7.2, maxZ: -7 },
      { minX: -5.2, maxX: 5.2, minZ: 7, maxZ: 7.2 },
      { minX: -5.2, maxX: -5, minZ: -7.2, maxZ: 7.2 },
      { minX: 5, maxX: 5.2, minZ: -7.2, maxZ: 7.2 },
      { minX: -0.9, maxX: 0.9, minZ: -2.425, maxZ: -1.575 }
    ])
    expect(
      collidesAt(environmentConfig.spawn.position.x, environmentConfig.spawn.position.z, world)
    ).toBe(false)
  })
})
