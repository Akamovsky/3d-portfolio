import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import * as THREE from 'three'
import {
  useFlashlightState,
  setFlashlightEnabled,
  adjustFlashlightBrightness,
  suspendFlashlightForInspection,
  restoreFlashlightAfterInspection,
  resetFlashlightState
} from '~/stores/flashlightState'
import { createPaper } from '~/utils/three/objects/props/createPaper'
import { createInspectionLight } from '~/utils/three/objects/props/createInspectionLight'
import { flashlightConfig } from '~/config/three/flashlight.config'
import { environmentConfig } from '~/config/three/environment.config'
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

describe('flashlight suspend/restore during inspection', () => {
  beforeEach(() => {
    resetFlashlightState()
  })

  it('ON before pickup → OFF during → ON restored after', () => {
    setFlashlightEnabled(true)
    suspendFlashlightForInspection()
    expect(useFlashlightState().enabled.value).toBe(false)
    restoreFlashlightAfterInspection()
    expect(useFlashlightState().enabled.value).toBe(true)
  })

  it('OFF before pickup → OFF during → OFF restored after', () => {
    setFlashlightEnabled(false)
    suspendFlashlightForInspection()
    expect(useFlashlightState().enabled.value).toBe(false)
    restoreFlashlightAfterInspection()
    expect(useFlashlightState().enabled.value).toBe(false)
  })

  it('double suspend does not overwrite the pre-inspection value', () => {
    setFlashlightEnabled(false)
    suspendFlashlightForInspection()
    setFlashlightEnabled(false)
    suspendFlashlightForInspection()
    restoreFlashlightAfterInspection()
    expect(useFlashlightState().enabled.value).toBe(false)
  })

  it('restore without suspend is a no-op', () => {
    setFlashlightEnabled(true)
    restoreFlashlightAfterInspection()
    expect(useFlashlightState().enabled.value).toBe(true)
  })
})

describe('flashlight wheel brightness', () => {
  beforeEach(() => {
    resetFlashlightState()
  })

  it('steps up and down by the configured amount and clamps at bounds', () => {
    expect(useFlashlightState().brightness.value).toBe(flashlightConfig.brightness.start)

    adjustFlashlightBrightness(1)
    expect(useFlashlightState().brightness.value).toBeCloseTo(
      flashlightConfig.brightness.start + flashlightConfig.brightness.step, 5
    )

    adjustFlashlightBrightness(-1)
    expect(useFlashlightState().brightness.value).toBeCloseTo(flashlightConfig.brightness.start, 5)

    // hammer the lower bound
    for (let i = 0; i < 50; i++) adjustFlashlightBrightness(-1)
    expect(useFlashlightState().brightness.value).toBeCloseTo(flashlightConfig.brightness.min, 5)

    // hammer the upper bound
    for (let i = 0; i < 50; i++) adjustFlashlightBrightness(1)
    expect(useFlashlightState().brightness.value).toBeCloseTo(flashlightConfig.brightness.max, 5)
  })
})

describe('inspection light', () => {
  it('is parked at zero intensity in the normal scene and lights up while held', () => {
    const camera = new THREE.PerspectiveCamera()
    const { light, update } = createInspectionLight(
      environmentConfig.paper.inspectionLight,
      camera
    )
    expect(light.visible).toBe(true)
    expect(light.intensity).toBe(0)
    update(true)
    expect(light.intensity).toBeCloseTo(environmentConfig.paper.inspectionLight.intensity)
    update(false)
    expect(light.intensity).toBe(0)
  })

  it('Low tier culls the inspection light from the fragment loop while the sheet is on the desk', () => {
    setQualitySetting('low')
    const camera = new THREE.PerspectiveCamera()
    const { light, update } = createInspectionLight(
      environmentConfig.paper.inspectionLight,
      camera
    )
    expect(light.visible).toBe(false)
    expect(light.intensity).toBe(0)
    update(true)
    expect(light.visible).toBe(true)
    expect(light.intensity).toBeCloseTo(environmentConfig.paper.inspectionLight.intensity)
    update(false)
    expect(light.visible).toBe(false)
    expect(light.intensity).toBe(0)
  })

  it('is a real dim light, not an emissive material trick', () => {
    const cfg = environmentConfig.paper.inspectionLight
    expect(cfg.intensity).toBeGreaterThan(0)
    expect(cfg.intensity).toBeLessThan(1.5)
    expect(cfg.decay).toBeGreaterThan(0)
  })
})

describe('paper natural matte finish', () => {
  it('paper is completely matte with zero glossiness to prevent glare and hotspots', () => {
    const root = new THREE.Group()
    const camera = new THREE.PerspectiveCamera()
    const { mesh } = createPaper(root, camera)
    const material = mesh.material as THREE.MeshLambertMaterial
    expect(material.isMeshLambertMaterial).toBe(true)
    // The sheet casts but does NOT receive: it lies 2 mm off the desk, below
    // one shadow-map texel, and self-shadowed into hatched acne stripes.
    expect(mesh.castShadow).toBe(true)
    expect(mesh.receiveShadow).toBe(false)
  })
})
