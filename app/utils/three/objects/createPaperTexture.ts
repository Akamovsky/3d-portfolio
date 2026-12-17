import * as THREE from 'three'
import { aboutConfig } from '~/config/content/about.config'
import { aboutPhotoMoodAt, type AboutPhotoMood } from './aboutPhotoGlitch'

const TEXTURE_WIDTH = 768
const TEXTURE_HEIGHT = 1024
const PHOTO_SIZE = 300
const PHOTO_MARGIN = 64
const BODY_X = 60
const BODY_MAX_WIDTH = TEXTURE_WIDTH - BODY_X * 2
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

/** Word-wrap one paragraph to the sheet's text column. */
function wrapParagraph(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(' ')) {
    const test = line ? `${line} ${word}` : word
    if (line && ctx.measureText(test).width > maxWidth) {
      lines.push(line)
      line = word
    } else {
      line = test
    }
  }
  if (line) lines.push(line)
  return lines
}

/** Pick the largest body size whose wrapped bio ends above the footer rule. */
function layoutBody(ctx: CanvasRenderingContext2D): {
  size: number
  lineHeight: number
  paragraphGap: number
  paragraphs: WrappedParagraph[]
  lastBaseline: number
} {
  for (const size of BODY_FONT_SIZES) {
    ctx.font = `bold ${size}px Georgia, serif`
    const lineHeight = Math.round(size * 1.42)
    const paragraphGap = Math.round(size * 0.56)
    const paragraphs = aboutConfig.paragraphs.map((p) => ({
      lines: wrapParagraph(ctx, p, BODY_MAX_WIDTH)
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
  size: number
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
  ctx.font = `bold ${Math.round(size * 0.54)}px Georgia, serif`
  const initial = (aboutConfig.heading.trim()[0] ?? 'F').toUpperCase()
  ctx.fillText(initial, cx, cy - 14)

  // Short accent rule + caption.
  ctx.fillStyle = ACCENT_INK
  ctx.fillRect(cx - 24, y + size - 64, 48, 3)

  ctx.fillStyle = MUTED_INK
  ctx.font = 'bold 19px Georgia, serif'
  ctx.textBaseline = 'alphabetic'
  try {
    ;(ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '5px'
  } catch {
    /* letterSpacing unsupported — plain spacing still reads fine */
  }
  ctx.fillText('PORTRAIT', cx, y + size - 34)
  try {
    ;(ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px'
  } catch {
    /* no-op */
  }
}

function drawPaper(ctx: CanvasRenderingContext2D, photo: HTMLImageElement | null): void {
  const { width, height } = ctx.canvas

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
    drawMonogramPortrait(ctx, photoX, photoY, PHOTO_SIZE)
  }

  ctx.strokeStyle = 'rgba(30, 25, 20, 0.78)'
  ctx.lineWidth = 3
  ctx.strokeRect(photoX, photoY, PHOTO_SIZE, PHOTO_SIZE)

  // Name / heading under the portrait.
  ctx.fillStyle = INK
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.font = 'bold 48px Georgia, serif'
  try {
    ;(ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '6px'
  } catch {
    /* letterSpacing unsupported */
  }
  ctx.fillText(aboutConfig.heading, width / 2, photoY + PHOTO_SIZE + 72)
  try {
    ;(ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px'
  } catch {
    /* no-op */
  }

  // Small accent rule separating the title from the bio.
  ctx.fillStyle = ACCENT_INK
  ctx.fillRect(width / 2 - 28, photoY + PHOTO_SIZE + 90, 56, 3)

  // Bio: auto-fitted so it always clears the footer rule.
  const layout = layoutBody(ctx)
  ctx.fillStyle = INK
  ctx.textAlign = 'left'
  ctx.font = `bold ${layout.size}px Georgia, serif`
  let y = BODY_TOP_Y
  layout.paragraphs.forEach((paragraph, pi) => {
    paragraph.lines.forEach((line, li) => {
      if (pi > 0 && li === 0) y += layout.paragraphGap
      ctx.fillText(line, BODY_X, y)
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
  ctx.font = 'bold 23px Georgia, serif'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  const disclaimerLines = aboutConfig.disclaimer.slice(0, 2)
  disclaimerLines.forEach((line, i) => {
    ctx.fillText(line, BODY_X, FOOTER_RULE_Y + 40 + i * 32)
  })
}

export interface PaperTextureRig {
  texture: THREE.CanvasTexture
  /**
   * Advance the portrait scare loop to `timeMs` since scene start. Redraws
   * the sheet only when the mood flips (normal ↔ creepy); returns true when
   * the canvas was redrawn.
   */
  update: (timeMs: number) => boolean
  /** Current portrait mood (diagnostics / QA harness). */
  getMood: () => AboutPhotoMood
  dispose: () => void
}

export function createPaperTexture(): PaperTextureRig | null {
  const canvas = document.createElement('canvas')
  canvas.width = TEXTURE_WIDTH
  canvas.height = TEXTURE_HEIGHT
  const ctx = canvas.getContext('2d')
  // No 2D context (e.g. jsdom): the paper falls back to an untextured but
  // still functional material instead of crashing scene construction.
  if (!ctx) return null
  const context: CanvasRenderingContext2D = ctx

  drawPaper(context, null)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8

  let disposed = false
  let currentMood: AboutPhotoMood = 'normal'
  let normalReady = false
  let creepyReady = false

  const normalImage = aboutConfig.photoSrc ? new Image() : null
  const creepyImage = aboutConfig.photoCreepySrc ? new Image() : null

  function photoFor(mood: AboutPhotoMood): HTMLImageElement | null {
    if (mood === 'creepy' && creepyReady && creepyImage) return creepyImage
    if (normalReady && normalImage) return normalImage
    return null
  }

  function redraw(mood: AboutPhotoMood): void {
    if (disposed) return
    drawPaper(context, photoFor(mood))
    texture.needsUpdate = true
  }

  if (normalImage && aboutConfig.photoSrc) {
    normalImage.onload = () => {
      normalReady = true
      redraw(currentMood)
    }
    normalImage.onerror = () => {
      // Keep the monogram fallback (or the creepy image when in that phase).
      normalReady = false
      redraw(currentMood)
    }
    normalImage.src = aboutConfig.photoSrc
  }

  if (creepyImage && aboutConfig.photoCreepySrc) {
    creepyImage.onload = () => {
      creepyReady = true
      if (currentMood === 'creepy') redraw(currentMood)
    }
    creepyImage.onerror = () => {
      // Missing scare variant silently falls back to the normal portrait.
      creepyReady = false
    }
    creepyImage.src = aboutConfig.photoCreepySrc
  }

  function update(timeMs: number): boolean {
    const mood = aboutPhotoMoodAt(timeMs)
    if (mood === currentMood) return false
    currentMood = mood
    redraw(currentMood)
    return true
  }

  function dispose(): void {
    disposed = true
    if (normalImage) {
      normalImage.onload = null
      normalImage.onerror = null
    }
    if (creepyImage) {
      creepyImage.onload = null
      creepyImage.onerror = null
    }
    texture.dispose()
  }

  return { texture, update, getMood: () => currentMood, dispose }
}
