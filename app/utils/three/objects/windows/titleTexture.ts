import * as THREE from 'three'
import { graphicsAnisotropy } from '~/utils/three/materialQuality'
import type { ContentLocale } from '~~/content/localized'
import {
  canvasFontFamily,
  isRtlLocale,
  setCanvasTextDirection
} from '~/utils/three/textures/canvasText'

const TITLE_TEX_ANISOTROPY = 8

export function createTitleTexture(
  title: string,
  accentColor: string | undefined,
  locale: ContentLocale = 'en'
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null
  // 2× canvas so the lettering stays crisp at grazing angles along the
  // corridor, where the 1.3 m plate is heavily foreshortened.
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 192
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  // Transparent background: ONLY the lettering and its accent rule are
  // drawn, so from the side the plate reads as text on the wall — never as
  // a dark rectangle/box pasted above the window.
  ctx.clearRect(0, 0, canvas.width, canvas.height)

  const accent = accentColor ?? '#c9c4b8'
  ctx.fillStyle = accent
  ctx.fillRect(392, 166, 240, 8)

  ctx.fillStyle = '#e8e2d4'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const persian = isRtlLocale(locale)
  const family = canvasFontFamily(locale, 'Georgia, serif')
  setCanvasTextDirection(ctx, persian)
  const spacing = (ctx as CanvasRenderingContext2D & { letterSpacing?: string })
  try {
    // Persian letters must stay connected — never add letter-spacing.
    spacing.letterSpacing = persian ? '0px' : '20px'
  } catch {
    /* letterSpacing unsupported — plain spacing still reads fine */
  }
  // Fit long company names inside the plate instead of clipping them.
  let titleSize = 80
  ctx.font = `bold ${titleSize}px ${family}`
  while (ctx.measureText(title).width > 900 && titleSize > (persian ? 44 : 48)) {
    titleSize -= 4
    ctx.font = `bold ${titleSize}px ${family}`
  }
  ctx.fillText(title, 512, 82)
  try {
    spacing.letterSpacing = '0px'
  } catch {
    /* no-op */
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  // Anisotropic filtering keeps the oblique view from collapsing into a
  // mip-blurred smear at corridor side angles.
  tex.anisotropy = graphicsAnisotropy(TITLE_TEX_ANISOTROPY, 16)
  return tex
}
