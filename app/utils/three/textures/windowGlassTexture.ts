import * as THREE from 'three'
import { graphicsAnisotropy } from '~/utils/three/materialQuality'

/**
 * Simple window-pane overlay: a barely-there cool tint plus a thin beveled
 * edge so the pane reads as glass without any sheen bands or halo glare.
 * Unlit so the pooled window glow light can never blow a hotspot over the TV;
 * one texture is shared by every window.
 */
export function makeWindowGlassTexture(low = false): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  const size = low ? 256 : 512
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const s = size / 512

  // Faint cool glass tint — even and quiet, no diagonal reflections.
  const tint = ctx.createLinearGradient(0, 0, 0, size)
  tint.addColorStop(0, 'rgba(188, 220, 255, 0.055)')
  tint.addColorStop(0.5, 'rgba(160, 198, 240, 0.025)')
  tint.addColorStop(1, 'rgba(140, 180, 225, 0.045)')
  ctx.fillStyle = tint
  ctx.fillRect(0, 0, size, size)

  // Thin beveled edge highlight (outer rim + fainter inner line).
  const inset = 7 * s
  const r = 18 * s
  const rect = (x: number, y: number, w: number, h: number, rad: number) => {
    ctx.beginPath()
    ctx.moveTo(x + rad, y)
    ctx.lineTo(x + w - rad, y)
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad)
    ctx.lineTo(x + w, y + h - rad)
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h)
    ctx.lineTo(x + rad, y + h)
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad)
    ctx.lineTo(x, y + rad)
    ctx.quadraticCurveTo(x, y, x + rad, y)
    ctx.closePath()
  }
  rect(inset, inset, size - inset * 2, size - inset * 2, r)
  ctx.lineWidth = 2.5 * s
  ctx.strokeStyle = 'rgba(210, 232, 255, 0.24)'
  ctx.stroke()
  const inner = inset + 5 * s
  rect(inner, inner, size - inner * 2, size - inner * 2, r * 0.75)
  ctx.lineWidth = 1.2 * s
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)'
  ctx.stroke()

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = graphicsAnisotropy(low ? 2 : 4, 16)
  return tex
}
