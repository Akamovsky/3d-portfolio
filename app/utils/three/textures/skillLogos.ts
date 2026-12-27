import type { SkillItem } from '~~/content/skills'
import {
  POSTGRES_LOGO_BODY,
  POSTGRES_LOGO_EYES,
  POSTGRES_LOGO_STROKES,
  POSTGRES_LOGO_VIEW
} from './postgresqlLogoGeometry'

/**
 * Renders the built-in brand mark for a skill poster's `id` at (cx, cy).
 * Any `id` without a case falls through to a letter monogram, so custom
 * skills always render something sensible. To add a permanent logo, add a
 * `case '<id>'` here (and `id` to SKILL_LOGO_IDS in content/skills.ts if you
 * want the validator to stop warning about the monogram fallback).
 */
export function drawSkillLogo(
  ctx: CanvasRenderingContext2D,
  item: SkillItem,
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

    case 'nextjs': {
      const s = size / 100
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.arc(0, 0, 46 * s, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#0d0f13'
      ctx.font = `bold ${48 * s}px sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('N', 0, 3 * s)
      break
    }

    case 'svelte': {
      const s = size / 100
      ctx.save()
      ctx.rotate(-Math.PI / 8)
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.roundRect(-38 * s, -38 * s, 76 * s, 76 * s, 18 * s)
      ctx.fill()
      ctx.restore()
      ctx.fillStyle = '#ffffff'
      ctx.font = `900 ${44 * s}px sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('S', 0, 2 * s)
      break
    }

    case 'angular': {
      const s = size / 100
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.moveTo(0, -48 * s)
      ctx.lineTo(42 * s, -34 * s)
      ctx.lineTo(36 * s, 20 * s)
      ctx.lineTo(0, 48 * s)
      ctx.lineTo(-36 * s, 20 * s)
      ctx.lineTo(-42 * s, -34 * s)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = '#ffffff'
      ctx.font = `900 ${42 * s}px sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('A', 0, 4 * s)
      break
    }

    case 'vite': {
      const s = size / 100
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.moveTo(8 * s, -48 * s)
      ctx.lineTo(-34 * s, 4 * s)
      ctx.lineTo(-6 * s, 4 * s)
      ctx.lineTo(-12 * s, 48 * s)
      ctx.lineTo(34 * s, -8 * s)
      ctx.lineTo(6 * s, -8 * s)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = accent
      ctx.beginPath()
      ctx.moveTo(-12 * s, 48 * s)
      ctx.lineTo(34 * s, -8 * s)
      ctx.lineTo(14 * s, -8 * s)
      ctx.closePath()
      ctx.fill()
      break
    }

    case 'astro': {
      const s = size / 100
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.moveTo(0, -44 * s)
      ctx.lineTo(40 * s, 42 * s)
      ctx.lineTo(16 * s, 42 * s)
      ctx.lineTo(0, 8 * s)
      ctx.lineTo(-16 * s, 42 * s)
      ctx.lineTo(-40 * s, 42 * s)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = accent
      ctx.beginPath()
      ctx.arc(26 * s, -34 * s, 8 * s, 0, Math.PI * 2)
      ctx.fill()
      break
    }

    case 'redux': {
      const s = size / 100
      ctx.strokeStyle = color
      ctx.lineWidth = 5 * s
      ctx.beginPath()
      ctx.arc(0, 0, 38 * s, 0, Math.PI * 2)
      ctx.stroke()
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3 - Math.PI / 2
        const x = Math.cos(a) * 38 * s
        const y = Math.sin(a) * 38 * s
        ctx.fillStyle = color
        ctx.beginPath()
        ctx.arc(x, y, 10 * s, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#ffffff'
        ctx.beginPath()
        ctx.arc(x, y, 4 * s, 0, Math.PI * 2)
        ctx.fill()
      }
      break
    }

    case 'sass': {
      const s = size / 100
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.roundRect(-40 * s, -40 * s, 80 * s, 80 * s, 20 * s)
      ctx.fill()
      ctx.fillStyle = '#ffffff'
      ctx.font = `italic 900 ${46 * s}px Georgia, serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('S', 0, 2 * s)
      break
    }

    case 'python': {
      const s = size / 100
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.roundRect(-40 * s, -44 * s, 42 * s, 42 * s, 12 * s)
      ctx.fill()
      ctx.beginPath()
      ctx.roundRect(-18 * s, -44 * s, 22 * s, 46 * s, 10 * s)
      ctx.fill()
      ctx.fillStyle = accent
      ctx.beginPath()
      ctx.roundRect(-2 * s, 2 * s, 42 * s, 42 * s, 12 * s)
      ctx.fill()
      ctx.beginPath()
      ctx.roundRect(-4 * s, -2 * s, 22 * s, 46 * s, 10 * s)
      ctx.fill()
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.arc(-28 * s, -28 * s, 5 * s, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#0d0f13'
      ctx.beginPath()
      ctx.arc(28 * s, 28 * s, 5 * s, 0, Math.PI * 2)
      ctx.fill()
      break
    }

    case 'go': {
      const s = size / 100
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.roundRect(-48 * s, -28 * s, 96 * s, 56 * s, 14 * s)
      ctx.fill()
      ctx.fillStyle = '#ffffff'
      ctx.font = `italic 900 ${38 * s}px sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('GO', 0, 2 * s)
      break
    }

    case 'rust': {
      const s = size / 100
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.arc(0, 0, 40 * s, 0, Math.PI * 2)
      ctx.fill()
      for (let i = 0; i < 8; i++) {
        ctx.save()
        ctx.rotate((i * Math.PI) / 4)
        ctx.fillRect(-7 * s, -50 * s, 14 * s, 16 * s)
        ctx.restore()
      }
      ctx.fillStyle = '#0d0f13'
      ctx.beginPath()
      ctx.arc(0, 0, 28 * s, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = color
      ctx.font = `900 ${40 * s}px sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('R', 0, 3 * s)
      break
    }

    case 'java': {
      const s = size / 100
      ctx.strokeStyle = accent
      ctx.lineWidth = 5 * s
      ctx.lineCap = 'round'
      for (const dx of [-14, 0, 14]) {
        ctx.beginPath()
        ctx.moveTo(dx * s, -44 * s)
        ctx.bezierCurveTo((dx - 8) * s, -34 * s, (dx + 8) * s, -26 * s, dx * s, -16 * s)
        ctx.stroke()
      }
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.roundRect(-34 * s, -6 * s, 56 * s, 40 * s, 10 * s)
      ctx.fill()
      ctx.strokeStyle = color
      ctx.lineWidth = 7 * s
      ctx.beginPath()
      ctx.arc(24 * s, 12 * s, 12 * s, -Math.PI / 2, Math.PI / 2)
      ctx.stroke()
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.roundRect(-30 * s, -2 * s, 48 * s, 8 * s, 4 * s)
      ctx.fill()
      break
    }

    case 'nestjs': {
      const s = size / 100
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.arc(0, 0, 44 * s, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#ffffff'
      ctx.font = `900 ${46 * s}px sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('N', 0, 3 * s)
      break
    }

    case 'mongodb': {
      const s = size / 100
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.moveTo(0, -48 * s)
      ctx.bezierCurveTo(38 * s, -18 * s, 34 * s, 22 * s, 0, 46 * s)
      ctx.bezierCurveTo(-34 * s, 22 * s, -38 * s, -18 * s, 0, -48 * s)
      ctx.closePath()
      ctx.fill()
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = 3.5 * s
      ctx.beginPath()
      ctx.moveTo(0, -30 * s)
      ctx.lineTo(0, 38 * s)
      ctx.stroke()
      break
    }

    case 'graphql': {
      const s = size / 100
      const r = 40 * s
      const pts: Array<[number, number]> = []
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 - Math.PI / 6
        pts.push([Math.cos(a) * r, Math.sin(a) * r])
      }
      ctx.strokeStyle = color
      ctx.lineWidth = 5 * s
      ctx.beginPath()
      pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)))
      ctx.closePath()
      ctx.stroke()
      ctx.fillStyle = color
      for (const [x, y] of pts) {
        ctx.beginPath()
        ctx.arc(x, y, 8 * s, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.arc(0, 0, 7 * s, 0, Math.PI * 2)
      ctx.fill()
      break
    }

    case 'kubernetes': {
      const s = size / 100
      ctx.fillStyle = color
      ctx.beginPath()
      for (let i = 0; i < 7; i++) {
        const a = (i * Math.PI * 2) / 7 - Math.PI / 2
        const x = Math.cos(a) * 46 * s
        const y = Math.sin(a) * 46 * s
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.closePath()
      ctx.fill()
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = 4.5 * s
      ctx.beginPath()
      ctx.arc(0, 0, 22 * s, 0, Math.PI * 2)
      ctx.stroke()
      for (let i = 0; i < 7; i++) {
        const a = (i * Math.PI * 2) / 7 - Math.PI / 2
        ctx.beginPath()
        ctx.moveTo(Math.cos(a) * 8 * s, Math.sin(a) * 8 * s)
        ctx.lineTo(Math.cos(a) * 22 * s, Math.sin(a) * 22 * s)
        ctx.stroke()
      }
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.arc(0, 0, 6 * s, 0, Math.PI * 2)
      ctx.fill()
      break
    }

    case 'terraform': {
      const s = size / 100
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.moveTo(-18 * s, -44 * s)
      ctx.lineTo(38 * s, -16 * s)
      ctx.lineTo(38 * s, 2 * s)
      ctx.lineTo(-18 * s, -26 * s)
      ctx.closePath()
      ctx.fill()
      ctx.beginPath()
      ctx.moveTo(-44 * s, -8 * s)
      ctx.lineTo(-18 * s, -21 * s)
      ctx.lineTo(-18 * s, 42 * s)
      ctx.lineTo(-44 * s, 28 * s)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = accent
      ctx.beginPath()
      ctx.moveTo(-44 * s, -12 * s)
      ctx.lineTo(-18 * s, -26 * s)
      ctx.lineTo(-18 * s, -8 * s)
      ctx.lineTo(-44 * s, 6 * s)
      ctx.closePath()
      ctx.fill()
      break
    }

    case 'aws': {
      const s = size / 100
      ctx.fillStyle = color
      ctx.font = `900 ${42 * s}px sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('aws', 0, -4 * s)
      ctx.strokeStyle = color
      ctx.lineWidth = 6 * s
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.arc(0, 8 * s, 34 * s, 0.15 * Math.PI, 0.85 * Math.PI)
      ctx.stroke()
      const ax = Math.cos(0.85 * Math.PI) * 34 * s
      const ay = 8 * s + Math.sin(0.85 * Math.PI) * 34 * s
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.moveTo(ax + 4 * s, ay - 8 * s)
      ctx.lineTo(ax - 10 * s, ay + 2 * s)
      ctx.lineTo(ax + 8 * s, ay + 6 * s)
      ctx.closePath()
      ctx.fill()
      break
    }

    case 'nginx': {
      const s = size / 100
      ctx.strokeStyle = color
      ctx.lineWidth = 6 * s
      ctx.beginPath()
      ctx.arc(0, 0, 44 * s, 0, Math.PI * 2)
      ctx.stroke()
      ctx.fillStyle = color
      ctx.font = `900 ${46 * s}px sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('N', 0, 3 * s)
      break
    }

    case 'linux': {
      const s = size / 100
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.arc(0, 0, 46 * s, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#111111'
      ctx.beginPath()
      ctx.ellipse(0, 14 * s, 24 * s, 32 * s, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.arc(0, -20 * s, 17 * s, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.ellipse(0, 16 * s, 14 * s, 22 * s, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.arc(-7 * s, -24 * s, 4 * s, 0, Math.PI * 2)
      ctx.arc(7 * s, -24 * s, 4 * s, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = accent
      ctx.beginPath()
      ctx.moveTo(-8 * s, -14 * s)
      ctx.lineTo(8 * s, -14 * s)
      ctx.lineTo(0, -4 * s)
      ctx.closePath()
      ctx.fill()
      ctx.beginPath()
      ctx.ellipse(-14 * s, 44 * s, 10 * s, 5 * s, 0, 0, Math.PI * 2)
      ctx.ellipse(14 * s, 44 * s, 10 * s, 5 * s, 0, 0, Math.PI * 2)
      ctx.fill()
      break
    }

    case 'githubactions': {
      const s = size / 100
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.arc(0, 0, 44 * s, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.moveTo(-12 * s, -22 * s)
      ctx.lineTo(24 * s, 0)
      ctx.lineTo(-12 * s, 22 * s)
      ctx.closePath()
      ctx.fill()
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = 4 * s
      ctx.beginPath()
      ctx.arc(0, 0, 30 * s, -Math.PI / 2, 0)
      ctx.stroke()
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

