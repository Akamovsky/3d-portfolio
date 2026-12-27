import { graphicsAnisotropy } from '~/utils/three/materialQuality'
import * as THREE from 'three'
import type { WindowContent } from '~~/content/windows'
import type { ContentLocale } from '~~/content/localized'
import {
  canvasFontFamily,
  isRtlLocale,
  setCanvasTextDirection,
  wrapTextLines
} from '~/utils/three/textures/canvasText'

export const CONTENT_W = 1024
export const CONTENT_H = 576
export const CONTENT_VISIBLE_LINES = 9
/** Symmetric side margins keep the body column centered on the panel. */
const BODY_SIDE_MARGIN = 92
const BODY_MAX_WIDTH = CONTENT_W - BODY_SIDE_MARGIN * 2

/** One TV screen's content texture plus redraw/measure helpers. */
export interface TvContentScreen {
  texture: THREE.CanvasTexture | null
  /** Total wrapped lines (0 when canvas is unavailable in jsdom). */
  totalLines: () => number
  /** Redraw the texture at a scroll offset (no-op when unavailable). */
  redraw: (scrollLines: number) => void
}

/** Retro CRT pixel grid: scanlines plus fine vertical phosphor columns. */
function drawPixelGrid(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const cell = 4
  ctx.fillStyle = 'rgba(0, 0, 0, 0.15)'
  for (let y = 0; y < h; y += cell) ctx.fillRect(0, y, w, 1)
  ctx.fillStyle = 'rgba(0, 0, 0, 0.09)'
  for (let x = 0; x < w; x += cell) ctx.fillRect(x, 0, 1, h)
}


function bodyFont(locale: ContentLocale, size: number): string {
  return locale === 'fa'
    ? `500 ${size}px ${canvasFontFamily(locale, 'Georgia, serif')}`
    : `${size}px ${canvasFontFamily(locale, 'Georgia, serif')}`
}

interface TvLine {
  text: string
  /** Stretch the words so both edges of the line share the column width. */
  justify: boolean
}

/**
 * Word-wrap the explanation paragraphs to the panel width ('' = paragraph
 * gap). Every line except the last line of a paragraph is marked justified so
 * the body column has a clean left and right edge.
 */
function wrappedContentLines(
  ctx: CanvasRenderingContext2D,
  content: WindowContent,
  locale: ContentLocale
): TvLine[] {
  ctx.font = bodyFont(locale, 30)
  const maxWidth = BODY_MAX_WIDTH
  const out: TvLine[] = []
  content.paragraphs.forEach((paragraph, pi) => {
    if (pi > 0) out.push({ text: '', justify: false })
    const lines = wrapTextLines(ctx, paragraph, maxWidth)
    lines.forEach((text, li) => {
      out.push({ text, justify: li < lines.length - 1 })
    })
  })
  return out
}

/**
 * Draws one wrapped line. Justified lines are painted word by word with the
 * extra space shared evenly between words, so the line fills the full column
 * width on both the start and end edge. RTL lines advance from right to left,
 * LTR lines from left to right. The last line of a paragraph keeps its
 * natural width (standard typographic justification).
 */
function drawTvLine(
  ctx: CanvasRenderingContext2D,
  line: TvLine,
  textX: number,
  y: number,
  maxWidth: number,
  persian: boolean
): void {
  if (!line.text) return
  const words = line.text.split(' ')
  if (!line.justify || words.length < 2) {
    ctx.fillText(line.text, textX, y)
    return
  }
  const widths = words.map((word) => ctx.measureText(word).width)
  const wordsWidth = widths.reduce((sum, width) => sum + width, 0)
  const gap = Math.max(0, (maxWidth - wordsWidth) / (words.length - 1))
  if (gap <= 0) {
    ctx.fillText(line.text, textX, y)
    return
  }
  let cursor = textX
  for (let i = 0; i < words.length; i++) {
    const word = words[i]!
    ctx.fillText(word, cursor, y)
    const step = (widths[i] ?? 0) + gap
    cursor += persian ? -step : step
  }
}

/**
 * Draws one company's content onto its TV texture at a scroll offset.
 * The screen shows CONTENT_VISIBLE_LINES wrapped lines at a time; the
 * the ↑/↓ keys (or a vertical touch drag) scroll the rest (scrollActiveTvText).
 */
function drawContent(
  ctx: CanvasRenderingContext2D,
  content: WindowContent,
  index: number,
  scrollLines: number,
  locale: ContentLocale
): void {
  const persian = isRtlLocale(locale)
  const family = canvasFontFamily(locale, 'Georgia, serif')
  // A powered LCD is never pure black — the panel reads as dark gray, but
  // FLAT: no center lift. A radial bias glow here blooms into a hotspot that
  // washes out the body text; legibility needs the even dark panel.
  ctx.fillStyle = '#181c24'
  ctx.fillRect(0, 0, CONTENT_W, CONTENT_H)

  const accent = content.accentColor ?? '#c9c4b8'
  // Centered company heading (no side tick): auto-fit long names to one line.
  setCanvasTextDirection(ctx, persian)
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'center'
  ctx.fillStyle = accent
  let headingSize = persian ? 68 : 72
  ctx.font = `bold ${headingSize}px ${family}`
  const headingWidth = ctx.measureText(content.heading).width
  const maxHeadingWidth = CONTENT_W - 220
  if (headingWidth > maxHeadingWidth) {
    headingSize = Math.max(40, Math.floor(headingSize * (maxHeadingWidth / headingWidth)))
    ctx.font = `bold ${headingSize}px ${family}`
  }
  ctx.fillText(content.heading, CONTENT_W / 2, 116)

  // Symmetric, centered body column; lines stay justified to BODY_MAX_WIDTH.
  const bodyTextX = persian ? CONTENT_W - BODY_SIDE_MARGIN : BODY_SIDE_MARGIN
  ctx.fillStyle = '#c9c4b8'
  ctx.font = bodyFont(locale, 30)
  ctx.textAlign = persian ? 'right' : 'left'
  setCanvasTextDirection(ctx, persian)
  const wrappedLines = wrappedContentLines(ctx, content, locale)
  wrappedLines
    .slice(scrollLines, scrollLines + CONTENT_VISIBLE_LINES)
    .forEach((line, i) => {
      drawTvLine(ctx, line, bodyTextX, 196 + i * 40, BODY_MAX_WIDTH, persian)
    })

  // Soft edge fades say "more text this way": shadowed bottom edge =
  // scroll down for more, shadowed top edge = more above.
  if (scrollLines > 0) {
    const topFade = ctx.createLinearGradient(0, 0, 0, 90)
    topFade.addColorStop(0, 'rgba(24, 28, 36, 0.85)')
    topFade.addColorStop(1, 'rgba(24, 28, 36, 0)')
    ctx.fillStyle = topFade
    ctx.fillRect(0, 0, CONTENT_W, 90)
  }
  if (scrollLines + CONTENT_VISIBLE_LINES < wrappedLines.length) {
    const bottomFade = ctx.createLinearGradient(0, CONTENT_H - 90, 0, CONTENT_H)
    bottomFade.addColorStop(0, 'rgba(24, 28, 36, 0)')
    bottomFade.addColorStop(1, 'rgba(24, 28, 36, 0.92)')
    ctx.fillStyle = bottomFade
    ctx.fillRect(0, CONTENT_H - 90, CONTENT_W, 90)
  }

  // Scrollbar (only when the text overflows): track + thumb sized by
  // visible/total lines, so scroll position reads at a glance — plus a
  // down chevron at the bottom edge while more text waits below.
  if (wrappedLines.length > CONTENT_VISIBLE_LINES) {
    const trackX = CONTENT_W - 52
    const trackTop = 170
    const trackH = CONTENT_H - 240
    ctx.fillStyle = 'rgba(255, 255, 255, 0.10)'
    ctx.beginPath()
    if (typeof ctx.roundRect === 'function') ctx.roundRect(trackX, trackTop, 10, trackH, 5)
    else ctx.rect(trackX, trackTop, 10, trackH)
    ctx.fill()
    const thumbH = Math.max(36, (trackH * CONTENT_VISIBLE_LINES) / wrappedLines.length)
    const maxScroll = wrappedLines.length - CONTENT_VISIBLE_LINES
    const thumbY =
      trackTop + (maxScroll > 0 ? ((trackH - thumbH) * scrollLines) / maxScroll : 0)
    ctx.fillStyle = 'rgba(255, 190, 90, 0.9)'
    ctx.beginPath()
    if (typeof ctx.roundRect === 'function') ctx.roundRect(trackX, thumbY, 10, thumbH, 5)
    else ctx.rect(trackX, thumbY, 10, thumbH)
    ctx.fill()
    if (scrollLines + CONTENT_VISIBLE_LINES < wrappedLines.length) {
      // "More below" cue: centered under the body column, clear of the text
      // descenders and the CH tag in the bottom-right corner.
      const cueX = CONTENT_W / 2
      const cueBaseY = 546
      ctx.fillStyle = 'rgba(255, 190, 90, 0.95)'
      ctx.beginPath()
      ctx.moveTo(cueX - 12, cueBaseY)
      ctx.lineTo(cueX + 12, cueBaseY)
      ctx.lineTo(cueX, cueBaseY + 12)
      ctx.closePath()
      ctx.fill()
    }
  }

  // Channel tag (Latin code stays LTR even in the Persian layout)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.38)'
  ctx.font = 'bold 24px "Courier New", monospace'
  ctx.textAlign = 'right'
  setCanvasTextDirection(ctx, false)
  ctx.fillText(`CH-0${index + 1}`, CONTENT_W - 48, CONTENT_H - 36)

  drawPixelGrid(ctx, CONTENT_W, CONTENT_H)

  // Gentle vignette so the panel edges sit slightly darker than its center —
  // reads as screen depth against the bias glow behind the chassis.
  const vignette = ctx.createRadialGradient(
    CONTENT_W / 2,
    CONTENT_H / 2,
    CONTENT_H * 0.35,
    CONTENT_W / 2,
    CONTENT_H / 2,
    CONTENT_W * 0.62
  )
  vignette.addColorStop(0, 'rgba(0, 0, 0, 0)')
  vignette.addColorStop(1, 'rgba(0, 0, 0, 0.45)')
  ctx.fillStyle = vignette
  ctx.fillRect(0, 0, CONTENT_W, CONTENT_H)
}


/**
 * Draws one company's content onto its TV texture at a scroll offset.
 * The screen shows CONTENT_VISIBLE_LINES wrapped lines at a time; the
 * ↑/↓ keys (or a vertical touch drag) scroll the rest.
 */
export function createTvContentScreen(
  content: WindowContent,
  index: number,
  locale: ContentLocale = 'en'
): TvContentScreen {
  const empty: TvContentScreen = {
    texture: null,
    totalLines: () => 0,
    redraw: () => {}
  }
  if (typeof document === 'undefined') return empty
  const canvas = document.createElement('canvas')
  canvas.width = CONTENT_W
  canvas.height = CONTENT_H
  const ctx = canvas.getContext('2d')
  if (!ctx) return empty
  drawContent(ctx, content, index, 0, locale)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = graphicsAnisotropy(1, 16)
  // Pixel-crisp magnification for the retro CRT screen; mipmaps keep the
  // text smooth and readable from across the hallway.
  texture.magFilter = THREE.NearestFilter
  return {
    texture,
    totalLines: () => wrappedContentLines(ctx, content, locale).length,
    redraw: (scrollLines: number) => {
      drawContent(ctx, content, index, scrollLines, locale)
      texture.needsUpdate = true
    }
  }
}
