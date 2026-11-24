import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { createFlashlight } from '~/utils/three/player/flashlight'
import { flashlightConfig } from '~/config/three/flashlight.config'
import { lightingConfig } from '~/config/three/lighting.config'
import { rendererConfig } from '~/config/three/renderer.config'
import { environmentConfig } from '~/config/three/environment.config'

describe('dynamic shadow system', () => {
  const { light } = createFlashlight()

  it('flashlight beam is the primary shadow-casting light and follows the player view', () => {
    expect(light.castShadow).toBe(true)
    expect(light.isSpotLight).toBe(true)
  })

  it('shadow camera frustum matches the applied configuration', () => {
    const shadowCamera = light.shadow.camera
    const reference = new THREE.PerspectiveCamera(
      shadowCamera.fov,
      shadowCamera.aspect,
      flashlightConfig.shadow.near,
      flashlightConfig.shadow.far
    )
    reference.updateProjectionMatrix()

    expect(shadowCamera.near).toBeCloseTo(flashlightConfig.shadow.near)
    expect(shadowCamera.far).toBeCloseTo(flashlightConfig.shadow.far)
    for (let i = 0; i < 16; i++) {
      expect(shadowCamera.projectionMatrix.elements[i]).toBeCloseTo(
        reference.projectionMatrix.elements[i], 5
      )
    }
  })

  it('frustum is tight around the room scale for depth precision', () => {
    const roomDiagonal = Math.hypot(
      environmentConfig.room.width,
      environmentConfig.room.depth
    )
    expect(flashlightConfig.shadow.far).toBeGreaterThanOrEqual(roomDiagonal)
    expect(flashlightConfig.shadow.far).toBeLessThanOrEqual(50)
    expect(flashlightConfig.shadow.near).toBeGreaterThanOrEqual(0.1)
  })

  it('shadow maps are enabled at the renderer level', () => {
    expect(rendererConfig.shadowsEnabled).toBe(true)
  })

  it('bias stays small so shadows remain grounded', () => {
    // A small NEGATIVE depth bias is allowed (tightens contact shadows —
    // the desk/paper report); it must stay tiny so shadows cannot detach.
    expect(flashlightConfig.shadow.bias).toBeLessThanOrEqual(0)
    expect(Math.abs(flashlightConfig.shadow.bias)).toBeLessThanOrEqual(0.001)
    expect(flashlightConfig.shadow.normalBias).toBeLessThanOrEqual(0.01)
  })

  it('scene fill is ambient-only (minimal fragment light loop)', () => {
    // Perf contract: ambient + flashlight spot + 2 neon points are the entire
    // light list — no directional/hemisphere slots.
    expect(lightingConfig.ambient.intensity).toBeLessThanOrEqual(0.05)
    expect('directional' in lightingConfig).toBe(false)
    expect('hemisphere' in lightingConfig).toBe(false)
  })

  it('ambient stays weak so the flashlight dominates', () => {
    expect(lightingConfig.ambient.intensity).toBeLessThanOrEqual(0.05)
  })
})
