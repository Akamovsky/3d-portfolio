import * as THREE from 'three'
import type { TechStackItem } from '~/config/content/techStack.config'
import {
  POSTGRES_LOGO_BODY,
  POSTGRES_LOGO_EYES,
  POSTGRES_LOGO_STROKES,
  POSTGRES_LOGO_VIEW
} from './postgresqlLogoGeometry'

const POSTER_WIDTH = 512
const POSTER_HEIGHT = 640

function drawTechLogo(
  ctx: CanvasRenderingContext2D,
  item: TechStackItem,
  cx: number,
  cy: number,
  size: number
): void {
  ctx.save()
  ctx.translate(cx, cy)

  const color = item.color
  const accent = item.accentColor ?? '#ffffff'

  switch (item.id) {
    case 'vue': {
      const s = size / 100
      // Outer Green V
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.moveTo(-52 * s, -45 * s)
      ctx.lineTo(0, 52 * s)
      ctx.lineTo(52 * s, -45 * s)
      ctx.lineTo(31 * s, -45 * s)
      ctx.lineTo(0, 4 * s)
      ctx.lineTo(-31 * s, -45 * s)
      ctx.closePath()
      ctx.fill()

      // Inner Dark Blue V
      ctx.fillStyle = accent
      ctx.beginPath()
      ctx.moveTo(-27 * s, -45 * s)
      ctx.lineTo(0, 0)
      ctx.lineTo(27 * s, -45 * s)
      ctx.lineTo(13 * s, -45 * s)
      ctx.lineTo(0, -22 * s)
      ctx.lineTo(-13 * s, -45 * s)
      ctx.closePath()
      ctx.fill()
      break
    }

    case 'nuxt': {
      const s = size / 100
      // Left Mountain
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.moveTo(-45 * s, 35 * s)
      ctx.lineTo(-5 * s, -35 * s)
      ctx.lineTo(35 * s, 35 * s)
      ctx.closePath()
      ctx.fill()

      // Right Mountain overlap
      ctx.fillStyle = accent
      ctx.beginPath()
      ctx.moveTo(5 * s, 35 * s)
      ctx.lineTo(32 * s, -15 * s)
      ctx.lineTo(58 * s, 35 * s)
      ctx.closePath()
      ctx.fill()

      // Outer stroke highlight
      ctx.strokeStyle = color
      ctx.lineWidth = 4 * s
      ctx.stroke()
      break
    }

    case 'typescript': {
      const s = size / 100
      // Rounded Blue Box
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.roundRect(-44 * s, -44 * s, 88 * s, 88 * s, 16 * s)
      ctx.fill()

      // 'TS' letterforms
      ctx.fillStyle = '#ffffff'
      ctx.font = `bold ${46 * s}px sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('TS', 0, 4 * s)
      break
    }

    case 'threejs': {
      const s = size / 100
      // Geometric Faceted 3D Triangle Prism
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.moveTo(0, -50 * s)
      ctx.lineTo(46 * s, 32 * s)
      ctx.lineTo(0, 16 * s)
      ctx.closePath()
      ctx.fill()

      ctx.fillStyle = accent
      ctx.beginPath()
      ctx.moveTo(0, -50 * s)
      ctx.lineTo(-46 * s, 32 * s)
      ctx.lineTo(0, 16 * s)
      ctx.closePath()
      ctx.fill()

      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = 2.5 * s
      ctx.beginPath()
      ctx.moveTo(0, -50 * s)
      ctx.lineTo(0, 16 * s)
      ctx.stroke()
      break
    }

    case 'nodejs': {
      const s = size / 100
      // Node Hexagon
      ctx.fillStyle = color
      ctx.beginPath()
      for (let i = 0; i < 6; i++) {
        const angle = (Math.PI / 3) * i - Math.PI / 6
        const x = Math.cos(angle) * 46 * s
        const y = Math.sin(angle) * 46 * s
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.closePath()
      ctx.fill()

      // Inner 'N'
      ctx.fillStyle = '#1c2419'
      ctx.font = `bold ${44 * s}px sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('N', 0, 2 * s)
      break
    }

    case 'tailwind': {
      // Official iconic Tailwind CSS mark: two overlapping flowing cyan wind swashes
      // Centered at (0, 0) from the 54x32.4 canonical SVG path
      const s = size / 54
      ctx.fillStyle = color

      // Upper right wave swash
      ctx.beginPath()
      ctx.moveTo(0 * s, -16.2 * s)
      ctx.bezierCurveTo(-7.2 * s, -16.2 * s, -11.7 * s, -12.6 * s, -13.5 * s, -5.4 * s)
      ctx.bezierCurveTo(-10.8 * s, -9.0 * s, -7.65 * s, -10.35 * s, -4.05 * s, -9.45 * s)
      ctx.bezierCurveTo(-1.996 * s, -8.937 * s, -0.528 * s, -7.446 * s, 1.097 * s, -5.797 * s)
      ctx.bezierCurveTo(3.744 * s, -3.11 * s, 6.808 * s, 0 * s, 13.5 * s, 0 * s)
      ctx.bezierCurveTo(20.7 * s, 0 * s, 25.2 * s, -3.6 * s, 27.0 * s, -10.8 * s)
      ctx.bezierCurveTo(24.3 * s, -7.2 * s, 21.15 * s, -5.85 * s, 17.55 * s, -6.75 * s)
      ctx.bezierCurveTo(15.496 * s, -7.263 * s, 14.028 * s, -8.754 * s, 12.403 * s, -10.403 * s)
      ctx.bezierCurveTo(9.756 * s, -13.09 * s, 6.692 * s, -16.2 * s, 0 * s, -16.2 * s)
      ctx.closePath()
      ctx.fill()

      // Lower left wave swash
      ctx.beginPath()
      ctx.moveTo(-13.5 * s, 0 * s)
      ctx.bezierCurveTo(-20.7 * s, 0 * s, -25.2 * s, 3.6 * s, -27.0 * s, 10.8 * s)
      ctx.bezierCurveTo(-24.3 * s, 7.2 * s, -21.15 * s, 5.85 * s, -17.55 * s, 6.75 * s)
      ctx.bezierCurveTo(-15.496 * s, 7.264 * s, -14.028 * s, 8.754 * s, -12.403 * s, 10.403 * s)
      ctx.bezierCurveTo(-9.756 * s, 13.09 * s, -6.692 * s, 16.2 * s, 0 * s, 16.2 * s)
      ctx.bezierCurveTo(7.2 * s, 16.2 * s, 11.7 * s, 12.6 * s, 13.5 * s, 5.4 * s)
      ctx.bezierCurveTo(10.8 * s, 9.0 * s, 7.65 * s, 10.35 * s, 4.05 * s, 9.45 * s)
      ctx.bezierCurveTo(1.996 * s, 8.937 * s, 0.528 * s, 7.446 * s, -1.097 * s, 5.797 * s)
      ctx.bezierCurveTo(-3.744 * s, 3.11 * s, -6.808 * s, 0 * s, -13.5 * s, 0 * s)
      ctx.closePath()
      ctx.fill()
      break
    }

    case 'react': {
      const s = size / 100
      // React atom: nucleus + three elliptical orbits at 60° steps.
      ctx.strokeStyle = color
      ctx.lineWidth = 4.5 * s
      for (const rot of [0, Math.PI / 3, (2 * Math.PI) / 3]) {
        ctx.beginPath()
        ctx.ellipse(0, 0, 46 * s, 18 * s, rot, 0, Math.PI * 2)
        ctx.stroke()
      }
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.arc(0, 0, 8 * s, 0, Math.PI * 2)
      ctx.fill()
      break
    }

    case 'postgresql': {
      // Official Slonik elephant head (body filled in brand blue, white
      // crease/outline strokes and eyes over it) scaled to the icon slot.
      const s = size / POSTGRES_LOGO_VIEW.height
      ctx.save()
      ctx.translate(
        -(POSTGRES_LOGO_VIEW.width / 2) * s,
        -(POSTGRES_LOGO_VIEW.height / 2) * s
      )
      ctx.scale(s, s)

      ctx.fillStyle = color
      ctx.fill(new Path2D(POSTGRES_LOGO_BODY))

      ctx.strokeStyle = '#eef4ff'
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.lineWidth = 12.4651
      for (const stroke of POSTGRES_LOGO_STROKES) {
        ctx.lineJoin = stroke.bevel ? 'bevel' : 'round'
        ctx.stroke(new Path2D(stroke.d))
      }

      ctx.fillStyle = '#ffffff'
      ctx.strokeStyle = '#ffffff'
      ctx.lineCap = 'butt'
      ctx.lineJoin = 'miter'
      for (const eye of POSTGRES_LOGO_EYES) {
        const path = new Path2D(eye.d)
        ctx.lineWidth = eye.strokeWidth
        ctx.fill(path)
        ctx.stroke(path)
      }
      ctx.restore()
      break
    }

    case 'redis': {
      const s = size / 100
      // Isometric cube (three shaded faces) with the white keyhole mark.
      ctx.fillStyle = '#f2594b'
      ctx.beginPath()
      ctx.moveTo(0, -46 * s)
      ctx.lineTo(40 * s, -23 * s)
      ctx.lineTo(0, 0)
      ctx.lineTo(-40 * s, -23 * s)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.moveTo(-40 * s, -23 * s)
      ctx.lineTo(0, 0)
      ctx.lineTo(0, 46 * s)
      ctx.lineTo(-40 * s, 23 * s)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = '#a92a22'
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.lineTo(40 * s, -23 * s)
      ctx.lineTo(40 * s, 23 * s)
      ctx.lineTo(0, 46 * s)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.moveTo(0, 2 * s)
      ctx.lineTo(13 * s, 12 * s)
      ctx.lineTo(0, 24 * s)
      ctx.lineTo(-13 * s, 12 * s)
      ctx.closePath()
      ctx.fill()
      break
    }

    case 'docker': {
      const s = size / 100
      // Whale body + tail, containers stacked on its back.
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.roundRect(-46 * s, -8 * s, 78 * s, 38 * s, 18 * s)
      ctx.fill()
      ctx.beginPath()
      ctx.moveTo(28 * s, -2 * s)
      ctx.lineTo(48 * s, -24 * s)
      ctx.lineTo(48 * s, 6 * s)
      ctx.lineTo(38 * s, 16 * s)
      ctx.lineTo(30 * s, 10 * s)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = '#dceefb'
      const container = (x: number, y: number, w: number, h: number) => {
        ctx.beginPath()
        ctx.roundRect(x * s, y * s, w * s, h * s, 3 * s)
        ctx.fill()
      }
      container(-38, -22, 15, 14)
      container(-20, -26, 15, 14)
      container(-2, -22, 15, 14)
      container(-29, -38, 15, 13)
      container(-11, -40, 15, 13)
      // Eye cutout.
      ctx.fillStyle = '#0d0f13'
      ctx.beginPath()
      ctx.arc(-32 * s, 8 * s, 3.2 * s, 0, Math.PI * 2)
      ctx.fill()
      break
    }

    default: {
      const s = size / 100
      ctx.strokeStyle = color
      ctx.lineWidth = 4.5 * s
      ctx.beginPath()
      ctx.arc(0, 0, 44 * s, 0, Math.PI * 2)
      ctx.stroke()

      ctx.fillStyle = color
      ctx.font = `bold ${40 * s}px sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      const initial = item.name.charAt(0).toUpperCase()
      ctx.fillText(initial, 0, 2 * s)
      break
    }
  }

  ctx.restore()
}

function drawTechPoster(ctx: CanvasRenderingContext2D, item: TechStackItem): void {
  const width = POSTER_WIDTH
  const height = POSTER_HEIGHT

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
  ctx.font = 'bold 15px "Courier New", monospace'
  ctx.letterSpacing = '3px'
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'
  ctx.fillText(`[ ${item.category.toUpperCase()} ]`, width / 2, 40)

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

  drawTechLogo(ctx, item, width / 2, 195, 140)

  // 4. Large bold Tech Title (50px font)
  ctx.font = 'bold 50px sans-serif'
  ctx.fillStyle = '#ffffff'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'
  ctx.fillText(item.name, width / 2, 320)

  // Color-matched accent bar
  ctx.fillStyle = item.color
  ctx.fillRect(width / 2 - 35, 385, 70, 4)

  // 5. Scaled-up prominent description / tagline (22px bold font)
  ctx.font = 'bold 22px sans-serif'
  ctx.fillStyle = 'rgba(235, 240, 245, 0.90)'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'

  // Clean word-wrap if text exceeds poster inner width
  const words = item.description.split(' ')
  let line = ''
  let textY = 415
  const maxWidth = width - 80

  for (let n = 0; n < words.length; n++) {
    const testLine = line + words[n] + ' '
    const metrics = ctx.measureText(testLine)
    if (metrics.width > maxWidth && n > 0) {
      ctx.fillText(line.trim(), width / 2, textY)
      line = words[n] + ' '
      textY += 30
    } else {
      line = testLine
    }
  }
  ctx.fillText(line.trim(), width / 2, textY)

  // 6. Bottom technical specs footer
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.10)'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(42, height - 68)
  ctx.lineTo(width - 42, height - 68)
  ctx.stroke()

  ctx.font = 'bold 14px "Courier New", monospace'
  ctx.fillStyle = 'rgba(255, 255, 255, 0.50)'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText('ECOSYSTEM', 42, height - 44)

  ctx.textAlign = 'right'
  ctx.fillStyle = item.color
  ctx.fillText(item.color.toUpperCase(), width - 42, height - 44)
}

export function createTechPosterTexture(item: TechStackItem): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null

  const canvas = document.createElement('canvas')
  canvas.width = POSTER_WIDTH
  canvas.height = POSTER_HEIGHT
  const ctx = canvas.getContext('2d')

  // In test / jsdom environments without 2D canvas context, gracefully fallback
  if (!ctx) return null

  drawTechPoster(ctx, item)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}
