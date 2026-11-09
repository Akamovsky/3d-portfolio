import * as THREE from 'three'
import { environmentConfig } from '~/config/three/environment.config'
import { aboutConfig } from '~/config/content/about.config'

const TEXTURE_WIDTH = 768
const TEXTURE_HEIGHT = 1024
const PHOTO_SIZE = 300
const PHOTO_MARGIN = 70

function drawHorns(ctx: CanvasRenderingContext2D, cx: number, cy: number, scale: number): void {
  ctx.save()
  ctx.translate(cx, cy)

  ctx.strokeStyle = 'rgba(15, 10, 8, 0.82)'
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  ctx.lineWidth = 4.5 * scale
  ctx.beginPath()
  ctx.moveTo(-14 * scale, -6 * scale)
  ctx.bezierCurveTo(-20 * scale, -14 * scale, -19 * scale, -24 * scale, -13 * scale, -31 * scale)
  ctx.stroke()

  ctx.lineWidth = 3.6 * scale
  ctx.beginPath()
  ctx.moveTo(13 * scale, -6 * scale)
  ctx.bezierCurveTo(21 * scale, -12 * scale, 17 * scale, -26 * scale, 14 * scale, -33 * scale)
  ctx.stroke()

  ctx.fillStyle = 'rgba(15, 10, 8, 0.55)'
  ctx.lineWidth = 1.4 * scale
  ctx.beginPath()
  ctx.moveTo(-14 * scale, -6 * scale)
  ctx.bezierCurveTo(-19 * scale, -14 * scale, -18 * scale, -22 * scale, -13.5 * scale, -29 * scale)
  ctx.bezierCurveTo(-15.5 * scale, -21 * scale, -15 * scale, -13 * scale, -12.5 * scale, -7 * scale)
  ctx.closePath()
  ctx.fill()

  ctx.beginPath()
  ctx.moveTo(13 * scale, -6 * scale)
  ctx.bezierCurveTo(19.5 * scale, -12 * scale, 16 * scale, -24 * scale, 14 * scale, -31 * scale)
  ctx.bezierCurveTo(12 * scale, -23 * scale, 12.5 * scale, -13 * scale, 11.5 * scale, -7 * scale)
  ctx.closePath()
  ctx.fill()

  ctx.restore()
}

function drawPaper(ctx: CanvasRenderingContext2D, photo: HTMLImageElement | null): void {
  const { width, height } = ctx.canvas

  // Clean, crisp natural white paper stock (clean document sheet)
  ctx.fillStyle = '#f6f4ee'
  ctx.fillRect(0, 0, width, height)

  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = `rgba(180, 170, 150, ${0.015 + Math.random() * 0.02})`
    ctx.beginPath()
    ctx.arc(Math.random() * width, Math.random() * height, 20 + Math.random() * 70, 0, Math.PI * 2)
    ctx.fill()
  }

  const photoX = (width - PHOTO_SIZE) / 2
  const photoY = PHOTO_MARGIN

  ctx.fillStyle = '#e8e4d8'
  ctx.fillRect(photoX, photoY, PHOTO_SIZE, PHOTO_SIZE)

  if (photo) {
    ctx.drawImage(photo, photoX, photoY, PHOTO_SIZE, PHOTO_SIZE)
  } else {
    ctx.fillStyle = '#d8d4c8'
    ctx.fillRect(photoX + 16, photoY + 16, PHOTO_SIZE - 32, PHOTO_SIZE - 32)
    ctx.fillStyle = '#4a463e'
    ctx.font = 'bold 24px Georgia, serif'
    ctx.textAlign = 'center'
    ctx.fillText('PORTRAIT', width / 2, photoY + PHOTO_SIZE / 2)
  }

  drawHorns(
    ctx,
    photoX + PHOTO_SIZE / 2,
    photoY + PHOTO_SIZE * 0.34,
    PHOTO_SIZE / 300
  )

  ctx.strokeStyle = 'rgba(30, 25, 20, 0.7)'
  ctx.lineWidth = 3
  ctx.strokeRect(photoX, photoY, PHOTO_SIZE, PHOTO_SIZE)

  // Bold high-contrast dark ink for crisp legibility from standing distance
  ctx.fillStyle = '#0f0d0a'
  ctx.textAlign = 'center'
  ctx.font = 'bold 48px Georgia, serif'
  ctx.fillText(aboutConfig.heading, width / 2, photoY + PHOTO_SIZE + 68)

  ctx.font = 'bold 32px Georgia, serif'
  ctx.textAlign = 'left'
  let y = photoY + PHOTO_SIZE + 124
  for (const paragraph of aboutConfig.paragraphs) {
    const words = paragraph.split(' ')
    let line = ''
    for (const word of words) {
      const testLine = line + word + ' '
      if (ctx.measureText(testLine).width > width - 120) {
        ctx.fillText(line, 60, y)
        line = word + ' '
        y += 44
      } else {
        line = testLine
      }
    }
    ctx.fillText(line, 60, y)
    y += 60
  }
}

export function createPaperTexture(): THREE.CanvasTexture | null {
  const canvas = document.createElement('canvas')
  canvas.width = TEXTURE_WIDTH
  canvas.height = TEXTURE_HEIGHT
  const ctx = canvas.getContext('2d')
  // No 2D context (e.g. jsdom): the paper falls back to an untextured but
  // still functional material instead of crashing scene construction.
  if (!ctx) return null

  drawPaper(ctx, null)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8

  if (aboutConfig.photoSrc) {
    const image = new Image()
    image.onload = () => {
      drawPaper(ctx, image)
      texture.needsUpdate = true
    }
    image.onerror = () => {
      drawPaper(ctx, null)
      texture.needsUpdate = true
    }
    image.src = aboutConfig.photoSrc
  }

  return texture
}

// Ensure the null-safe return type flows to callers.
export type PaperTexture = THREE.CanvasTexture | null
