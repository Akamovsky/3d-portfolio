import * as THREE from 'three'
import type { ContentLocale } from '~~/content/localized'
import type { ProjectItem } from '~~/content/projects'
import { graphicsAnisotropy } from '~/utils/three/materialQuality'
import { canvasFontFamily, isRtlLocale, setCanvasTextDirection, wrapTextLines } from './canvasText'

/**
 * Project dossier sheet — the in-world page tucked inside each archive crate.
 *
 * Painted at runtime (no image downloads) in the visitor's language: title,
 * full description paragraphs, stack chips and the project link. The body
 * auto-fits between the header and stack so long Persian/English copy always
 * lands above the footer instead of clipping off the page.
 */
export const PROJECT_SHEET_LOGICAL_WIDTH = 1024
export const PROJECT_SHEET_LOGICAL_HEIGHT = 1408

const SHEET_ASPECT = PROJECT_SHEET_LOGICAL_HEIGHT / PROJECT_SHEET_LOGICAL_WIDTH
const MARGIN = 68
const INNER_W = PROJECT_SHEET_LOGICAL_WIDTH - MARGIN * 2

const INK = '#1e150e'
const SOFT_INK = 'rgba(30, 21, 14, 0.76)'
const HAIRLINE = 'rgba(30, 21, 14, 0.3)'

const LABELS: Record<ContentLocale, { kicker: string; stack: string; visit: string }> = {
  en: {
    kicker: 'ARCHIVE PROJECT',
    stack: 'STACK',
    visit: 'VISIT PROJECT ↗'
  },
  fa: {
    kicker: 'پروژهٔ آرشیو',
    stack: 'فناوری‌ها',
    visit: 'باز کردن پروژه ↗'
  }
}

const BODY_SIZES_LTR = [38, 36, 34, 32, 30, 28, 26, 24]
const BODY_SIZES_RTL = [36, 34, 32, 30, 28, 26, 24, 22]

const BODY_TOP = 262
const BODY_BOTTOM = 1042
const TITLE_BASELINE = 168
const HEADER_RULE_Y = 208
const STACK_LABEL_Y = 1082
const STACK_TOP = 1104
const FOOTER_RULE_Y = 1246
const VISIT_LABEL_Y = 1290
const LINK_BASELINE = 1336

function hexToRgba(hex: string, alpha: number): string {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!match) return `rgba(40, 31, 22, ${alpha})`
  const value = Number.parseInt(match[1]!, 16)
  const r = (value >> 16) & 255
  const g = (value >> 8) & 255
  const b = value & 255
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

function setLetterSpacing(ctx: CanvasRenderingContext2D, value: string): void {
  try {
    ;(ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = value
  } catch {
    /* Older canvas implementations ignore letterSpacing. */
  }
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.lineTo(x + w - radius, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius)
  ctx.lineTo(x + w, y + h - radius)
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h)
  ctx.lineTo(x + radius, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius)
  ctx.lineTo(x, y + radius)
  ctx.quadraticCurveTo(x, y, x + radius, y)
  ctx.closePath()
}

interface ParagraphLayout {
  lines: string[]
}

interface BodyLayout {
  size: number
  lineHeight: number
  paragraphGap: number
  paragraphs: ParagraphLayout[]
}

function layoutBody(
  ctx: CanvasRenderingContext2D,
  description: string[],
  family: string,
  persian: boolean
): BodyLayout {
  const sizes = persian ? BODY_SIZES_RTL : BODY_SIZES_LTR
  const maxHeight = BODY_BOTTOM - BODY_TOP
  for (let index = 0; index < sizes.length; index++) {
    const size = sizes[index]!
    const lineHeight = Math.round(size * (persian ? 1.72 : 1.42))
    const paragraphGap = Math.round(size * (persian ? 0.78 : 0.72))
    ctx.font = `${persian ? '500' : '400'} ${size}px ${family}`
    const paragraphs = description.map((paragraph) => ({
      lines: wrapTextLines(ctx, paragraph, INNER_W)
    }))
    let height = 0
    paragraphs.forEach((paragraph, pi) => {
      height += paragraph.lines.length * lineHeight
      if (pi > 0) height += paragraphGap
    })
    // Baseline sits at the bottom of each line box; reserve one line's
    // leading so the last descender still clears the stack area.
    const fits = height - lineHeight * 0.3 <= maxHeight || index === sizes.length - 1
    if (fits) {
      return { size, lineHeight, paragraphGap, paragraphs }
    }
  }
  return { size: sizes[sizes.length - 1]!, lineHeight: 34, paragraphGap: 14, paragraphs: [] }
}

interface Chip {
  text: string
  width: number
}

function layoutTechRows(
  ctx: CanvasRenderingContext2D,
  tech: string[],
  family: string
): Chip[][] {
  const CHIP_FONT = `600 22px ${family}`
  const CHIP_PAD_X = 20
  const CHIP_GAP = 12
  ctx.font = CHIP_FONT
  const rows: Chip[][] = []
  let row: Chip[] = []
  let rowWidth = 0
  for (const raw of tech) {
    const text = raw.trim()
    if (!text) continue
    const width = Math.ceil(ctx.measureText(text).width) + CHIP_PAD_X * 2
    if (row.length > 0 && rowWidth + CHIP_GAP + width > INNER_W) {
      rows.push(row)
      row = []
      rowWidth = 0
    }
    if (row.length > 0) rowWidth += CHIP_GAP
    row.push({ text, width })
    rowWidth += width
  }
  if (row.length > 0) rows.push(row)
  return rows
}

export function makeProjectSheetTexture(
  project: ProjectItem,
  locale: ContentLocale = 'en',
  low = false
): THREE.CanvasTexture {
  const scale = low ? 0.75 : 1
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(PROJECT_SHEET_LOGICAL_WIDTH * scale)
  canvas.height = Math.round(PROJECT_SHEET_LOGICAL_HEIGHT * scale)
  const ctx = canvas.getContext('2d')
  const W = PROJECT_SHEET_LOGICAL_WIDTH
  const H = PROJECT_SHEET_LOGICAL_HEIGHT
  const persian = isRtlLocale(locale)
  const serifFamily = canvasFontFamily(locale, 'Georgia, "Times New Roman", serif')
  const labelFamily = canvasFontFamily(locale, 'Georgia, "Times New Roman", serif')
  const accent = project.accentColor
  const labels = LABELS[locale]

  if (ctx) {
    ctx.scale(scale, scale)

    // Warm archival stock: light center, aged edges.
    const stock = ctx.createLinearGradient(0, 0, 0, H)
    stock.addColorStop(0, '#f2e9d5')
    stock.addColorStop(0.55, '#ebdfc7')
    stock.addColorStop(1, '#e3d5ba')
    ctx.fillStyle = stock
    ctx.fillRect(0, 0, W, H)

    const edge = ctx.createRadialGradient(W / 2, H * 0.46, W * 0.25, W / 2, H * 0.5, H * 0.72)
    edge.addColorStop(0, 'rgba(255, 250, 237, 0)')
    edge.addColorStop(0.72, 'rgba(133, 103, 64, 0.04)')
    edge.addColorStop(1, 'rgba(94, 68, 38, 0.2)')
    ctx.fillStyle = edge
    ctx.fillRect(0, 0, W, H)

    // Faint deterministic mottles so the page reads as paper, not a flat fill.
    const mottles: Array<[number, number, number, number]> = [
      [150, 240, 120, 0.018],
      [840, 130, 90, 0.016],
      [760, 700, 150, 0.014],
      [230, 980, 130, 0.016],
      [520, 560, 105, 0.012],
      [310, 1330, 110, 0.014]
    ]
    for (const [mx, my, mr, alpha] of mottles) {
      ctx.fillStyle = `rgba(150, 122, 82, ${alpha})`
      ctx.beginPath()
      ctx.arc(mx, my, mr, 0, Math.PI * 2)
      ctx.fill()
    }
    // Very light horizontal fibres.
    let seed = 0x51f15e
    for (let i = 0; i < 220; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0
      const r = seed / 4294967296
      seed = (seed * 1664525 + 1013904223) >>> 0
      const r2 = seed / 4294967296
      ctx.fillStyle = `rgba(90, 67, 40, ${0.018 + r2 * 0.022})`
      ctx.fillRect(r * W, r2 * H, 24 + r2 * 90, 1)
    }

    // Accent header band + inner keyline.
    ctx.fillStyle = accent
    ctx.fillRect(0, 0, W, 16)
    ctx.strokeStyle = hexToRgba(accent, 0.36)
    ctx.lineWidth = 2
    ctx.strokeRect(34, 40, W - 68, H - 74)
    ctx.strokeStyle = 'rgba(30, 21, 14, 0.16)'
    ctx.lineWidth = 1
    ctx.strokeRect(42, 48, W - 84, H - 90)

    // Kicker row: small accent seal + spaced label.
    const kickerBaseline = 86
    ctx.font = `700 20px ${labelFamily}`
    const kickerText = labels.kicker
    const kickerWidth = ctx.measureText(kickerText).width
    const kickerSpacing = persian ? 0 : 3.4
    setLetterSpacing(ctx, `${kickerSpacing}px`)
    ctx.textBaseline = 'alphabetic'
    ctx.fillStyle = SOFT_INK
    ctx.textAlign = persian ? 'right' : 'left'
    setCanvasTextDirection(ctx, persian)
    const kickerX = persian ? W - MARGIN : MARGIN
    ctx.fillText(kickerText, kickerX, kickerBaseline)
    setLetterSpacing(ctx, '0px')
    const sealSize = 14
    const sealX = persian ? kickerX - kickerWidth - 26 : kickerX + kickerWidth + 12
    ctx.fillStyle = accent
    ctx.fillRect(sealX, kickerBaseline - sealSize + 2, sealSize, sealSize)

    // Project title — shrink-to-fit on one line, heavy ink.
    let titleSize = persian ? 68 : 72
    ctx.font = `700 ${titleSize}px ${serifFamily}`
    while (
      ctx.measureText(project.title).width > INNER_W &&
      titleSize > (persian ? 38 : 40)
    ) {
      titleSize -= 2
      ctx.font = `700 ${titleSize}px ${serifFamily}`
    }
    setLetterSpacing(ctx, persian ? '0px' : '1.2px')
    ctx.fillStyle = INK
    ctx.textAlign = persian ? 'right' : 'left'
    setCanvasTextDirection(ctx, persian)
    ctx.fillText(project.title, persian ? W - MARGIN : MARGIN, TITLE_BASELINE)
    setLetterSpacing(ctx, '0px')

    // Header rule + accent underline.
    ctx.fillStyle = HAIRLINE
    ctx.fillRect(MARGIN, HEADER_RULE_Y, INNER_W, 2)
    const accentRuleW = 92
    ctx.fillStyle = accent
    ctx.fillRect(
      persian ? W - MARGIN - accentRuleW : MARGIN,
      HEADER_RULE_Y - 2,
      accentRuleW,
      6
    )

    // Body copy — auto-fitted above the stack.
    const body = layoutBody(ctx, project.description, serifFamily, persian)
    ctx.font = `${persian ? '500' : '400'} ${body.size}px ${serifFamily}`
    ctx.fillStyle = INK
    ctx.textAlign = persian ? 'right' : 'left'
    setCanvasTextDirection(ctx, persian)
    const bodyX = persian ? W - MARGIN : MARGIN
    let y = BODY_TOP
    body.paragraphs.forEach((paragraph, pi) => {
      if (pi > 0) y += body.paragraphGap
      paragraph.lines.forEach((line, li) => {
        // First baseline sits one line-height down so ascenders start at BODY_TOP.
        const baseline = y + body.size * 0.86 + li * body.lineHeight
        ctx.fillText(line, bodyX, baseline)
      })
      y += paragraph.lines.length * body.lineHeight
    })

    // Stack chips.
    ctx.font = `700 18px ${labelFamily}`
    setLetterSpacing(ctx, persian ? '0px' : '2.6px')
    ctx.fillStyle = SOFT_INK
    ctx.textAlign = persian ? 'right' : 'left'
    setCanvasTextDirection(ctx, persian)
    ctx.fillText(labels.stack, persian ? W - MARGIN : MARGIN, STACK_LABEL_Y)
    setLetterSpacing(ctx, '0px')

    const rows = layoutTechRows(ctx, project.tech, serifFamily)
    const CHIP_H = 44
    const CHIP_GAP_X = 12
    const CHIP_GAP_Y = 10
    rows.forEach((row, rowIndex) => {
      const rowY = STACK_TOP + rowIndex * (CHIP_H + CHIP_GAP_Y)
      if (persian) {
        let x = W - MARGIN
        for (const chip of row) {
          x -= chip.width
          roundRectPath(ctx, x, rowY, chip.width, CHIP_H, 22)
          ctx.fillStyle = hexToRgba(accent, 0.16)
          ctx.fill()
          ctx.strokeStyle = hexToRgba(accent, 0.72)
          ctx.lineWidth = 1.6
          ctx.stroke()
          ctx.font = `600 22px ${serifFamily}`
          ctx.fillStyle = INK
          ctx.textAlign = 'center'
          setCanvasTextDirection(ctx, false)
          ctx.textBaseline = 'middle'
          ctx.fillText(chip.text, x + chip.width / 2, rowY + CHIP_H / 2 + 1)
          x -= CHIP_GAP_X
        }
      } else {
        let x = MARGIN
        for (const chip of row) {
          roundRectPath(ctx, x, rowY, chip.width, CHIP_H, 22)
          ctx.fillStyle = hexToRgba(accent, 0.16)
          ctx.fill()
          ctx.strokeStyle = hexToRgba(accent, 0.72)
          ctx.lineWidth = 1.6
          ctx.stroke()
          ctx.font = `600 22px ${serifFamily}`
          ctx.fillStyle = INK
          ctx.textAlign = 'center'
          setCanvasTextDirection(ctx, false)
          ctx.textBaseline = 'middle'
          ctx.fillText(chip.text, x + chip.width / 2, rowY + CHIP_H / 2 + 1)
          x += chip.width + CHIP_GAP_X
        }
      }
    })

    // Footer: rule, visit call-to-action + printed link.
    ctx.fillStyle = HAIRLINE
    ctx.fillRect(MARGIN, FOOTER_RULE_Y, INNER_W, 2)
    const footerAccentW = 46
    ctx.fillStyle = accent
    ctx.fillRect(
      persian ? W - MARGIN - footerAccentW : MARGIN,
      FOOTER_RULE_Y - 2,
      footerAccentW,
      6
    )

    let visitSize = persian ? 25 : 24
    ctx.font = `700 ${visitSize}px ${labelFamily}`
    while (ctx.measureText(labels.visit).width > INNER_W && visitSize > 18) {
      visitSize -= 1
      ctx.font = `700 ${visitSize}px ${labelFamily}`
    }
    setLetterSpacing(ctx, persian ? '0px' : '1.8px')
    ctx.fillStyle = INK
    ctx.textAlign = persian ? 'right' : 'left'
    setCanvasTextDirection(ctx, persian)
    ctx.fillText(labels.visit, persian ? W - MARGIN : MARGIN, VISIT_LABEL_Y)
    setLetterSpacing(ctx, '0px')

    if (project.link) {
      let linkSize = 25
      ctx.font = `${persian ? '500' : '400'} ${linkSize}px ${serifFamily}`
      while (ctx.measureText(project.link).width > INNER_W && linkSize > 16) {
        linkSize -= 1
        ctx.font = `${persian ? '500' : '400'} ${linkSize}px ${serifFamily}`
      }
      ctx.fillStyle = SOFT_INK
      ctx.textAlign = persian ? 'right' : 'left'
      setCanvasTextDirection(ctx, false)
      ctx.fillText(project.link, persian ? W - MARGIN : MARGIN, LINK_BASELINE)
    }

    ctx.textBaseline = 'alphabetic'
  }

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = graphicsAnisotropy(low ? 4 : 8, 16)
  return texture
}

/** Canvas pixel size for a quality tier (logical 1024 × 1408, Low 0.75×). */
export function projectSheetPixelSize(low = false): { width: number; height: number } {
  const scale = low ? 0.75 : 1
  return {
    width: Math.round(PROJECT_SHEET_LOGICAL_WIDTH * scale),
    height: Math.round(PROJECT_SHEET_LOGICAL_HEIGHT * scale)
  }
}

/** Kept for callers that derive plane dimensions from the sheet aspect. */
export const PROJECT_SHEET_ASPECT = SHEET_ASPECT
