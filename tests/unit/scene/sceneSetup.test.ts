import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { createScene } from '~/utils/three/createScene'
import { createPerspectiveCamera, updateCameraAspect } from '~/utils/three/createCamera'
import { createLights, addLightsToScene } from '~/utils/three/createLights'
import { getDracoLoader } from '~/utils/three/createDracoLoader'
import { sceneConfig } from '~/config/three/scene.config'
import { cameraConfig } from '~/config/three/camera.config'
import { lightingConfig } from '~/config/three/lighting.config'

describe('scene setup', () => {
  it('background and fog come straight from scene config', () => {
    const scene = createScene()
    expect(scene.background).toBeInstanceOf(THREE.Color)
    expect((scene.background as THREE.Color).getHex()).toBe(
      new THREE.Color(sceneConfig.backgroundColor).getHex()
    )
    if (sceneConfig.fog.enabled) {
      expect(scene.fog).toBeInstanceOf(THREE.Fog)
      const fog = scene.fog as THREE.Fog
      expect(fog.color.getHex()).toBe(new THREE.Color(sceneConfig.fog.color).getHex())
      expect(fog.near).toBe(sceneConfig.fog.near)
      expect(fog.far).toBe(sceneConfig.fog.far)
    } else {
      expect(scene.fog).toBeNull()
    }
  })
})

describe('perspective camera', () => {
  it('uses the configured fov / near / far and the container aspect', () => {
    const camera = createPerspectiveCamera(1600, 900)
    expect(camera.fov).toBe(cameraConfig.fov)
    expect(camera.near).toBe(cameraConfig.near)
    expect(camera.far).toBe(cameraConfig.far)
    expect(camera.aspect).toBeCloseTo(16 / 9, 5)
  })

  it('updateCameraAspect refreshes aspect AND the projection matrix', () => {
    const camera = createPerspectiveCamera(800, 600)
    const before = camera.projectionMatrix.elements.slice()
    updateCameraAspect(camera, 1920, 1080)
    expect(camera.aspect).toBeCloseTo(1920 / 1080, 5)
    expect(camera.projectionMatrix.elements).not.toEqual(before)
  })

  it('degenerate container sizes fall back to aspect 1 (never NaN)', () => {
    const camera = createPerspectiveCamera(0, 0)
    expect(camera.aspect).toBe(1)
    updateCameraAspect(camera, 100, 0)
    expect(camera.aspect).toBe(1)
    expect(Number.isFinite(camera.projectionMatrix.elements[0])).toBe(true)
  })
})

describe('scene lights (3-light budget)', () => {
  it('creates exactly one ambient fill from lighting config', () => {
    const lights = createLights()
    expect(lights.ambient).toBeInstanceOf(THREE.AmbientLight)
    expect(lights.ambient.intensity).toBe(lightingConfig.ambient.intensity)
    expect(lights.ambient.color.getHex()).toBe(
      new THREE.Color(lightingConfig.ambient.color).getHex()
    )
    lights.dispose()
  })

  it('addLightsToScene adds the ambient and nothing else', () => {
    const scene = new THREE.Scene()
    const lights = createLights()
    addLightsToScene(scene, lights)
    const lightChildren = scene.children.filter((c) => (c as THREE.Light).isLight)
    expect(lightChildren).toHaveLength(1)
    expect(lightChildren[0]).toBe(lights.ambient)
    lights.dispose()
  })
})

describe('shared Draco loader', () => {
  it('is a singleton reused across every GLB load', () => {
    expect(getDracoLoader()).toBe(getDracoLoader())
  })

  it('decodes from the locally served /draco/ path (no CDN)', () => {
    const loader = getDracoLoader() as unknown as {
      decoderPaths: { js: string; wasm: string }
    }
    expect(loader.decoderPaths.js).toBe('/draco/draco_wasm_wrapper.js')
    expect(loader.decoderPaths.wasm).toBe('/draco/draco_decoder.wasm')
  })
})
