import type { ContentLocale } from '~~/content/localized'

/** Bundled Persian webfont stack for canvas-painted in-world content. */
export const PERSIAN_CANVAS_FONT = "'Vazirmatn', Tahoma, 'Segoe UI', sans-serif"

export function isRtlLocale(locale: ContentLocale): boolean {
  return locale === 'fa'
}

/** Persian uses Vazirmatn; English keeps each texture's original family. */
export function canvasFontFamily(locale: ContentLocale, latinFamily: string): string {
  return locale === 'fa' ? PERSIAN_CANVAS_FONT : latinFamily
}

/**
 * Set canvas text direction explicitly. Persian copy is shaped right-to-left;
 * Latin brand names / codes keep LTR even inside the Persian layout.
 */
export function setCanvasTextDirection(
  ctx: CanvasRenderingContext2D,
  rtl: boolean
): void {
  try {
    ctx.direction = rtl ? 'rtl' : 'ltr'
  } catch {
    /* Older engines ignore direction; text still draws in logical order. */
  }
}

/** Greedy word wrap returning the lines that fit `maxWidth`. */
export function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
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
