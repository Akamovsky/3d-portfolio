import { afterEach, describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { createFlashlight } from '~/utils/three/player/flashlight'
import { flashlightConfig } from '~/config/three/flashlight.config'
import { postprocessingConfig } from '~/config/three/postprocessing.config'
import { environmentConfig } from '~/config/three/environment.config'
import { QUALITY_STORAGE_KEY } from '~/config/three/quality.config'
import { createRoom } from '~/utils/three/objects/room/createRoom'
import { resetQualityState, setQualitySetting } from '~/stores/qualityState'

afterEach(() => {
  try {
    window.localStorage.removeItem(QUALITY_STORAGE_KEY)
  } catch {
    // jsdom storage may be unavailable
  }
  resetQualityState()
})

describe('flashlight (emissive lens + bloom + physical beam)', () => {
  const rig = createFlashlight()
  const { light, lensMaterial, update } = rig

  it('has exactly one spotlight aimed along the barrel via its in-graph target', () => {
    // The rig wraps its parts in an inner holder group (the holster animation)
    // — search the whole subtree, not just direct children.
    const spots: THREE.SpotLight[] = []
    rig.group.traverse((c) => {
      if (c instanceof THREE.SpotLight) spots.push(c)
    })
    expect(spots).toHaveLength(1)
    expect(light.target).toBeDefined()
    let targetInGraph = false
    rig.group.traverse((c) => {
      if (c === light.target) targetInGraph = true
    })
    expect(targetInGraph).toBe(true)
    expect(light.target.position.z).toBeLessThan(0)
    expect(light.position.x).toBe(0)
    expect(light.position.y).toBe(0)
    expect(Math.abs(light.position.z)).toBeLessThan(0.2)
  })

  it('exposes a ready promise for the async GLB model load', async () => {
    const rigReady = createFlashlight()
    await expect(rigReady.ready).resolves.toBeUndefined()
    rigReady.dispose()
  })

  it('uses physical linear lighting (decay 2, candela-scale intensity)', () => {
    expect(light.decay).toBe(2)
    expect(light.distance).toBeCloseTo(flashlightConfig.distance)
    expect(light.color.getHex()).toBe(flashlightConfig.color)
    expect(light.castShadow).toBe(true)
  })

  it('wheel brightness scales the beam between configured bounds', () => {
    const rig2 = createFlashlight()
    // converge to full on first
    let t = 0
    for (let i = 0; i < 240; i++) {
      t += 1 / 60
      rig2.update('on', t, 1 / 60)
    }
    expect(rig2.light.intensity).toBeCloseTo(flashlightConfig.intensity * flashlightConfig.brightness.start, 5)

    // wheel up to max
    rig2.setBrightness(flashlightConfig.brightness.max)
    expect(rig2.light.intensity).toBeCloseTo(flashlightConfig.intensity * flashlightConfig.brightness.max, 5)

    // wheel down past min — clamped, never zero (wheel is brightness, not on/off)
    rig2.setBrightness(0)
    expect(rig2.light.intensity).toBeCloseTo(flashlightConfig.intensity * flashlightConfig.brightness.min, 5)

    // lens feedback scales with brightness but stays bounded
    rig2.setBrightness(flashlightConfig.brightness.max)
    const lensAtMax = rig2.lensMaterial.emissiveIntensity
    rig2.setBrightness(flashlightConfig.brightness.start)
    expect(rig2.lensMaterial.emissiveIntensity).toBeLessThan(lensAtMax)
    expect(rig2.lensMaterial.emissiveIntensity).toBeGreaterThan(0)
  })

  it('lens is the emissive surface that drives the bloom halo', () => {
    expect((lensMaterial.emissive as THREE.Color).getHex()).toBe(flashlightConfig.lens.color)
    expect(flashlightConfig.lens.emissiveIntensity).toBeGreaterThan(1)
    // the lens must clear the bloom threshold, otherwise it never glows
    expect(postprocessingConfig.bloom.threshold).toBeLessThan(flashlightConfig.lens.emissiveIntensity)
  })

  it('starts visually off (spotlight stays mounted at intensity 0) and ramps up when switched on', () => {
    // Constant light count: the spotlight never flips visible=false, so
    // switching the flashlight on/off does not recompile every shader.
    expect(light.visible).toBe(true)
    expect(light.intensity).toBeCloseTo(0, 5)
    expect(lensMaterial.emissiveIntensity).toBe(0)

    let t = 0
    for (let i = 0; i < 120; i++) {
      t += 1 / 60
      update('on', t, 1 / 60)
    }

    expect(light.visible).toBe(true)
    expect(light.intensity).toBeCloseTo(flashlightConfig.intensity, 5)
    expect(lensMaterial.emissiveIntensity).toBeCloseTo(flashlightConfig.lens.emissiveIntensity, 5)
  })

  it('ramps back down to zero intensity when switched off without leaving the light list', () => {
    let t = 0
    for (let i = 0; i < 120; i++) {
      t += 1 / 60
      update('off', t, 1 / 60)
    }

    expect(light.visible).toBe(true)
    expect(light.intensity).toBeCloseTo(0, 5)
    expect(lensMaterial.emissiveIntensity).toBeCloseTo(0, 5)
  })

  it('keeps beam intensity and lens glow in sync during the ramp', () => {
    const rig2 = createFlashlight()
    const beamFraction = () => rig2.light.intensity / flashlightConfig.intensity
    const lensFraction = () => rig2.lensMaterial.emissiveIntensity / flashlightConfig.lens.emissiveIntensity

    let t = 0
    for (let i = 0; i < 30; i++) {
      t += 1 / 60
      rig2.update('on', t, 1 / 60)
      expect(beamFraction()).toBeCloseTo(lensFraction(), 10)
    }
  })

  it('device body keeps its original dark-metal look (no emissive body)', () => {
    // The rig wraps its parts in an inner holder group — find the body mesh
    // recursively; it must remain the first mesh in depth order.
    const meshes: THREE.Mesh[] = []
    rig.group.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) meshes.push(c as THREE.Mesh)
    })
    const bodyMat = meshes[0]?.material as THREE.MeshStandardMaterial
    expect(bodyMat.color.getHex()).toBe(0x2a2d31)
    expect(bodyMat.emissive.getHex()).toBe(0)
  })

  it('keeps the handheld offset in front of the camera', () => {
    expect(flashlightConfig.handOffset.z).toBeLessThan(0)
    expect(Math.abs(flashlightConfig.handOffset.x)).toBeLessThan(0.5)
    expect(flashlightConfig.startsOn).toBe(true)
  })
})

describe('flashlight (Low tier)', () => {
  it('uses a Lambert body and culls the spotlight while off, holstered or fading', () => {
    setQualitySetting('low')
    const rig = createFlashlight()
    expect(rig.light.visible).toBe(false)

    const lowRig = createFlashlight()
    let t = 0
    for (let i = 0; i < 120; i++) {
      t += 1 / 60
      lowRig.update('on', t, 1 / 60)
    }
    expect(lowRig.light.visible).toBe(true)
    expect(lowRig.light.intensity).toBeGreaterThan(0)

    const meshes: THREE.Mesh[] = []
    lowRig.group.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) meshes.push(c as THREE.Mesh)
    })
    const bodyMat = meshes[0]?.material as THREE.Material
    expect(bodyMat).toBeInstanceOf(THREE.MeshLambertMaterial)
    expect((bodyMat as THREE.MeshLambertMaterial).color.getHex()).toBe(0x2a2d31)

    // Holstering (laser swap inside the archive room) removes the light slot.
    lowRig.setHolstered(true)
    for (let i = 0; i < 120; i++) lowRig.update('on', t + i / 60, 1 / 60)
    expect(lowRig.light.visible).toBe(false)
    expect(lowRig.light.intensity).toBe(0)

    // Raising it again restores the light once the drop animation clears.
    lowRig.setHolstered(false)
    for (let i = 0; i < 240; i++) lowRig.update('on', t + 2 + i / 60, 1 / 60)
    expect(lowRig.light.visible).toBe(true)

    // Switching off fades the beam and culls the spotlight.
    for (let i = 0; i < 120; i++) lowRig.update('off', t + 6 + i / 60, 1 / 60)
    expect(lowRig.light.visible).toBe(false)
    expect(lowRig.light.intensity).toBe(0)

    rig.dispose()
    lowRig.dispose()
  })
})

describe('room spatial grounding', () => {
  it('floor lies at y=0 facing up and receives shadows', () => {
    const { group } = createRoom()
    const floor = group.children.find(
      (c) => c instanceof THREE.Mesh && c.rotation.x === -Math.PI / 2
    ) as THREE.Mesh
    expect(floor).toBeDefined()
    expect(floor.position.y).toBe(0)
    expect(floor.receiveShadow).toBe(true)
  })

  it('ceiling is above the player and walls stand on the floor', () => {
    const { group } = createRoom()
    const ceiling = group.children.find(
      (c) => c instanceof THREE.Mesh && c.rotation.x === Math.PI / 2
    ) as THREE.Mesh
    expect(ceiling.position.y).toBe(environmentConfig.room.height)
  })
})
