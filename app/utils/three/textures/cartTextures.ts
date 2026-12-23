import * as THREE from 'three'
import { graphicsAnisotropy } from '~/utils/three/materialQuality'
import type { ContentLocale } from '~~/content/localized'
import { canvasFontFamily, isRtlLocale, setCanvasTextDirection } from './canvasText'

/** Subtle horizontal walnut grain, tinted by the material color. */
export function makeCartWoodTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  ctx.fillStyle = '#cfc6b8'
  ctx.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 170; i++) {
    const y = Math.random() * 256
    const len = 70 + Math.random() * 186
    const x0 = Math.random() * (256 - len)
    const amp = (Math.random() - 0.5) * 7
    const light = Math.random() < 0.42
    ctx.strokeStyle = light
      ? `rgba(255, 246, 228, ${0.05 + Math.random() * 0.08})`
      : `rgba(72, 48, 28, ${0.05 + Math.random() * 0.11})`
    ctx.lineWidth = 0.6 + Math.random() * 1.7
    ctx.beginPath()
    ctx.moveTo(x0, y)
    ctx.bezierCurveTo(
      x0 + len * 0.33,
      y + amp * 0.4,
      x0 + len * 0.66,
      y - amp * 0.5,
      x0 + len,
      y + amp * 0.25
    )
    ctx.stroke()
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.anisotropy = graphicsAnisotropy(4, 16)
  return tex
}

export function makeCartBadgeTexture(
  text: string,
  locale: ContentLocale = 'en'
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 96
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  ctx.clearRect(0, 0, 512, 96)
  const persian = isRtlLocale(locale)
  ctx.fillStyle = '#e6decd'
  ctx.font = `600 ${persian ? 54 : 62}px ${canvasFontFamily(locale, 'Georgia, serif')}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  setCanvasTextDirection(ctx, persian)
  const spacing = ctx as CanvasRenderingContext2D & { letterSpacing?: string }
  try {
    spacing.letterSpacing = persian ? '0px' : '14px'
  } catch {
    /* letterSpacing unsupported — plain kerning still reads fine */
  }
  ctx.fillText(text, 260, 51)
  try {
    spacing.letterSpacing = '0px'
  } catch {
    /* no-op */
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = graphicsAnisotropy(1, 16)
  return tex
}

