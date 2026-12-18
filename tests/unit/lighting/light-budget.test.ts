import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { createStageEnvironment } from '~/utils/three/objects/stage/createStageEnvironment'

/**
 * Light budget guard.
 *
 * three.js compiles the light count into the fragment shader, so every light in
 * the scene costs a full light evaluation on every fragment of every surface —
 * even when its intensity is 0. This scene is fill-rate bound, so the light
 * count is the single biggest per-pixel cost and the thing that made walking up
 * to the desk drop frames.
 *
 * The budget was 15 lights (1 ambient + 1 spot + 13 point). It became 11
 * (1 ambient + 1 spot + 9 point): the window gallery's per-window lights were
 * pooled into one, and the neon arrows went to one segment light each, while
 * the fluorescent fixture was deliberately kept at its original four. The
 * bright room beyond the far door adds exactly one ceiling lamp — its
 * brightness comes from that lamp + an emissive panel + a light-colored shell.
 *
 * 2026-11: the laser pointer's two red lights (impact + beam fill) were
 * merged into one point light that rides the impact/midpoint, and the
 * fluorescent fixture went from four segment lights to two wide-spaced ones
 * (same total brightness). The budget is now 10 total (1 ambient + 1 spot +
 * 8 point) to keep per-fragment lighting cheap on phones. No other new scene
 * lights without re-running this conversation.
 */
const MAX_POINT_LIGHTS = 8
const MAX_TOTAL_LIGHTS = 10

describe('scene light budget', () => {
  it('stays within the per-fragment light budget', () => {
    const camera = new THREE.PerspectiveCamera()
    const env = createStageEnvironment(camera)

    const counts = { ambient: 0, spot: 0, point: 0, other: 0 }
    env.root.traverse((obj) => {
      if ((obj as THREE.AmbientLight).isAmbientLight) counts.ambient++
      else if ((obj as THREE.SpotLight).isSpotLight) counts.spot++
      else if ((obj as THREE.PointLight).isPointLight) counts.point++
      else if ((obj as THREE.Light).isLight) counts.other++
    })

    // The flashlight and inspection light live on the camera, not env.root.
    const cameraLights: string[] = []
    camera.traverse((obj) => {
      if ((obj as THREE.SpotLight).isSpotLight) cameraLights.push('spot')
      else if ((obj as THREE.PointLight).isPointLight) cameraLights.push('point')
    })

    const totalPoint = counts.point + cameraLights.filter((l) => l === 'point').length
    const totalSpot = counts.spot + cameraLights.filter((l) => l === 'spot').length
    const total = counts.ambient + totalPoint + totalSpot + counts.other

    expect(totalPoint).toBeLessThanOrEqual(MAX_POINT_LIGHTS)
    expect(total).toBeLessThanOrEqual(MAX_TOTAL_LIGHTS)

    env.dispose()
  })

  it('allocates one pooled glow light for the whole window gallery', () => {
    const camera = new THREE.PerspectiveCamera()
    const env = createStageEnvironment(camera)

    // Every window reports the same light instance — N windows, 1 light.
    const lights = new Set(env.windows.windows.map((w) => w.glowLight))
    expect(lights.size).toBe(1)
    expect(env.windows.windows.length).toBeGreaterThan(1)

    env.dispose()
  })
})
