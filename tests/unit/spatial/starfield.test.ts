import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { createStarfield } from '~/utils/three/objects/props/createStarfield'

describe('outdoor void: deep-space starfield backdrop', () => {
  const rig = createStarfield()

  it('scatters a dense field of tiny pinpoint stars far behind the windows', () => {
    const stars = rig.group.children.find((c) => (c as THREE.Points).isPoints) as THREE.Points
    expect(stars).toBeDefined()

    const geometry = stars.geometry as THREE.BufferGeometry
    const positions = geometry.getAttribute('position')
    expect(positions.count).toBeGreaterThanOrEqual(500)

    // Every star sits well outside the corridor, behind the window wall
    for (let i = 0; i < positions.count; i++) {
      expect(positions.getZ(i)).toBeLessThan(-25)
    }
  })

  it('keeps every star a tiny pinpoint (never large)', () => {
    const stars = rig.group.children.find((c) => (c).isPoints) as THREE.Points
    const sizes = stars.geometry.getAttribute('aSize')
    for (let i = 0; i < sizes.count; i++) {
      expect(sizes.getX(i)).toBeLessThanOrEqual(3)
      expect(sizes.getX(i)).toBeGreaterThanOrEqual(1)
    }
  })

  it('gives a subset of stars a twinkle amplitude while others hold steady', () => {
    const stars = rig.group.children.find((c) => (c).isPoints) as THREE.Points
    const twinkles = stars.geometry.getAttribute('aTwinkle')
    let twinkling = 0
    let steady = 0
    for (let i = 0; i < twinkles.count; i++) {
      if (twinkles.getX(i) > 0.3) twinkling++
      else steady++
    }
    expect(twinkling).toBeGreaterThan(0)
    expect(steady).toBeGreaterThan(0)
  })

  it('draws stars additively over a pure-black backdrop immune to scene fog', () => {
    const stars = rig.group.children.find((c) => (c).isPoints) as THREE.Points
    const material = stars.material as THREE.ShaderMaterial
    expect(material.transparent).toBe(true)
    expect(material.blending).toBe(THREE.AdditiveBlending)
    expect(material.depthWrite).toBe(false)

    const backdrop = rig.group.children.find(
      (c) => (c as THREE.Mesh).isMesh
    ) as THREE.Mesh
    expect(backdrop).toBeDefined()
    const backdropMat = backdrop.material as THREE.MeshBasicMaterial
    expect(backdropMat.color.getHex()).toBe(0x000000)
    expect(backdropMat.fog).toBe(false)

    // Backdrop sits beyond every star
    const backdropBox = new THREE.Box3().setFromObject(backdrop)
    const positions = stars.geometry.getAttribute('position')
    for (let i = 0; i < positions.count; i++) {
      expect(positions.getZ(i)).toBeGreaterThan(backdropBox.min.z)
    }
  })

  it('animates twinkle through the uTime shader uniform', () => {
    const stars = rig.group.children.find((c) => (c).isPoints) as THREE.Points
    const material = stars.material as THREE.ShaderMaterial
    expect(material.uniforms.uTime.value).toBe(0)

    rig.update(3.2)
    expect(material.uniforms.uTime.value).toBe(3.2)

    rig.update(9.7)
    expect(material.uniforms.uTime.value).toBe(9.7)
  })

  it('is a static group (transforms baked) with clean disposal', () => {
    expect(rig.group.matrixAutoUpdate).toBe(false)
    expect(() => rig.dispose()).not.toThrow()
  })
})
