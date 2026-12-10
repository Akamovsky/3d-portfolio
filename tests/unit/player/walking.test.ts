import { describe, it, expect, beforeEach, vi } from 'vitest'
import * as THREE from 'three'
import { createPlayer } from '~/utils/three/player/createPlayer'
import { playerConfig } from '~/config/three/player.config'
import { flashlightConfig } from '~/config/three/flashlight.config'
import {
  playFootstep,
  playFlashlightClick,
  playNeonFlicker,
  playNeonIgnition
} from '~/utils/audio/sfx'
import {
  useFlashlightState,
  toggleFlashlight,
  resetFlashlightState,
  setFlashlightBrightness
} from '~/stores/flashlightState'
import {
  useNeonState,
  activateNeon,
  resetNeonState
} from '~/stores/neonState'

const emptyWorld = { boxes: [] }

describe('walking effect & camera head-bobbing', () => {
  it('stationary camera sits exactly at eyeHeight with zero lateral sway', () => {
    const camera = new THREE.PerspectiveCamera()
    const player = createPlayer(camera, emptyWorld)

    player.update({ forward: false, backward: false, left: false, right: false }, 0.016)
    player.syncCamera()

    expect(camera.position.y).toBeCloseTo(playerConfig.eyeHeight, 4)
    expect(camera.position.x).toBeCloseTo(player.body.x, 4)
    expect(camera.rotation.z).toBeCloseTo(0, 4)
  })

  it('moving forward produces smooth subtle vertical bobbing and horizontal sway', () => {
    const camera = new THREE.PerspectiveCamera()
    const player = createPlayer(camera, emptyWorld)

    const yPositions: number[] = []
    const xOffsets: number[] = []

    // Walk forward for ~1.5 seconds
    for (let i = 0; i < 90; i++) {
      player.update({ forward: true, backward: false, left: false, right: false }, 1 / 60)
      player.syncCamera()
      yPositions.push(camera.position.y)
      xOffsets.push(camera.position.x - player.body.x)
    }

    const minY = Math.min(...yPositions)
    const maxY = Math.max(...yPositions)
    const maxOffset = Math.max(...xOffsets.map(Math.abs))

    // Bobbing is active within configured bounds
    const bobHeight = maxY - minY
    expect(bobHeight).toBeGreaterThan(0.01)
    expect(bobHeight).toBeLessThanOrEqual(playerConfig.bobbing.verticalAmplitude * 2.5)

    // Lateral sway is subtle
    expect(maxOffset).toBeGreaterThan(0.002)
    expect(maxOffset).toBeLessThanOrEqual(playerConfig.bobbing.horizontalAmplitude * 2.0)
  })

  it('movement speed is tuned to a natural walking pace (not running)', () => {
    expect(playerConfig.walkSpeed).toBeGreaterThanOrEqual(1.2)
    expect(playerConfig.walkSpeed).toBeLessThanOrEqual(1.6)
  })

  it('footstep cadence matches natural human walking frequency (~1.8 steps/s)', () => {
    const stepsPerSecond = playerConfig.bobbing.frequency / Math.PI
    expect(stepsPerSecond).toBeGreaterThanOrEqual(1.6)
    expect(stepsPerSecond).toBeLessThanOrEqual(2.1)
  })

  it('head-bob smoothly settles back to rest when movement stops', () => {
    const camera = new THREE.PerspectiveCamera()
    const player = createPlayer(camera, emptyWorld)

    // Move first
    for (let i = 0; i < 60; i++) {
      player.update({ forward: true, backward: false, left: false, right: false }, 1 / 60)
      player.syncCamera()
    }

    // Stop moving and simulate decay
    for (let i = 0; i < 90; i++) {
      player.update({ forward: false, backward: false, left: false, right: false }, 1 / 60)
      player.syncCamera()
    }

    expect(camera.position.y).toBeCloseTo(playerConfig.eyeHeight, 3)
    expect(camera.position.x).toBeCloseTo(player.body.x, 3)
    expect(camera.rotation.z).toBeCloseTo(0, 3)
  })
})

describe('sound effects (SFX)', () => {
  beforeEach(() => {
    resetFlashlightState()
    resetNeonState()
  })

  it('procedural audio functions run safely without errors in any environment', () => {
    expect(() => playFootstep(true)).not.toThrow()
    expect(() => playFootstep(false)).not.toThrow()
    expect(() => playFlashlightClick(true)).not.toThrow()
    expect(() => playFlashlightClick(false)).not.toThrow()
    expect(() => playNeonFlicker()).not.toThrow()
    expect(() => playNeonIgnition()).not.toThrow()
  })

  it('toggling flashlight triggers click audio and flips state', () => {
    const state = useFlashlightState()
    const initial = state.enabled.value

    toggleFlashlight()
    expect(state.enabled.value).toBe(!initial)

    toggleFlashlight()
    expect(state.enabled.value).toBe(initial)
  })

  it('setFlashlightBrightness sets absolute brightness within configured bounds', () => {
    const state = useFlashlightState()
    const { min, max } = flashlightConfig.brightness
    expect(setFlashlightBrightness(1.6)).toBe(1.6)
    expect(state.brightness.value).toBe(1.6)
    expect(setFlashlightBrightness(99)).toBe(max)
    expect(setFlashlightBrightness(-5)).toBe(min)
    // NaN keeps the current value instead of poisoning the beam.
    expect(setFlashlightBrightness(Number.NaN)).toBe(min)
  })

  it('first arrow is off by default, turns on with activateArrow1, and turns off when gallery activates', () => {
    const state = useNeonState()
    expect(state.neon.value).toBe('off')
    expect(state.arrow1.value).toBe('off')
    expect(state.arrow2.value).toBe('off')
    expect(state.fluorescent.value).toBe('off')

    // Paper returned: arrow 1 turns on
    activateNeon()
    expect(state.arrow1.value).toBe('activating')

    // Player approaches arrow 1: gallery phase activates, turning off arrow 1 and turning on arrow 2 + fluorescent
    activateNeon()
    expect(state.neon.value).toBe('activating')
    expect(state.arrow1.value).toBe('off')
    expect(state.arrow2.value).toBe('activating')
    expect(state.fluorescent.value).toBe('activating')
  })
})

describe('sprint', () => {
  const sprintCommand = {
    forward: true,
    backward: false,
    left: false,
    right: false,
    sprint: true
  }

  it('reaches a proper sprint speed — far beyond the walking pace', () => {
    const camera = new THREE.PerspectiveCamera()
    const player = createPlayer(camera, emptyWorld)

    // ~2s of sprinting forward: velocity converges to the sprint speed
    for (let i = 0; i < 120; i++) {
      player.update(sprintCommand, 1 / 60)
      player.syncCamera()
    }
    const speed = Math.hypot(player.body.velocityX, player.body.velocityZ)
    expect(speed).toBeGreaterThan(playerConfig.walkSpeed * 2.5)
    expect(speed).toBeCloseTo(playerConfig.sprintSpeed, 1)
  })

  it('accelerates through the walk speed, not straight past it', () => {
    const camera = new THREE.PerspectiveCamera()
    const player = createPlayer(camera, emptyWorld)

    // One frame in, the body is still ramping up — real acceleration
    player.update(sprintCommand, 1 / 60)
    const early = Math.hypot(player.body.velocityX, player.body.velocityZ)
    expect(early).toBeLessThan(playerConfig.sprintSpeed)
    expect(early).toBeGreaterThan(0)
  })

  it('bobs faster and harder while sprinting, but stays bounded', () => {
    const camera = new THREE.PerspectiveCamera()
    const player = createPlayer(camera, emptyWorld)

    // Walk reference cadence: count vertical direction changes over 1s
    const walkCommand = {
      forward: true,
      backward: false,
      left: false,
      right: false,
      sprint: false
    }
    for (let i = 0; i < 90; i++) {
      player.update(walkCommand, 1 / 60)
      player.syncCamera()
    }
    let walkTurns = 0
    let lastDy = 0
    for (let i = 0; i < 60; i++) {
      const before = camera.position.y
      player.update(walkCommand, 1 / 60)
      player.syncCamera()
      const dy = camera.position.y - before
      if (lastDy !== 0 && Math.sign(dy) !== Math.sign(lastDy)) walkTurns++
      lastDy = dy
    }

    // Fresh player: sprint cadence over 1s
    const sprintCamera = new THREE.PerspectiveCamera()
    const sprinter = createPlayer(sprintCamera, emptyWorld)
    for (let i = 0; i < 90; i++) {
      sprinter.update(sprintCommand, 1 / 60)
      sprinter.syncCamera()
    }
    let sprintTurns = 0
    lastDy = 0
    for (let i = 0; i < 60; i++) {
      const before = sprintCamera.position.y
      sprinter.update(sprintCommand, 1 / 60)
      sprinter.syncCamera()
      const dy = sprintCamera.position.y - before
      if (lastDy !== 0 && Math.sign(dy) !== Math.sign(lastDy)) sprintTurns++
      lastDy = dy
    }

    expect(sprintTurns).toBeGreaterThan(walkTurns)

    // Bounded: bob range grows with the amplitude boost but never explodes
    sprintCamera.position.y = 0
    let minY = Infinity
    let maxY = -Infinity
    for (let i = 0; i < 90; i++) {
      sprinter.update(sprintCommand, 1 / 60)
      sprinter.syncCamera()
      minY = Math.min(minY, sprintCamera.position.y)
      maxY = Math.max(maxY, sprintCamera.position.y)
    }
    expect(maxY - minY).toBeGreaterThan(playerConfig.bobbing.verticalAmplitude)
    expect(maxY - minY).toBeLessThan(
      playerConfig.bobbing.verticalAmplitude * playerConfig.sprintAmplitudeBoost * 2.5
    )
  })

  it('kicks the field of view wider while sprinting and settles back after', () => {
    const camera = new THREE.PerspectiveCamera()
    const player = createPlayer(camera, emptyWorld)
    const baseFov = camera.fov

    for (let i = 0; i < 120; i++) {
      player.update(sprintCommand, 1 / 60)
      player.syncCamera()
    }
    expect(camera.fov).toBeGreaterThan(baseFov + playerConfig.sprintFovKick * 0.8)

    const stopCommand = {
      forward: false,
      backward: false,
      left: false,
      right: false,
      sprint: false
    }
    for (let i = 0; i < 120; i++) {
      player.update(stopCommand, 1 / 60)
      player.syncCamera()
    }
    expect(camera.fov).toBeCloseTo(baseFov, 4)
  })
})
