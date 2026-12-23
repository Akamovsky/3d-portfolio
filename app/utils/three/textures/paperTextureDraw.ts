import { getAboutContent, type ContentLocale } from '~~/content/localized'
import type { AboutContentConfig } from '~~/content/about'
import {
  canvasFontFamily,
  isRtlLocale,
  setCanvasTextDirection,
  wrapTextLines
} from './canvasText'

export const PAPER_TEXTURE_WIDTH = 768
export const PAPER_TEXTURE_HEIGHT = 1024
const PHOTO_SIZE = 300
const PHOTO_MARGIN = 64
const BODY_X = 60
const BODY_MAX_WIDTH = PAPER_TEXTURE_WIDTH - BODY_X * 2
const FOOTER_RULE_Y = 900
const BODY_TOP_Y = 496
// Largest first: the bio shrinks only as far as needed to clear the footer.
const BODY_FONT_SIZES = [30, 28, 26, 24]

const INK = '#17130f'
const MUTED_INK = 'rgba(30, 25, 20, 0.7)'
const ACCENT_INK = '#a8480c'

interface WrappedParagraph {
  lines: string[]
}

/** Pick the largest body size whose wrapped bio ends above the footer rule. */
function layoutBody(
  ctx: CanvasRenderingContext2D,
  content: AboutContentConfig,
  locale: ContentLocale
): {
  size: number
  lineHeight: number
  paragraphGap: number
  paragraphs: WrappedParagraph[]
  lastBaseline: number
} {
  const family = canvasFontFamily(locale, 'Georgia, serif')
  const persian = isRtlLocale(locale)
  for (const size of BODY_FONT_SIZES) {
    ctx.font = `bold ${size}px ${family}`
    const lineHeight = Math.round(size * (persian ? 1.55 : 1.42))
    const paragraphGap = Math.round(size * (persian ? 0.7 : 0.56))
    const paragraphs = content.paragraphs.map((p) => ({
      lines: wrapTextLines(ctx, p, BODY_MAX_WIDTH)
    }))
    let y = BODY_TOP_Y
    let lastBaseline = BODY_TOP_Y
    paragraphs.forEach((p, pi) => {
      p.lines.forEach((line, li) => {
        if (pi > 0 && li === 0) y += paragraphGap
        lastBaseline = y
        if (li < p.lines.length - 1) y += lineHeight
      })
      if (pi < paragraphs.length - 1) y += lineHeight
    })
    if (lastBaseline <= FOOTER_RULE_Y - 18 || size === BODY_FONT_SIZES[BODY_FONT_SIZES.length - 1]) {
      return { size, lineHeight, paragraphGap, paragraphs, lastBaseline }
    }
  }
  // Unreachable: the loop always returns on the smallest size.
  return { size: 24, lineHeight: 34, paragraphGap: 13, paragraphs: [], lastBaseline: BODY_TOP_Y }
}

/**
 * Draw an image cover-cropped into a square frame (no stretching).
 * `focusY` (0 = top, 1 = bottom) biases the vertical crop for portraits so
 * the face keeps some headroom instead of being cut at the forehead.
 */
function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  x: number,
  y: number,
  size: number,
  focusY = 0.5
): void {
  const iw = image.naturalWidth || image.width
  const ih = image.naturalHeight || image.height
  if (!iw || !ih) return
  const scale = Math.max(size / iw, size / ih)
  const sw = size / scale
  const sh = size / scale
  const sy = Math.max(0, Math.min(ih - sh, (ih - sh) * focusY))
  ctx.drawImage(image, (iw - sw) / 2, sy, sw, sh, x, y, size, size)
}

/**
 * Portrait placeholder until a real photo is supplied: a calm monogram card
 * that matches the paper stock instead of a generic silhouette.
 */
function drawMonogramPortrait(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  content: AboutContentConfig,
  locale: ContentLocale
): void {
  const cx = x + size / 2
  const cy = y + size / 2

  ctx.fillStyle = '#e7e0d0'
  ctx.fillRect(x, y, size, size)

  // Soft tonal halo behind the monogram.
  const halo = ctx.createRadialGradient(cx, cy - 10, 20, cx, cy, size * 0.56)
  halo.addColorStop(0, 'rgba(255, 252, 245, 0.9)')
  halo.addColorStop(1, 'rgba(214, 203, 182, 0.35)')
  ctx.fillStyle = halo
  ctx.fillRect(x, y, size, size)

  // Fine inner keyline.
  ctx.strokeStyle = 'rgba(30, 25, 20, 0.16)'
  ctx.lineWidth = 2
  ctx.strokeRect(x + 14, y + 14, size - 28, size - 28)

  // Monogram initial.
  ctx.fillStyle = 'rgba(23, 19, 15, 0.86)'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const family = canvasFontFamily(locale, 'Georgia, serif')
  ctx.font = `bold ${Math.round(size * 0.54)}px ${family}`
  const initial = (content.heading.trim()[0] ?? 'F').toUpperCase()
  setCanvasTextDirection(ctx, false)
  ctx.fillText(initial, cx, cy - 14)

  // Short accent rule + caption.
  ctx.fillStyle = ACCENT_INK
  ctx.fillRect(cx - 24, y + size - 64, 48, 3)

  ctx.fillStyle = MUTED_INK
  ctx.font = `bold ${isRtlLocale(locale) ? 20 : 19}px ${family}`
  ctx.textBaseline = 'alphabetic'
  try {
    ;(ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing =
      isRtlLocale(locale) ? '0px' : '5px'
  } catch {
    /* letterSpacing unsupported — plain spacing still reads fine */
  }
  setCanvasTextDirection(ctx, isRtlLocale(locale))
  ctx.fillText(isRtlLocale(locale) ? 'تصویر' : 'PORTRAIT', cx, y + size - 34)
  try {
    ;(ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px'
  } catch {
    /* no-op */
  }
}

export function drawPaperSheet(
  ctx: CanvasRenderingContext2D,
  photo: HTMLImageElement | null,
  content: AboutContentConfig = getAboutContent('en'),
  locale: ContentLocale = 'en'
): void {
  const { width, height } = ctx.canvas
  const persian = isRtlLocale(locale)
  const bodyFamily = canvasFontFamily(locale, 'Georgia, serif')

  // Warm, clean document stock.
  const stock = ctx.createLinearGradient(0, 0, 0, height)
  stock.addColorStop(0, '#f8f5ee')
  stock.addColorStop(1, '#f2eee4')
  ctx.fillStyle = stock
  ctx.fillRect(0, 0, width, height)

  // Fixed, very faint tonal mottling so the sheet reads as paper, not a flat fill.
  const mottles: Array<[number, number, number, number]> = [
    [120, 180, 90, 0.05],
    [640, 320, 110, 0.04],
    [300, 760, 140, 0.035],
    [600, 880, 100, 0.04],
    [140, 560, 80, 0.03]
  ]
  for (const [mx, my, mr, alpha] of mottles) {
    ctx.fillStyle = `rgba(186, 174, 150, ${alpha})`
    ctx.beginPath()
    ctx.arc(mx, my, mr, 0, Math.PI * 2)
    ctx.fill()
  }

  // Portrait frame.
  const photoX = (width - PHOTO_SIZE) / 2
  const photoY = PHOTO_MARGIN

  // Hairline outer mat + crisp inner frame.
  ctx.strokeStyle = 'rgba(30, 25, 20, 0.22)'
  ctx.lineWidth = 1.5
  ctx.strokeRect(photoX - 9, photoY - 9, PHOTO_SIZE + 18, PHOTO_SIZE + 18)

  if (photo) {
    ctx.fillStyle = '#e7e0d0'
    ctx.fillRect(photoX, photoY, PHOTO_SIZE, PHOTO_SIZE)
    // Portrait sources are 3:4; bias the square crop slightly upward so the
    // hairline stays inside the frame on both the normal and creepy images.
    drawCoverImage(ctx, photo, photoX, photoY, PHOTO_SIZE, 0.3)
  } else {
    drawMonogramPortrait(ctx, photoX, photoY, PHOTO_SIZE, content, locale)
  }

  ctx.strokeStyle = 'rgba(30, 25, 20, 0.78)'
  ctx.lineWidth = 3
  ctx.strokeRect(photoX, photoY, PHOTO_SIZE, PHOTO_SIZE)

  // Name / heading under the portrait.
  ctx.fillStyle = INK
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.font = `bold ${persian ? 50 : 48}px ${bodyFamily}`
  setCanvasTextDirection(ctx, persian)
  try {
    ;(ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = persian
      ? '0px'
      : '6px'
  } catch {
    /* letterSpacing unsupported */
  }
  ctx.fillText(content.heading, width / 2, photoY + PHOTO_SIZE + 72)
  try {
    ;(ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px'
  } catch {
    /* no-op */
  }

  // Small accent rule separating the title from the bio.
  ctx.fillStyle = ACCENT_INK
  ctx.fillRect(width / 2 - 28, photoY + PHOTO_SIZE + 90, 56, 3)

  // Bio: auto-fitted so it always clears the footer rule.
  const layout = layoutBody(ctx, content, locale)
  ctx.fillStyle = INK
  ctx.textAlign = persian ? 'right' : 'left'
  setCanvasTextDirection(ctx, persian)
  ctx.font = `bold ${layout.size}px ${bodyFamily}`
  const bodyX = persian ? width - BODY_X : BODY_X
  let y = BODY_TOP_Y
  layout.paragraphs.forEach((paragraph, pi) => {
    paragraph.lines.forEach((line, li) => {
      if (pi > 0 && li === 0) y += layout.paragraphGap
      ctx.fillText(line, bodyX, y)
      if (li < paragraph.lines.length - 1) y += layout.lineHeight
    })
    if (pi < layout.paragraphs.length - 1) y += layout.lineHeight
  })

  // Footer: rule + fictional-content notice in accent ink.
  ctx.strokeStyle = 'rgba(30, 25, 20, 0.22)'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(BODY_X, FOOTER_RULE_Y)
  ctx.lineTo(width - BODY_X, FOOTER_RULE_Y)
  ctx.stroke()

  ctx.fillStyle = ACCENT_INK
  ctx.font = `bold ${persian ? 22 : 23}px ${bodyFamily}`
  ctx.textAlign = persian ? 'right' : 'left'
  setCanvasTextDirection(ctx, persian)
  ctx.textBaseline = 'alphabetic'
  const disclaimerLines = content.disclaimer.slice(0, 2)
  disclaimerLines.forEach((line, i) => {
    ctx.fillText(line, bodyX, FOOTER_RULE_Y + 40 + i * 32)
  })
}

