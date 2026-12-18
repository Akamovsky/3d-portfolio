import * as THREE from 'three'

const STATIC_FRAME_COUNT = 6
const STATIC_W = 256
const STATIC_H = 144

/** Six analog-noise static frames cycled while the TV travels / idles. */
export function createStaticFrames(): THREE.CanvasTexture[] {
  const staticFrames: THREE.CanvasTexture[] = []
  if (typeof document === 'undefined') return staticFrames
  for (let f = 0; f < STATIC_FRAME_COUNT; f++) {
    const canvas = document.createElement('canvas')
    canvas.width = STATIC_W
    canvas.height = STATIC_H
    const ctx = canvas.getContext('2d')
    if (!ctx) return staticFrames
    const img = ctx.createImageData(STATIC_W, STATIC_H)
    const rowBias = 0.85 + Math.random() * 0.3
    for (let y = 0; y < STATIC_H; y++) {
      const row = rowBias * (y % 3 === 0 ? 0.72 : 1)
      for (let x = 0; x < STATIC_W; x++) {
        const v = (26 + Math.random() * 168) * row
        const o = (y * STATIC_W + x) * 4
        img.data[o] = v
        img.data[o + 1] = v
        img.data[o + 2] = v * 0.96
        img.data[o + 3] = 255
      }
    }
    // Occasional horizontal sync streaks for an analog feel
    for (let s = 0; s < 3; s++) {
      const y = Math.floor(Math.random() * STATIC_H)
      const v = 190 + Math.random() * 55
      for (let x = 0; x < STATIC_W; x++) {
        const o = (y * STATIC_W + x) * 4
        img.data[o] = v
        img.data[o + 1] = v
        img.data[o + 2] = v
      }
    }
    ctx.putImageData(img, 0, 0)
    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    staticFrames.push(tex)
  }
  return staticFrames
}
