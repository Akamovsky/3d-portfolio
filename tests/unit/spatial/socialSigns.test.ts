import { describe, it, expect, afterEach } from 'vitest'
import * as THREE from 'three'
import { createSocialSigns } from '~/utils/three/objects/createSocialSigns'
import { createRoom } from '~/utils/three/objects/createRoom'
import { createLaserPointer } from '~/utils/three/player/createLaserPointer'
import { socialLinksConfig, enabledSocialLinks } from '~/config/content/socialLinks.config'

/**
 * Social plaque contract:
 *  - one plaque per ENABLED config entry (data-driven toggle),
 *  - mounted on the bright room's west wall above the crate row,
 *  - laser raycast targets carrying userData.socialIndex,
 *  - hover glows the label; the laser aim reports socialIndex.
 */
describe('social plaques', () => {
  const bounds = createRoom().bounds

  afterEach(() => {
    // Restore any toggle mutation a test made.
    for (const link of socialLinksConfig) link.enabled = true
  })

  it('builds one plaque per ENABLED link', () => {
    const rig = createSocialSigns(bounds)
    expect(rig.signs.length).toBe(enabledSocialLinks().length)
    expect(rig.signs.length).toBe(3)
    rig.dispose()
  })

  it('disabling an entry removes its plaque everywhere (data-driven toggle)', () => {
    const telegram = socialLinksConfig.find((l) => l.id === 'telegram')
    expect(telegram).toBeTruthy()
    if (!telegram) return

    const before = createSocialSigns(bounds)
    expect(before.signs.map((s) => s.link.id)).toContain('telegram')
    before.dispose()

    telegram.enabled = false
    const after = createSocialSigns(bounds)
    expect(after.signs.length).toBe(before.signs.length - 1)
    expect(after.signs.map((s) => s.link.id)).not.toContain('telegram')
    after.dispose()
  })

  it('mounts the plaques on the west wall above the crate row', () => {
    const rig = createSocialSigns(bounds)
    const rowZ = (bounds.zMin + bounds.zMax) / 2
    const zs: number[] = []
    for (const sign of rig.signs) {
      const p = sign.mesh.position
      // Proud of the west wall, not floating in the room.
      expect(p.x).toBeGreaterThan(bounds.xWest)
      expect(p.x).toBeLessThan(bounds.xWest + 0.2)
      // Above the crates (~0.48 m tall) and below the ceiling.
      expect(p.y).toBeGreaterThan(1.2)
      expect(p.y).toBeLessThan(2.6)
      // Along the crate row, inside the wall's z extent.
      expect(p.z).toBeGreaterThan(bounds.zMin)
      expect(p.z).toBeLessThan(bounds.zMax)
      zs.push(p.z)
    }
    // Centred on the crate row and spaced apart.
    const mid = (Math.min(...zs) + Math.max(...zs)) / 2
    expect(Math.abs(mid - rowZ)).toBeLessThan(0.05)
    for (let i = 1; i < zs.length; i++) {
      expect(Math.abs((zs[i] as number) - (zs[i - 1] as number))).toBeGreaterThan(0.5)
    }
    rig.dispose()
  })

  it('pick targets carry userData.socialIndex for the laser', () => {
    const rig = createSocialSigns(bounds)
    expect(rig.pickTargets.length).toBe(rig.signs.length * 2) // plate + label each
    for (const target of rig.pickTargets) {
      expect(typeof target.userData.socialIndex).toBe('number')
    }
    rig.dispose()
  })

  it('hover ramps the hovered label glow and leaves the others down', () => {
    const rig = createSocialSigns(bounds)
    rig.setHovered(1)
    for (let i = 0; i < 120; i++) rig.update(0.016)
    const glowOf = (i: number) =>
      (rig.signs[i]?.label.material as THREE.MeshStandardMaterial).emissiveIntensity
    expect(glowOf(1)).toBeGreaterThan(glowOf(0) as number)
    expect(glowOf(1)).toBeGreaterThan(0.8)
    rig.dispose()
  })

  it('laser aim reports socialIndex when the beam rests on a plaque', () => {
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera()
    camera.position.set(0, 1.55, 0)
    scene.add(camera)
    const rig = createLaserPointer()
    rig.mount(camera)
    scene.add(rig.beamGroup)

    const plaque = new THREE.Mesh(
      new THREE.PlaneGeometry(0.6, 0.3),
      new THREE.MeshStandardMaterial({ color: 0x241d14 })
    )
    plaque.position.set(0, 1.55, -2)
    plaque.userData.socialIndex = 2
    scene.add(plaque)
    scene.updateMatrixWorld(true)

    rig.setEquipped(true)
    let aim = null as ReturnType<typeof rig.update>
    for (let i = 0; i < 90; i++) aim = rig.update(0.016, camera, [plaque])
    expect(aim).not.toBeNull()
    expect(aim?.socialIndex).toBe(2)
    expect(aim?.boxIndex).toBeNull()
    rig.dispose()
  })
})
