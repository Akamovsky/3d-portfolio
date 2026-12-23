import { afterEach, describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { createStageEnvironment } from '~/utils/three/objects/stage/createStageEnvironment'
import { QUALITY_STORAGE_KEY } from '~/config/three/quality.config'
import { resetQualityState, setQualitySetting } from '~/stores/qualityState'

afterEach(() => {
  try {
    window.localStorage.removeItem(QUALITY_STORAGE_KEY)
  } catch {
    // jsdom storage may be unavailable
  }
  resetQualityState()
})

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
 * 2026-11: the laser pointer now carries TWO red point lights (impact spill +
 * beam fill) so it illuminates what it hits — an explicit product request.
 * They live on the scene-attached beam group; the budget is 13 (1 ambient +
 * 1 spot + 11 point). No other new scene lights without this conversation.
 */
const MAX_POINT_LIGHTS = 12
const MAX_TOTAL_LIGHTS = 14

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

  it('Low tier stays under budget and starts with optional fill lights culled', () => {
    setQualitySetting('low')
    const camera = new THREE.PerspectiveCamera()
    const env = createStageEnvironment(camera)

    const counts = { ambient: 0, spot: 0, point: 0, other: 0 }
    env.root.traverse((obj) => {
      const light = obj as THREE.Light
      if (!light.isLight || !light.visible) return
      if ((obj as THREE.AmbientLight).isAmbientLight) counts.ambient++
      else if ((obj as THREE.SpotLight).isSpotLight) counts.spot++
      else if ((obj as THREE.PointLight).isPointLight) counts.point++
      else counts.other++
    })
    // Inspection light lives on the camera; it is culled while on the desk.
    camera.traverse((obj) => {
      const light = obj as THREE.Light
      if (!light.isLight || !light.visible) return
      if ((obj as THREE.PointLight).isPointLight) counts.point++
      else if ((obj as THREE.SpotLight).isSpotLight) counts.spot++
      else counts.other++
    })
    const total = counts.ambient + counts.spot + counts.point + counts.other
    expect(total).toBeLessThanOrEqual(MAX_TOTAL_LIGHTS)
    expect(counts.point).toBeLessThanOrEqual(MAX_POINT_LIGHTS)

    // Low fixture: two segment lights, not four.
    expect(env.frames.fluorescent.segmentLights).toHaveLength(2)
    expect(env.windows.glowLight.visible).toBe(false)
    expect(env.paper.inspectionLight.light.visible).toBe(false)

    env.dispose()
  })
})
