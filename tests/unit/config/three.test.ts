import { describe, it, expect } from 'vitest'
import { sceneConfig } from '~/config/three/scene.config'
import { cameraConfig } from '~/config/three/camera.config'
import { rendererConfig } from '~/config/three/renderer.config'
import { lightingConfig } from '~/config/three/lighting.config'
import { THREE_COLORS, RENDER } from '~/config/three/constants'

describe('three config', () => {
  it('scene config has valid background color and fog range', () => {
    expect(sceneConfig.backgroundColor).toBe(THREE_COLORS.background)
    expect(sceneConfig.fog.far).toBeGreaterThan(sceneConfig.fog.near)
  })

  it('camera config has positive fov and valid clipping planes', () => {
    expect(cameraConfig.fov).toBeGreaterThan(0)
    expect(cameraConfig.far).toBeGreaterThan(cameraConfig.near)
  })

  it('renderer config has sane pixel ratio and exposure', () => {
    expect(rendererConfig.maxPixelRatio).toBeGreaterThanOrEqual(1)
    expect(rendererConfig.toneMappingExposure).toBeGreaterThan(0)
    expect(typeof rendererConfig.antialias).toBe('boolean')
  })

  it('lighting config keeps the fragment light loop minimal', () => {
    expect(lightingConfig.ambient.intensity).toBeGreaterThanOrEqual(0)
    // Perf contract: no directional/hemisphere fills — ambient + flashlight
    // spot + neon points are the entire light list.
    expect('directional' in lightingConfig).toBe(false)
    expect('hemisphere' in lightingConfig).toBe(false)
  })

  it('constants are within expected bounds', () => {
    expect(RENDER.maxPixelRatio).toBeGreaterThanOrEqual(1)
    expect(Number.isFinite(THREE_COLORS.background)).toBe(true)
  })
})
