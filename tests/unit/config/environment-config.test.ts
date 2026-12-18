import { describe, it, expect } from 'vitest'
import { playerConfig } from '~/config/three/player.config'
import { flashlightConfig } from '~/config/three/flashlight.config'
import { environmentConfig } from '~/config/three/environment.config'
import { cameraConfig } from '~/config/three/camera.config'
import { lightingConfig } from '~/config/three/lighting.config'

describe('stage 01 configuration', () => {
  it('player spawns behind the desk, between the desk and the first wall', () => {
    const { spawn, desk, room } = environmentConfig
    // The character starts behind the desk: spawn on the first-wall side of
    // the desk, inside the walkable gap between desk and wall.
    expect(spawn.position.z).toBeGreaterThan(desk.position.z)
    expect(spawn.position.z).toBeLessThan(room.depth / 2)
    // no clipping with the desk, and room to stand behind it
    const spawnDist = Math.hypot(
      spawn.position.x - desk.position.x,
      spawn.position.z - desk.position.z
    )
    expect(spawnDist).toBeGreaterThan(desk.depth / 2 + playerConfig.playerRadius)
    const standRoom = room.depth / 2 - spawn.position.z
    expect(standRoom).toBeGreaterThan(playerConfig.playerRadius)
    // the desk still backs onto the entrance wall with a walkable gap behind it
    const wallGap = room.depth / 2 - (desk.position.z + desk.depth / 2)
    expect(wallGap).toBeGreaterThan(playerConfig.playerRadius * 2)
    expect(wallGap).toBeLessThan(3)
  })

  it('keeps a clear walking path around the desk', () => {
    const { room, desk } = environmentConfig
    const sideGap = room.width / 2 - desk.width / 2 - Math.abs(desk.position.x)
    expect(sideGap).toBeGreaterThan(playerConfig.playerRadius * 2)
  })

  it('spawn pitch looks down toward the desk surface', () => {
    expect(environmentConfig.spawn.pitchDeg).toBeLessThan(-10)
    expect(environmentConfig.spawn.pitchDeg).toBeGreaterThan(-85)
  })

  it('spawns the player inside the room', () => {
    const { spawn, room } = environmentConfig
    expect(Math.abs(spawn.position.x)).toBeLessThan(room.width / 2 - 0.5)
    expect(Math.abs(spawn.position.z)).toBeLessThan(room.depth / 2 - 0.5)
  })

  it('uses a natural standing eye height', () => {
    expect(playerConfig.eyeHeight).toBeGreaterThan(1.4)
    expect(playerConfig.eyeHeight).toBeLessThan(1.9)
  })

  it('uses positive movement and sensitivity values', () => {
    expect(playerConfig.walkSpeed).toBeGreaterThan(0)
    expect(playerConfig.acceleration).toBeGreaterThan(0)
    expect(playerConfig.lookSensitivity).toBeGreaterThan(0)
    expect(playerConfig.pitchLimitDeg).toBeGreaterThan(0)
    expect(playerConfig.pitchLimitDeg).toBeLessThanOrEqual(90)
  })

  it('paper sits on the desk and fits its surface', () => {
    const { paper, desk } = environmentConfig
    expect(paper.position.y).toBeGreaterThanOrEqual(desk.height - 0.02)
    expect(paper.width).toBeLessThan(desk.width)
    expect(paper.depth).toBeLessThan(desk.depth)
    expect(paper.interactionRange).toBeGreaterThan(0)
    expect(paper.aimToleranceDeg).toBeGreaterThan(0)
  })

  it('flashlight starts on with a realistic handheld cone', () => {
    expect(flashlightConfig.startsOn).toBe(true)
    expect(flashlightConfig.angleDeg).toBeGreaterThan(5)
    expect(flashlightConfig.angleDeg).toBeLessThan(60)
    expect(flashlightConfig.penumbra).toBeGreaterThanOrEqual(0)
    expect(flashlightConfig.penumbra).toBeLessThanOrEqual(1)
    expect(flashlightConfig.intensity).toBeGreaterThan(0)
    expect(flashlightConfig.decay).toBeGreaterThan(0)
  })

  it('flashlight is held in front of the camera', () => {
    expect(flashlightConfig.handOffset.z).toBeLessThan(0)
  })

  it('inspection pose brings the paper close to the camera like a held sheet', () => {
    const pose = environmentConfig.paper.readingPose
    const paper = environmentConfig.paper
    expect(Math.abs(pose.position.z)).toBeGreaterThan(cameraConfig.near)
    const angularHeight =
      2 * Math.atan((paper.depth / 2) / Math.abs(pose.position.z)) * (180 / Math.PI)
    expect(angularHeight).toBeGreaterThan(24)
    expect(angularHeight).toBeLessThan(cameraConfig.fov)
  })

  it('inspection pose centers the paper in the view', () => {
    const pose = environmentConfig.paper.readingPose.position
    expect(pose.x).toBeCloseTo(0, 3)
  })

  it('ambient stays weak but receiving surfaces remain visible for shadow contrast', () => {
    expect(lightingConfig.ambient.intensity).toBeGreaterThan(0.02)
    expect(lightingConfig.ambient.intensity).toBeLessThanOrEqual(0.2)
  })

  it('camera uses sane projection values', () => {
    expect(cameraConfig.fov).toBeGreaterThan(30)
    expect(cameraConfig.near).toBeGreaterThan(0)
    expect(cameraConfig.far).toBeGreaterThan(cameraConfig.near)
  })
})
