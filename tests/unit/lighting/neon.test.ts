import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { createNeon } from '~/utils/three/objects/props/createNeon'
import { environmentConfig } from '~/config/three/environment.config'

describe('neon arrow (tube outline strip)', () => {
  const { group, update } = createNeon()

  const getTube = () =>
    (group.children.filter((c) => (c as THREE.Mesh).isMesh) as THREE.Mesh[]).find(
      (m) => m.geometry instanceof THREE.TubeGeometry
    ) as THREE.Mesh
  const getSegmentLights = () =>
    group.children.filter((c) => (c as THREE.PointLight).isPointLight) as THREE.PointLight[]

  it('contains the tube mesh plus in-strip segment lights — no backing plate', () => {
    const meshes = group.children.filter((c) => (c as THREE.Mesh).isMesh) as THREE.Mesh[]
    const lights = getSegmentLights()
    expect(meshes.length).toBe(1)
    expect(meshes[0].geometry instanceof THREE.TubeGeometry).toBe(true)
    // Perf: one centered segment light covers the ~1m arrow. Light count is the
    // dominant per-fragment cost in this fill-rate-bound scene, so this is a
    // deliberate floor rather than a range.
    expect(lights.length).toBe(1)
    for (const light of lights) {
      expect(light.color.getHex()).toBe(environmentConfig.neon.glowColor)
      expect(light.castShadow).toBe(false)
    }
  })

  it('is fully inside the room, flush against the right wall', () => {
    group.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(getTube())
    const { room } = environmentConfig
    expect(box.min.x).toBeGreaterThan(-room.width / 2)
    expect(box.max.x).toBeLessThan(room.width / 2)
    expect(box.max.x).toBeCloseTo(room.width / 2, 1)
    expect(box.min.z).toBeGreaterThan(-room.depth / 2)
    expect(box.max.z).toBeLessThan(room.depth / 2)
    expect(box.min.y).toBeGreaterThan(0)
    expect(box.max.y).toBeLessThan(room.height)
  })

  it('spans the arrow footprint along the corridor direction', () => {
    const box = new THREE.Box3().setFromObject(getTube())
    expect(box.max.z - box.min.z).toBeGreaterThan(0.9)
    expect(box.max.y - box.min.y).toBeGreaterThan(0.3)
  })

  it('tip extends toward the opposite/end wall, not the first wall', () => {
    const { spawn } = environmentConfig
    // NOTE: z lives at spawn.position.z (the spawn config has no direct .z)
    const endWallZ = spawn.position.z > 0 ? -environmentConfig.room.depth / 2 : environmentConfig.room.depth / 2
    const dirZ = Math.sign(endWallZ - spawn.position.z)
    // Compute world matrices before measuring — no render has run in tests,
    // so the group's matrixWorld would otherwise be a stale identity.
    group.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(getTube())
    const tailZ = dirZ < 0 ? box.max.z : box.min.z
    const tipZ = dirZ < 0 ? box.min.z : box.max.z
    // Tip points along the corridor toward the end wall — a direction check,
    // valid wherever along the wall the arrow is mounted.
    expect((tipZ - tailZ) * dirZ).toBeGreaterThan(0)
  })

  it('OFF: gray structural lines with lights culled (hidden at zero intensity)', () => {
    const material = getTube().material as THREE.MeshStandardMaterial
    update('off', 0, 0.016)
    expect(material.emissiveIntensity).toBe(0)
    expect(material.color.getHex()).toBe(environmentConfig.neon.offColor)
    for (const light of getSegmentLights()) {
      // Perf contract: dark lights are culled from the fragment light loop
      // entirely; the loading warm-up precompiles the lit light-count variant
      // so activation swaps to a cached program with no compile hitch.
      expect(light.visible).toBe(false)
      expect(light.intensity).toBe(0)
    }
  })

  it('ON: tube glows faintly while segments carry subtle red illumination', () => {
    const material = getTube().material as THREE.MeshStandardMaterial
    const lights = getSegmentLights()
    let maxEmissive = -Infinity
    let maxLight = -Infinity
    let fluctuates = false
    let last = -1
    for (let t = 0; t < 2; t += 0.016) {
      update('on', t, 0.016)
      for (const light of lights) expect(light.visible).toBe(true)
      maxEmissive = Math.max(maxEmissive, material.emissiveIntensity)
      const total = lights.reduce((sum, l) => sum + l.intensity, 0)
      maxLight = Math.max(maxLight, total)
      if (last >= 0 && Math.abs(total - last) > 0.01) fluctuates = true
      last = total
      expect(material.emissive.getHex()).toBe(environmentConfig.neon.glowColor)
      expect(material.emissiveIntensity).toBeGreaterThan(0)
      expect(total).toBeGreaterThan(0)
    }
    // Faint, subtle indicator glow
    expect(maxEmissive).toBeGreaterThan(0.4)
    expect(maxEmissive).toBeLessThanOrEqual(2.0)
    // Subtle red room illumination
    expect(maxLight).toBeGreaterThan(2.0)
    expect(fluctuates).toBe(true)
  })

  it('segment light sits on the arrow, off the wall, config-driven range', () => {
    const lights = getSegmentLights()
    expect(lights.length).toBe(1)
    const [light] = lights
    // Centered on the shaft/head join so one light covers the whole arrow
    expect(Math.abs(light.position.z)).toBeLessThan(0.35)
    // pushed room-ward off the wall so decay-2 does not blast the wall
    expect(light.position.x).toBeLessThan(-0.1)
    // range comes from config: wide enough to wash the floor, not pool
    expect(light.distance).toBeCloseTo(environmentConfig.neon.glowLight.distance)
  })

  it('total emitted intensity is bounded so the wall never gets blasted', () => {
    update('on', 5, 0.016)
    const total = getSegmentLights().reduce((sum, l) => sum + l.intensity, 0)
    const maxFactor = 1.6 // wobble peak + glitch spike
    expect(total).toBeLessThanOrEqual(environmentConfig.neon.glowLight.intensity * maxFactor + 1e-9)
    expect(total).toBeGreaterThan(0)
  })

  it('second arrow can be instantiated with independent randomized noise and rotation', () => {
    const arrow2 = createNeon({
      config: environmentConfig.neon2,
      rotationY: Math.PI / 2,
      noiseSeed: {
        freq1: 15.2,
        freq2: 33.7,
        phase1: 2.14,
        phase2: 4.81,
        glitchChance: 0.08
      }
    })

    expect(arrow2.group.position.x).toBeCloseTo(environmentConfig.neon2.position.x)
    expect(arrow2.group.position.z).toBeCloseTo(environmentConfig.neon2.position.z)
    expect(arrow2.group.rotation.y).toBeCloseTo(Math.PI / 2)

    // Verify it updates and disposes without error
    expect(() => arrow2.update('on', 1.0, 0.016)).not.toThrow()
    expect(() => arrow2.dispose()).not.toThrow()
  })
})
