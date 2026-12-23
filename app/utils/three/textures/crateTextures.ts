import * as THREE from 'three'
import { graphicsAnisotropy } from '~/utils/three/materialQuality'
import type { ContentLocale } from '~~/content/localized'
import { canvasFontFamily, isRtlLocale, setCanvasTextDirection } from './canvasText'

/** Texture anisotropy: keeps label text sharp at grazing angles. */
const TEX_ANISOTROPY = 8
/** Shared wood grain stands up to grazing angles at half the anisotropy cost. */
const WOOD_ANISOTROPY = 4
const HIGH_WOOD_ANISOTROPY = 16

/** Deterministic PRNG so the wood grain is identical on every load. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Procedural dark-walnut plank texture for the crate bodies/lids: four
 * horizontal planks with grain, gaps and a few knots. Shared by all crates;
 * per-crate tone variation comes from the material color multiplier.
 */
export function makeCrateWoodTexture(low = false): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  const size = low ? 256 : 512
  // Half-resolution procedural strokes are scaled to keep the exact same
  // physical grain proportions as the full-resolution texture.
  const k = low ? 0.5 : 1
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const rand = mulberry32(7)
    const plankTones = ['#4a3c2a', '#443726', '#4e402d', '#413423']
    const plankH = canvas.height / 4
    for (let p = 0; p < 4; p++) {
      const y0 = p * plankH
      ctx.fillStyle = plankTones[p] ?? '#443726'
      ctx.fillRect(0, y0, canvas.width, plankH)
      // Grain: long wavy horizontal strokes, dark and light.
      for (let i = 0; i < 26; i++) {
        const gy = y0 + 6 + rand() * (plankH - 12)
        const amp = 1 + rand() * 2.5
        const phase = rand() * Math.PI * 2
        const light = rand() > 0.72
        ctx.strokeStyle = light
          ? `rgba(255, 232, 196, ${0.03 + rand() * 0.05})`
          : `rgba(18, 12, 7, ${0.05 + rand() * 0.1})`
        ctx.lineWidth = (0.6 + rand() * 1.4) * k
        ctx.beginPath()
        for (let x = 0; x <= canvas.width; x += 16 * k) {
          const y = gy + Math.sin(x * 0.02 + phase) * amp
          if (x === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.stroke()
      }
      // Plank gap + a faint bevel highlight under it.
      if (p > 0) {
        ctx.fillStyle = 'rgba(10, 7, 4, 0.85)'
        ctx.fillRect(0, y0 - 1 * k, canvas.width, 3 * k)
        ctx.fillStyle = 'rgba(255, 230, 190, 0.07)'
        ctx.fillRect(0, y0 + 2 * k, canvas.width, 1 * k)
      }
    }
    // A few knots: dark core + concentric rings.
    for (let k = 0; k < 3; k++) {
      const kx = 40 * k + rand() * (canvas.width - 80 * k)
      const ky = 30 * k + rand() * (canvas.height - 60 * k)
      const r = (5 + rand() * 7) * k
      ctx.fillStyle = 'rgba(22, 15, 9, 0.8)'
      ctx.beginPath()
      ctx.ellipse(kx, ky, r, r * 0.7, rand(), 0, Math.PI * 2)
      ctx.fill()
      for (let ring = 1; ring <= 2; ring++) {
        ctx.strokeStyle = `rgba(30, 21, 12, ${0.35 / ring})`
        ctx.lineWidth = 1.2 * k
        ctx.beginPath()
        ctx.ellipse(kx, ky, r + ring * 4 * k, (r + ring * 4 * k) * 0.7, 0, 0, Math.PI * 2)
        ctx.stroke()
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = low ? WOOD_ANISOTROPY : HIGH_WOOD_ANISOTROPY
  return tex
}

/**
 * Label plate: warm parchment with ONLY the project title in a soft, clean
 * sans-serif — shrink-to-fit, centered, generous padding. No accent bar,
 * no archive number, no footer: the paper label is the quiet element.
 */
export function makeCrateLabelTexture(
  title: string,
  locale: ContentLocale = 'en'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 160
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = '#e8e0cb'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    // Soft-ink title, semibold rather than heavy: legible without shouting.
    ctx.fillStyle = '#2b241b'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const persian = isRtlLocale(locale)
    const FONT_STACK = canvasFontFamily(
      locale,
      '"Segoe UI", "SF Pro Text", "Helvetica Neue", Arial, sans-serif'
    )
    let size = 62
    ctx.font = `600 ${size}px ${FONT_STACK}`
    while (ctx.measureText(title).width > canvas.width - 64 && size > (persian ? 26 : 28)) {
      size -= 2
      ctx.font = `600 ${size}px ${FONT_STACK}`
    }
    setCanvasTextDirection(ctx, persian)
    ctx.fillText(title, canvas.width / 2, canvas.height / 2 + 1)
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = graphicsAnisotropy(TEX_ANISOTROPY, 16)
  return tex
}

