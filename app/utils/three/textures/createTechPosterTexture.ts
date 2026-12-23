import * as THREE from 'three'
import { graphicsAnisotropy } from '~/utils/three/materialQuality'
import type { SkillItem } from '~~/content/skills'
import type { ContentLocale } from '~~/content/localized'
import { drawSkillLogo } from './skillLogos'
import {
  canvasFontFamily,
  isRtlLocale,
  setCanvasTextDirection,
  wrapTextLines
} from './canvasText'

const POSTER_WIDTH = 512
const POSTER_HEIGHT = 640

function drawTechPoster(
  ctx: CanvasRenderingContext2D,
  item: SkillItem,
  locale: ContentLocale
): void {
  const width = POSTER_WIDTH
  const height = POSTER_HEIGHT
  const persian = isRtlLocale(locale)
  const family = canvasFontFamily(locale, 'sans-serif')

  // 1. Deep luxury matte poster background
  ctx.fillStyle = '#0d0f13'
  ctx.fillRect(0, 0, width, height)

  // Subtle ambient radial glow in the brand color
  const bgGrad = ctx.createRadialGradient(width / 2, 200, 10, width / 2, 200, 260)
  bgGrad.addColorStop(0, `${item.color}28`)
  bgGrad.addColorStop(0.6, `${item.color}0a`)
  bgGrad.addColorStop(1, 'transparent')
  ctx.fillStyle = bgGrad
  ctx.fillRect(0, 0, width, height)

  // Double border framing
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.10)'
  ctx.lineWidth = 2
  ctx.strokeRect(20, 20, width - 40, height - 40)

  ctx.strokeStyle = `${item.color}4a`
  ctx.lineWidth = 1.5
  ctx.strokeRect(26, 26, width - 52, height - 52)

  // 2. Scaled-up Category badge at top
  ctx.font = persian
    ? `bold 18px ${family}`
    : 'bold 15px "Courier New", monospace'
  ctx.letterSpacing = persian ? '0px' : '3px'
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'
  setCanvasTextDirection(ctx, persian)
  ctx.fillText(
    persian ? item.category : `[ ${item.category.toUpperCase()} ]`,
    width / 2,
    40
  )

  // 3. Significantly scaled-up Central Brand Logo (140px size)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.arc(width / 2, 195, 88, 0, Math.PI * 2)
  ctx.stroke()

  ctx.strokeStyle = `${item.color}66`
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(width / 2, 195, 94, 0, Math.PI * 2)
  ctx.stroke()

  drawSkillLogo(ctx, item, width / 2, 195, 140)

  // 4. Large bold Tech Title (50px font; Latin brand names stay LTR)
  ctx.font = `bold 50px ${family}`
  ctx.fillStyle = '#ffffff'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'
  setCanvasTextDirection(ctx, false)
  ctx.fillText(item.name, width / 2, 320)

  // Color-matched accent bar
  ctx.fillStyle = item.color
  ctx.fillRect(width / 2 - 35, 385, 70, 4)

  // 5. Scaled-up prominent description / tagline (22px bold font)
  ctx.font = persian ? `600 23px ${family}` : 'bold 22px sans-serif'
  ctx.fillStyle = 'rgba(235, 240, 245, 0.90)'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'
  setCanvasTextDirection(ctx, persian)

  // Clean word-wrap if text exceeds poster inner width
  const lines = wrapTextLines(ctx, item.description, width - 80)
  const lineHeight = persian ? 34 : 30
  lines.forEach((line, i) => {
    ctx.fillText(line, width / 2, 415 + i * lineHeight)
  })

  // 6. Bottom technical specs footer
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.10)'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(42, height - 68)
  ctx.lineTo(width - 42, height - 68)
  ctx.stroke()

  ctx.font = persian
    ? `bold 15px ${family}`
    : 'bold 14px "Courier New", monospace'
  ctx.fillStyle = 'rgba(255, 255, 255, 0.50)'
  ctx.textBaseline = 'middle'
  if (persian) {
    ctx.textAlign = 'right'
    setCanvasTextDirection(ctx, true)
    ctx.fillText('اکوسیستم', width - 42, height - 44)
    ctx.textAlign = 'left'
    setCanvasTextDirection(ctx, false)
    ctx.fillStyle = item.color
    ctx.fillText(item.color.toUpperCase(), 42, height - 44)
  } else {
    ctx.textAlign = 'left'
    setCanvasTextDirection(ctx, false)
    ctx.fillText('ECOSYSTEM', 42, height - 44)
    ctx.textAlign = 'right'
    ctx.fillStyle = item.color
    ctx.fillText(item.color.toUpperCase(), width - 42, height - 44)
  }
}

export function createTechPosterTexture(
  item: SkillItem,
  locale: ContentLocale = 'en'
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null

  const canvas = document.createElement('canvas')
  canvas.width = POSTER_WIDTH
  canvas.height = POSTER_HEIGHT
  const ctx = canvas.getContext('2d')

  // In test / jsdom environments without 2D canvas context, gracefully fallback
  if (!ctx) return null

  drawTechPoster(ctx, item, locale)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = graphicsAnisotropy(4, 16)
  return texture
}
