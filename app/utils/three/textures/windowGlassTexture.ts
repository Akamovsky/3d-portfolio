import * as THREE from 'three'
import { graphicsAnisotropy } from '~/utils/three/materialQuality'

/**
 * Procedural window-pane overlay: a cool diagonal sheen, a crisp companion
 * streak, beveled edge highlight and a soft frost band along the bottom edge,
 * all painted in alpha. Unlit so the pooled window glow light can never blow
 * a hotspot over the TV; one texture is shared by every window.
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

  // Cool glass body tint — a hair stronger toward the top and bottom edges so
  // the pane reads as a surface instead of a flat white wash.
  const tint = ctx.createLinearGradient(0, 0, 0, size)
  tint.addColorStop(0, 'rgba(188, 220, 255, 0.10)')
  tint.addColorStop(0.5, 'rgba(150, 190, 240, 0.03)')
  tint.addColorStop(1, 'rgba(125, 170, 225, 0.08)')
  ctx.fillStyle = tint
  ctx.fillRect(0, 0, size, size)

  // Broad diagonal reflection band + thin companion streak, like light from
  // the corridor grazing a real pane of glass.
  ctx.save()
  ctx.translate(size / 2, size / 2)
  ctx.rotate(-Math.PI / 4.6)
  const band = ctx.createLinearGradient(-size * 0.55, 0, size * 0.55, 0)
  band.addColorStop(0, 'rgba(220, 238, 255, 0)')
  band.addColorStop(0.36, 'rgba(220, 238, 255, 0)')
  band.addColorStop(0.5, 'rgba(225, 242, 255, 0.14)')
  band.addColorStop(0.58, 'rgba(210, 230, 255, 0.045)')
  band.addColorStop(0.72, 'rgba(220, 238, 255, 0)')
  band.addColorStop(1, 'rgba(220, 238, 255, 0)')
  ctx.fillStyle = band
  ctx.fillRect(-size * 0.7, -size, size * 1.4, size * 2)

  const streak = ctx.createLinearGradient(-size * 0.6, 0, size * 0.6, 0)
  streak.addColorStop(0.26, 'rgba(240, 248, 255, 0)')
  streak.addColorStop(0.33, 'rgba(240, 248, 255, 0.19)')
  streak.addColorStop(0.4, 'rgba(240, 248, 255, 0)')
  ctx.fillStyle = streak
  ctx.fillRect(-size * 0.7, -size, size * 1.4, size * 2)
  ctx.restore()

  // Beveled edge: bright glass thickness on the rim + a fainter inner line.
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
  ctx.lineWidth = 3 * s
  ctx.strokeStyle = 'rgba(215, 236, 255, 0.36)'
  ctx.stroke()
  const inner = inset + 5 * s
  rect(inner, inner, size - inner * 2, size - inner * 2, r * 0.75)
  ctx.lineWidth = 1.5 * s
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)'
  ctx.stroke()

  // Bottom-edge frost so the pane keeps reading as glass from across the hall.
  const frost = ctx.createLinearGradient(0, size * 0.82, 0, size)
  frost.addColorStop(0, 'rgba(200, 225, 255, 0)')
  frost.addColorStop(1, 'rgba(205, 228, 255, 0.12)')
  ctx.fillStyle = frost
  ctx.fillRect(0, size * 0.82, size, size * 0.18)

  // A handful of faint deterministic dust specks catch the light.
  let seed = 0x9e3779b9
  for (let i = 0; i < 42; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0
    const x = ((seed % 10000) / 10000) * size
    seed = (seed * 1664525 + 1013904223) >>> 0
    const y = ((seed % 10000) / 10000) * size
    seed = (seed * 1664525 + 1013904223) >>> 0
    const a = 0.04 + ((seed % 1000) / 1000) * 0.08
    ctx.fillStyle = `rgba(235, 246, 255, ${a})`
    ctx.beginPath()
    ctx.arc(x, y, (0.6 + ((seed >>> 8) % 10) / 10) * s, 0, Math.PI * 2)
    ctx.fill()
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = graphicsAnisotropy(low ? 2 : 4, 16)
  return tex
}
