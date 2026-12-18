import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { createWindowSeries } from '~/utils/three/objects/windows/createWindows'

/**
 * TV frame legibility.
 *
 * The broadcast cart sits in the void behind the windows. The flashlight is
 * dead inside the window zone and the glow light used to ramp from zero, so
 * from the corridor the TV read as a floating screen with no visible frame.
 *
 * These assertions lock in the two fixes: the frame materials are light enough
 * to read against the dark wall, and the glow light never falls to zero.
 */
function luminance(color: THREE.Color): number {
  return 0.2126 * color.r + 0.7152 * color.g + 0.0722 * color.b
}

describe('TV frame visibility', () => {
  it('palette reads against the dark wall and stays entirely dielectric', () => {
    const rig = createWindowSeries()

    // Collect every lit material on the cart.
    const cart = rig.group.getObjectByName('tv-cart')
    expect(cart).toBeDefined()

    const materials = new Set<THREE.MeshStandardMaterial>()
    cart!.traverse((obj) => {
      const mesh = obj as THREE.Mesh
      if (mesh.isMesh && mesh.material instanceof THREE.MeshStandardMaterial) {
        materials.add(mesh.material)
      }
    })

    // The brightest cart material is the brushed trim (knob faces, hubs); it
    // must read clearly lighter than the near-black wall (0x171310).
    const lums = [...materials].map((m) => luminance(m.color))
    const brightest = Math.max(...lums)
    expect(brightest).toBeGreaterThan(0.25)

    // Palette across the piece: charcoal bezel, warm steel, brushed trim and
    // walnut cabinets. The bezel itself must not be near-black.
    // NOTE: THREE.Color stores linear-space values (color management converts
    // the sRGB hex on construction), so these numbers are much lower than the
    // hex would suggest.
    const byHex = (hex: number) => [...materials].find((m) => m.color.getHex() === hex)
    const bezel = byHex(0x282c33)
    expect(bezel).toBeDefined()
    expect(luminance(bezel!.color)).toBeGreaterThan(0.02)
    expect(byHex(0x59606b)).toBeDefined() // steel cart frame
    expect(byHex(0xb8bdc4)).toBeDefined() // trim accents
    expect(byHex(0x7d5738)).toBeDefined() // walnut furniture

    // The real cause of an invisible frame: this scene has no environment map,
    // so a metallic material has no diffuse term to light and renders near-black
    // regardless of its colour. Every lit material stays mostly dielectric.
    expect(materials.size).toBeGreaterThanOrEqual(7)
    for (const m of materials) {
      expect(m.metalness).toBeLessThanOrEqual(0.25)
    }

    rig.dispose()
  })

  it('keeps the window glow light above zero even with nobody nearby', () => {
    const rig = createWindowSeries()

    // Park the player far from every window.
    const farX = rig.layout.windowCentersX[0] + 50
    for (let i = 0; i < 120; i++) rig.update(farX, i * 0.016, 0.016)

    // Idle floor, not zero: the cart stays readable from anywhere.
    expect(rig.glowLight.intensity).toBeGreaterThan(0)
    // But still clearly dimmer than standing at a window.
    expect(rig.glowLight.intensity).toBeLessThan(1.5)

    rig.dispose()
  })

  it('reaches full brightness when the player stands at a window', () => {
    const rig = createWindowSeries()
    const cx = rig.layout.windowCentersX[0]
    for (let i = 0; i < 200; i++) rig.update(cx, i * 0.016, 0.016)

    expect(rig.glowLight.intensity).toBeGreaterThan(3.0)
    rig.dispose()
  })
})
