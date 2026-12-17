import * as THREE from 'three'
import {
  windowItems,
  windowsLayoutConfig,
  type WindowContent,
  type WindowItem
} from '~/config/content/windows.config'
import { computeWindowLayout, type WindowLayout } from './windowLayout'

export interface WindowInstance {
  item: WindowItem
  group: THREE.Group
  /** World-space glazing center. */
  center: { x: number; y: number; z: number }
  glazing: { width: number; height: number }
  glassMesh: THREE.Mesh
  titlePlate: THREE.Mesh
  /** Recessed string-light bulbs along the window's inner reveal. */
  bulbMaterial: THREE.MeshStandardMaterial
  /**
   * Soft point light living inside the window opening.
   *
   * NOTE: every window shares ONE pooled light (see `glowLight` on the rig).
   * This field points at that shared light so existing per-window reads still
   * work; it is not a light owned by this window. Only the active window is
   * ever lit, so N lights were N-1 wasted entries in every fragment's loop.
   */
  glowLight: THREE.PointLight
}

type ScreenState = 'static' | 'transition' | 'content'

export interface WindowSeriesRig {
  group: THREE.Group
  layout: WindowLayout
  windows: WindowInstance[]
  update: (playerX: number, time: number, dt: number) => void
  readonly screenState: ScreenState
  readonly cartX: number
  readonly activeIndex: number
  /** The single pooled window light, repositioned to whichever window is active. */
  readonly glowLight: THREE.PointLight
  /** Scrolls the active window's TV text by one step (3 lines). */
  scrollActiveTvText: (direction: 1 | -1) => void
  /** Company link of the active window, if any. */
  activeTvLink: () => string | null
  dispose: () => void
}

// ---------------------------------------------------------------------------
// Broadcast cart constants — a rail runs along the void behind the windows
// (first window → last window) and a TV cart glides between them.
// ---------------------------------------------------------------------------
const RAIL_END_MARGIN = 1.2 // rail extends past the first/last window centers
// Depth offsets relative to the hall2 north wall inner face (layout.northWallFaceZ)
const RAIL_Z_OFF_A = -0.38
const RAIL_Z_OFF_B = -0.58
const CART_Z_OFF = -0.48
const RAIL_Y = 0.055
const TIE_SPACING = 0.55
const WHEEL_RADIUS = 0.09
const CART_LAMBDA = 3.0 // damping rate of the cart-follow animation
const SETTLE_EPSILON = 0.05
const ACTIVATION_RADIUS = 1.05 // |playerX - window center| trigger distance
const TRANSITION_DURATION = 0.45
const STATIC_CYCLE_INTERVAL = 0.085
const STATIC_FRAME_COUNT = 6
const STATIC_W = 256
const STATIC_H = 144
const CONTENT_W = 1024
const CONTENT_H = 576

// Dim string lighting inside each window opening (recessed behind the glass):
// a thin dark wire hugging the inner reveal with small glowing bulbs spaced
// along it, plus a point light living inside the opening so the backlight
// clearly comes from the window itself. Same always-in-scene light pattern
// as the neon arrows — intensity modulated, never added/removed.
const WIRE_TUBE_RADIUS = 0.003
const BULB_RADIUS = 0.02
const BULB_SPACING = 0.16
const BULB_Z_OFF = -0.15 // recessed inside the opening depth
// The glow light sits at the glass plane, INSIDE the room: a recessed light
// was nearly edge-on to the TV chassis (dotNL ≈ 0.18), so its corners never
// caught any light. From the glass plane the incidence angle is 2.4× better
// and the warm wash spills into the corridor like real window light.
const GLOW_LIGHT_Z_OFF = 0.05
const BULB_EMISSIVE = 2.2 // strong — the glow must reach the TV frame corners
const GLOW_LIGHT_INTENSITY = 4.0
const GLOW_LIGHT_DISTANCE = 5.0 // wide enough to wrap the TV's full frame
const GLOW_LIGHT_COLOR = 0xffdca8
// The gallery is otherwise pitch dark: the flashlight is dead inside the window
// zone and the glow light only ramps up when you stand at a window. That left
// the broadcast cart and its TV frame invisible from the corridor. This floor
// keeps a dim warm wash on the cart at all times so the TV reads as an object
// even before it tunes in; the proximity glow still adds the full brightness.
const GLOW_LIGHT_IDLE_FLOOR = 0.16
const RECT_CORNER_RADIUS = 0.04

/**
 * Closed rounded-rectangle neon tube outline in the XY plane (z = 0),
 * centered on the origin — the window trim strip's tube path.
 */
function buildRectOutlinePath(w: number, h: number, r: number): THREE.CurvePath<THREE.Vector3> {
  const hw = w / 2
  const hh = h / 2
  const path = new THREE.CurvePath<THREE.Vector3>()
  const line = (ax: number, ay: number, bx: number, by: number) =>
    path.add(new THREE.LineCurve3(new THREE.Vector3(ax, ay, 0), new THREE.Vector3(bx, by, 0)))
  const corner = (px: number, py: number, cx: number, cy: number, qx: number, qy: number) =>
    path.add(
      new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(px, py, 0),
        new THREE.Vector3(cx, cy, 0),
        new THREE.Vector3(qx, qy, 0)
      )
    )

  line(-hw + r, -hh, hw - r, -hh)
  corner(hw - r, -hh, hw, -hh, hw, -hh + r)
  line(hw, -hh + r, hw, hh - r)
  corner(hw, hh - r, hw, hh, hw - r, hh)
  line(hw - r, hh, -hw + r, hh)
  corner(-hw + r, hh, -hw, hh, -hw, hh - r)
  line(-hw, hh - r, -hw, -hh + r)
  corner(-hw, -hh + r, -hw, -hh, -hw + r, -hh)

  return path
}

type ScreenStateInternal = ScreenState

/**
 * Data-driven window gallery: framed openings along the second hallway's
 * north wall, each with a lit title plate, plus a broadcast cart that rolls
 * along a rail mounted in the void behind the windows.
 *
 * The cart's TV displays analog static by default. When the player stands in
 * front of a window, the cart glides into position in front of it and the
 * screen tunes from static into that window's content through a glitch
 * transition. All content is read from `windowItems`.
 */
export function createWindowSeries(
  items: WindowItem[] = windowItems
): WindowSeriesRig {
  const layout = computeWindowLayout(items, windowsLayoutConfig)
  const group = new THREE.Group()
  group.name = 'windows'

  const windows: WindowInstance[] = []
  const disposables: Array<{ dispose: () => void }> = []

  // -------------------------------------------------------------------------
  // Materials — everything tuned to blend into the dark environment.
  // Frames use the exact matte plaster tone of the baseboard/crown family so
  // they read as part of the wall architecture instead of dropped-in metal.
  // -------------------------------------------------------------------------
  const frameMaterial = new THREE.MeshLambertMaterial({ color: 0x242426 })
  const railMaterial = new THREE.MeshStandardMaterial({
    color: 0x111318,
    roughness: 0.55,
    metalness: 0.65
  })
  const tieMaterial = new THREE.MeshLambertMaterial({ color: 0x141519 })
  const wheelMaterial = new THREE.MeshStandardMaterial({
    color: 0x0c0d10,
    roughness: 0.5,
    metalness: 0.7
  })
  const screenMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff })
  const glassMaterial = new THREE.MeshBasicMaterial({
    // Optically clear pane — the anti-glare contract. Fully unlit and fully
    // transparent: the window glow light sits 3.5cm in front of this glass at
    // its center, and decay-2 irradiance at that range is enormous, so any
    // lit material would render a blown radial blob over the TV. Fog is off
    // too: MeshBasicMaterial defaults to fog: true, which tinted the pane
    // blue-grey against the black starfield behind it and read as a visible
    // sheet of glass over the sky. The mesh stays in the scene for structure.
    color: 0x000000,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false
  })

  disposables.push(
    frameMaterial,
    railMaterial,
    tieMaterial,
    wheelMaterial,
    screenMaterial,
    glassMaterial
  )

  // -------------------------------------------------------------------------
  // Screen textures: shared analog-static frames + per-window content frames.
  // All canvas work is null-guarded for headless/jsdom test environments.
  // -------------------------------------------------------------------------
  const staticFrames: THREE.CanvasTexture[] = []
  const contentTexs: Array<THREE.CanvasTexture | null> = []
  const titleTexs: Array<THREE.CanvasTexture | null> = []

  function makeStaticFrames(): void {
    if (typeof document === 'undefined') return
    for (let f = 0; f < STATIC_FRAME_COUNT; f++) {
      const canvas = document.createElement('canvas')
      canvas.width = STATIC_W
      canvas.height = STATIC_H
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      const img = ctx.createImageData(STATIC_W, STATIC_H)
      const rowBias = 0.85 + Math.random() * 0.3
      for (let y = 0; y < STATIC_H; y++) {
        const row = rowBias * (y % 3 === 0 ? 0.72 : 1)
        for (let x = 0; x < STATIC_W; x++) {
          const v = (26 + Math.random() * 168) * row
          const o = (y * STATIC_W + x) * 4
          img.data[o] = v
          img.data[o + 1] = v
          img.data[o + 2] = v * 0.96
          img.data[o + 3] = 255
        }
      }
      // Occasional horizontal sync streaks for an analog feel
      for (let s = 0; s < 3; s++) {
        const y = Math.floor(Math.random() * STATIC_H)
        const v = 190 + Math.random() * 55
        for (let x = 0; x < STATIC_W; x++) {
          const o = (y * STATIC_W + x) * 4
          img.data[o] = v
          img.data[o + 1] = v
          img.data[o + 2] = v
        }
      }
      ctx.putImageData(img, 0, 0)
      const tex = new THREE.CanvasTexture(canvas)
      tex.colorSpace = THREE.SRGBColorSpace
      staticFrames.push(tex)
    }
  }

  function drawScanlines(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.16)'
    for (let y = 0; y < h; y += 3) ctx.fillRect(0, y, w, 1)
  }

  interface ContentDraw {
    ctx: CanvasRenderingContext2D
    tex: THREE.CanvasTexture
    content: WindowContent
    index: number
  }
  const contentDraws: Array<ContentDraw | null> = []
  const CONTENT_VISIBLE_LINES = 9

  /** Word-wrap the explanation paragraphs to the panel width ('' = gap). */
  function wrappedContentLines(
    ctx: CanvasRenderingContext2D,
    content: WindowContent
  ): string[] {
    ctx.font = '30px Georgia, serif'
    const maxWidth = CONTENT_W - 170
    const out: string[] = []
    content.paragraphs.forEach((paragraph, pi) => {
      if (pi > 0) out.push('')
      let line = ''
      for (const word of paragraph.split(' ')) {
        const test = line ? `${line} ${word}` : word
        if (line && ctx.measureText(test).width > maxWidth) {
          out.push(line)
          line = word
        } else {
          line = test
        }
      }
      if (line) out.push(line)
    })
    return out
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
    scrollLines: number
  ): void {
    // A powered LCD is never pure black — the panel reads as dark gray, but
    // FLAT: no center lift. A radial bias glow here blooms into a hotspot that
    // washes out the body text; legibility needs the even dark panel.
    ctx.fillStyle = '#181c24'
    ctx.fillRect(0, 0, CONTENT_W, CONTENT_H)

    const accent = content.accentColor ?? '#c9c4b8'
    // Accent corner tick
    ctx.fillStyle = accent
    ctx.fillRect(64, 64, 14, 44)

    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.fillStyle = accent
    // Auto-fit the heading: long company taglines shrink to fit one line
    // instead of spilling off the panel.
    let headingSize = 72
    ctx.font = `bold ${headingSize}px Georgia, serif`
    const headingWidth = ctx.measureText(content.heading).width
    const maxHeadingWidth = CONTENT_W - 220
    if (headingWidth > maxHeadingWidth) {
      headingSize = Math.max(40, Math.floor(72 * (maxHeadingWidth / headingWidth)))
      ctx.font = `bold ${headingSize}px Georgia, serif`
    }
    ctx.fillText(content.heading, 110, 116)

    ctx.fillStyle = '#c9c4b8'
    ctx.font = '30px Georgia, serif'
    const wrappedLines = wrappedContentLines(ctx, content)
    wrappedLines
      .slice(scrollLines, scrollLines + CONTENT_VISIBLE_LINES)
      .forEach((line, i) => {
        ctx.fillText(line, 110, 196 + i * 40)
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
        // "More below" cue: parked in the empty left gutter beside the text
        // column, well clear of the panel's bottom edge (the old centre
        // chevron sat 14px from the edge and read as clipped).
        const cueX = 84
        const cueBaseY = 500
        ctx.fillStyle = 'rgba(255, 190, 90, 0.95)'
        ctx.beginPath()
        ctx.moveTo(cueX - 15, cueBaseY)
        ctx.lineTo(cueX + 15, cueBaseY)
        ctx.lineTo(cueX, cueBaseY + 20)
        ctx.closePath()
        ctx.fill()
      }
    }

    // Channel tag
    ctx.fillStyle = 'rgba(255, 255, 255, 0.38)'
    ctx.font = 'bold 24px "Courier New", monospace'
    ctx.textAlign = 'right'
    ctx.fillText(`CH-0${index + 1}`, CONTENT_W - 48, CONTENT_H - 36)

    drawScanlines(ctx, CONTENT_W, CONTENT_H)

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

  function makeContentTexture(content: WindowContent, index: number): THREE.CanvasTexture | null {
    if (typeof document === 'undefined') {
      contentDraws.push(null)
      return null
    }
    const canvas = document.createElement('canvas')
    canvas.width = CONTENT_W
    canvas.height = CONTENT_H
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      contentDraws.push(null)
      return null
    }
    drawContent(ctx, content, index, 0)
    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    contentDraws.push({ ctx, tex, content, index })
    return tex
  }

  const TITLE_TEX_ANISOTROPY = 8

  function makeTitleTexture(title: string, accentColor: string | undefined): THREE.CanvasTexture | null {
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
    const spacing = (ctx as CanvasRenderingContext2D & { letterSpacing?: string })
    try {
      spacing.letterSpacing = '20px'
    } catch {
      /* letterSpacing unsupported — plain spacing still reads fine */
    }
    // Fit long company names inside the plate instead of clipping them.
    let titleSize = 80
    ctx.font = `bold ${titleSize}px Georgia, serif`
    while (ctx.measureText(title).width > 900 && titleSize > 48) {
      titleSize -= 4
      ctx.font = `bold ${titleSize}px Georgia, serif`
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
    tex.anisotropy = TITLE_TEX_ANISOTROPY
    return tex
  }

  makeStaticFrames()
  items.forEach((item, i) => {
    contentTexs.push(makeContentTexture(item.content, i))
    titleTexs.push(makeTitleTexture(item.title, item.content.accentColor))
  })

  // The screen always keeps a texture assigned (never null → no shader
  // program swaps mid-frame). Fallback: the first static frame.
  function contentTexOf(index: number): THREE.Texture | null {
    return contentTexs[index] ?? staticFrames[0] ?? null
  }
  const firstStaticFrame = staticFrames[0]
  if (firstStaticFrame) {
    screenMaterial.map = firstStaticFrame
    screenMaterial.needsUpdate = true
  }

  function setScreenMap(tex: THREE.Texture | null): void {
    if (tex === screenMaterial.map) return
    const wasNull = screenMaterial.map === null
    screenMaterial.map = tex
    if (wasNull !== (tex === null)) screenMaterial.needsUpdate = true
  }

  // -------------------------------------------------------------------------
  // Window groups: matte plaster frame + anti-glare glass + lit title plate.
  // -------------------------------------------------------------------------
  const frameWidth = 0.05
  const frameDepth = 0.06
  const frameHorizGeometry = new THREE.BoxGeometry(
    layout.glazingWidth + frameWidth * 2,
    frameWidth,
    frameDepth
  )
  const frameVertGeometry = new THREE.BoxGeometry(
    frameWidth,
    layout.glazingHeight,
    frameDepth
  )
  const glassGeometry = new THREE.PlaneGeometry(layout.glazingWidth, layout.glazingHeight)
  const plateGeometry = new THREE.PlaneGeometry(1.3, 0.244)
  // String light: thin dark wire + discrete glowing bulbs spaced along the
  // inner reveal — recessed inside the opening, behind the glass.
  const revealPath = buildRectOutlinePath(
    layout.glazingWidth,
    layout.glazingHeight,
    RECT_CORNER_RADIUS
  )
  const wireGeometry = new THREE.TubeGeometry(revealPath, 128, WIRE_TUBE_RADIUS, 5, true)
  const bulbGeometry = new THREE.SphereGeometry(BULB_RADIUS, 10, 8)

  const wireMaterial = new THREE.MeshStandardMaterial({
    color: 0x101114,
    roughness: 0.7,
    metalness: 0.2
  })

  disposables.push(
    frameHorizGeometry,
    frameVertGeometry,
    glassGeometry,
    plateGeometry,
    wireGeometry,
    bulbGeometry,
    wireMaterial
  )

  // All window elements derive their depth from the flush north wall face
  const face = layout.northWallFaceZ
  const glassZ = face + 0.015
  const frameZ = face + frameDepth / 2
  const plateZ = face + 0.01

  for (let i = 0; i < layout.count; i++) {
    const item = items[i]
    const cx = layout.windowCentersX[i]
    if (!item || cx === undefined) continue
    const cy = layout.centerY

    const frameGroup = new THREE.Group()
    frameGroup.position.set(cx, cy, 0)

    const borders: Array<[THREE.Mesh, number, number]> = []
    const topBorder = new THREE.Mesh(frameHorizGeometry, frameMaterial)
    topBorder.position.set(0, layout.glazingHeight / 2 + frameWidth / 2, frameZ)
    const bottomBorder = new THREE.Mesh(frameHorizGeometry, frameMaterial)
    bottomBorder.position.set(0, -layout.glazingHeight / 2 - frameWidth / 2, frameZ)
    const leftBorder = new THREE.Mesh(frameVertGeometry, frameMaterial)
    leftBorder.position.set(-layout.glazingWidth / 2 - frameWidth / 2, 0, frameZ)
    const rightBorder = new THREE.Mesh(frameVertGeometry, frameMaterial)
    rightBorder.position.set(layout.glazingWidth / 2 + frameWidth / 2, 0, frameZ)
    borders.push(
      [topBorder, 0, 0],
      [bottomBorder, 0, 0],
      [leftBorder, 0, 0],
      [rightBorder, 0, 0]
    )

    for (const [border] of borders) {
      border.castShadow = false // Perf: thin moldings add no visible shadow value
      border.receiveShadow = true
      frameGroup.add(border)
    }

    const glassMesh = new THREE.Mesh(glassGeometry, glassMaterial)
    glassMesh.position.set(0, 0, glassZ)
    glassMesh.castShadow = false
    glassMesh.receiveShadow = false
    frameGroup.add(glassMesh)

    // Text-only luminous decal above the window (on the lintel face): the
    // transparent glyph/rule canvas is drawn unlit and never receives or
    // blocks light, so there is no dark slab to catch the flashlight or read
    // as a box from oblique angles — only the company name and accent rule.
    const titleTexture = titleTexs[i] ?? null
    const plateMaterial = new THREE.MeshBasicMaterial({
      map: titleTexture,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      opacity: titleTexture ? 1 : 0
    })
    disposables.push(plateMaterial)

    const titlePlate = new THREE.Mesh(plateGeometry, plateMaterial)
    titlePlate.position.set(0, 2.72 - cy, plateZ)
    titlePlate.castShadow = false
    titlePlate.receiveShadow = false
    frameGroup.add(titlePlate)

    // Recessed string light: dark wire + evenly spaced glowing bulbs just
    // inside the opening (behind the glass), plus a soft point light living
    // inside the opening so the backlight clearly originates from the window.
    const wireMesh = new THREE.Mesh(wireGeometry, wireMaterial)
    wireMesh.position.set(0, 0, face + BULB_Z_OFF)
    wireMesh.castShadow = false
    wireMesh.receiveShadow = false
    frameGroup.add(wireMesh)

    const bulbMaterial = new THREE.MeshStandardMaterial({
      color: 0x1a1b1e,
      emissive: GLOW_LIGHT_COLOR,
      emissiveIntensity: 0,
      roughness: 0.4
    })
    disposables.push(bulbMaterial)

    const bulbPoints = revealPath.getSpacedPoints(
      Math.max(8, Math.round((2 * (layout.glazingWidth + layout.glazingHeight)) / BULB_SPACING))
    )
    // The path is closed — drop the duplicated end point
    bulbPoints.pop()
    const bulbs = new THREE.InstancedMesh(bulbGeometry, bulbMaterial, bulbPoints.length)
    const bulbDummy = new THREE.Object3D()
    for (let b = 0; b < bulbPoints.length; b++) {
      const p = bulbPoints[b]
      if (!p) continue
      bulbDummy.position.set(p.x, p.y, face + BULB_Z_OFF)
      bulbDummy.updateMatrix()
      bulbs.setMatrixAt(b, bulbDummy.matrix)
    }
    bulbs.instanceMatrix.needsUpdate = true
    bulbs.castShadow = false
    bulbs.receiveShadow = false
    frameGroup.add(bulbs)

    group.add(frameGroup)

    windows.push({
      item,
      group: frameGroup,
      center: { x: cx, y: cy, z: glassZ },
      glazing: { width: layout.glazingWidth, height: layout.glazingHeight },
      glassMesh,
      titlePlate,
      bulbMaterial,
      // Filled in below with the shared pooled light.
      glowLight: null as unknown as THREE.PointLight
    })
  }

  // -------------------------------------------------------------------------
  // Pooled window glow light.
  //
  // Only the window the player stands in front of is ever lit (see the update
  // loop: target is 1 for the nearest window, 0 for all others). Allocating one
  // PointLight per window meant N-1 lights permanently sitting at intensity 0 —
  // but three.js compiles the light count into the fragment shader, so those
  // zeroed lights still cost a full light evaluation on every fragment of every
  // surface in the scene. One light, repositioned to the active window, gives
  // identical visuals for a fixed cost regardless of how many windows exist.
  // -------------------------------------------------------------------------
  const glowLight = new THREE.PointLight(
    GLOW_LIGHT_COLOR,
    GLOW_LIGHT_INTENSITY * GLOW_LIGHT_IDLE_FLOOR,
    GLOW_LIGHT_DISTANCE,
    2
  )
  // Initial parking spot: the first window's center — NEVER x=0, where the
  // main corridor's skill-poster gallery hangs on the same wall plane. An
  // idle glow light parked there bleeds warm light out from behind the
  // picture frames.
  glowLight.position.set(
    layout.windowCentersX[0] ?? layout.zoneStartX,
    layout.centerY,
    face + GLOW_LIGHT_Z_OFF
  )
  glowLight.castShadow = false
  // Moves every frame (rides the cart) — must be flagged dynamic so the
  // stage's static matrix bake leaves matrixAutoUpdate enabled. Without
  // this flag its matrixWorld freezes at the bake pose and every per-frame
  // position write is silently discarded (the light never follows the TV).
  glowLight.userData.dynamic = true
  group.add(glowLight)
  for (const win of windows) win.glowLight = glowLight

  // -------------------------------------------------------------------------
  // The rail (first window → last window) in the void behind the wall.
  // -------------------------------------------------------------------------
  const railGroup = new THREE.Group()
  railGroup.name = 'rail'
  group.add(railGroup)

  let railStartX = 0
  let railEndX = 0
  const firstRailCenterX = layout.windowCentersX[0]
  const lastRailCenterX = layout.windowCentersX[layout.count - 1]
  if (firstRailCenterX !== undefined && lastRailCenterX !== undefined) {
    railStartX = firstRailCenterX + RAIL_END_MARGIN
    railEndX = lastRailCenterX - RAIL_END_MARGIN
    const railSpan = railStartX - railEndX
    const railMidX = (railStartX + railEndX) / 2

    const railGeometry = new THREE.BoxGeometry(railSpan, 0.05, 0.05)
    const tieGeometry = new THREE.BoxGeometry(0.14, 0.04, 0.36)
    disposables.push(railGeometry, tieGeometry)

    for (const zOff of [RAIL_Z_OFF_A, RAIL_Z_OFF_B]) {
      const rail = new THREE.Mesh(railGeometry, railMaterial)
      rail.position.set(railMidX, RAIL_Y, face + zOff)
      rail.castShadow = false
      rail.receiveShadow = true
      railGroup.add(rail)
    }

    const tieCount = Math.max(1, Math.floor(railSpan / TIE_SPACING) + 1)
    for (let i = 0; i < tieCount; i++) {
      const tie = new THREE.Mesh(tieGeometry, tieMaterial)
      tie.position.set(railEndX + (i * TIE_SPACING), 0.02, face + (RAIL_Z_OFF_A + RAIL_Z_OFF_B) / 2)
      tie.castShadow = false
      tie.receiveShadow = true
      railGroup.add(tie)
    }
  }

  // -------------------------------------------------------------------------
  // The broadcast cart: an open pole-frame trolley (no box — slender brushed
  // metal bars with sphere weld joints) carrying a realistic TV on top.
  // Marked dynamic so the stage's static matrix bake leaves it transform-
  // animated.
  // -------------------------------------------------------------------------
  const cartRoot = new THREE.Group()
  cartRoot.name = 'tv-cart'
  cartRoot.userData.dynamic = true
  group.add(cartRoot)

  const poleGeometry = new THREE.CylinderGeometry(0.025, 0.025, 0.89, 10)
  const barXGeometry = new THREE.CylinderGeometry(0.02, 0.02, 1.01, 8).rotateZ(Math.PI / 2)
  const barZGeometry = new THREE.CylinderGeometry(0.02, 0.02, 0.26, 8).rotateX(Math.PI / 2)
  const jointGeometry = new THREE.SphereGeometry(0.028, 10, 8)
  const wheelGeometry = new THREE.CylinderGeometry(WHEEL_RADIUS, WHEEL_RADIUS, 0.06, 14).rotateX(
    Math.PI / 2
  )
  const bracketGeometry = new THREE.BoxGeometry(0.5, 0.04, 0.08)
  const bezelGeometry = new THREE.BoxGeometry(1.26, 0.78, 0.045)
  const rimVertGeometry = new THREE.BoxGeometry(0.018, 0.636, 0.02)
  const rimHorizGeometry = new THREE.BoxGeometry(1.136, 0.018, 0.02)
  const screenGeometry = new THREE.PlaneGeometry(1.1, 0.62)
  const ledGeometry = new THREE.BoxGeometry(0.014, 0.014, 0.006)
  disposables.push(
    poleGeometry,
    barXGeometry,
    barZGeometry,
    jointGeometry,
    wheelGeometry,
    bracketGeometry,
    bezelGeometry,
    rimVertGeometry,
    rimHorizGeometry,
    screenGeometry,
    ledGeometry
  )

  const barMetal = new THREE.MeshStandardMaterial({
    // Dark gunmetal for the cart's poles, bars and joints.
    // NOTE: this scene has no environment map, so a high metalness material has
    // almost no diffuse response and renders near-black. Metalness is kept low
    // so the cart frame actually picks up the window glow.
    color: 0x2a2e35,
    roughness: 0.55,
    // Dielectric (≤ 0.25): with no environment map, metalness kills the
    // diffuse term entirely and the frame renders near-black at any color.
    metalness: 0.2
  })
  const bezelMetal = new THREE.MeshStandardMaterial({
    // Charcoal bezel. Low metalness is deliberate: with no environment map a
    // metallic surface has no diffuse term to light, which is exactly why the
    // frame was invisible no matter what colour it was set to.
    color: 0x3d424b,
    roughness: 0.6,
    metalness: 0.25
  })
  const rimMetal = new THREE.MeshStandardMaterial({
    // Light brushed-metal trim. This is the edge that defines the TV. Kept
    // mostly dielectric so it reads as a bright, lit frame rather than a black
    // silhouette; roughness 0.4 spreads the warm glow into a soft highlight
    // instead of a specular spike.
    color: 0xb9c0ca,
    roughness: 0.4,
    metalness: 0.15
  })
  const ledMaterial = new THREE.MeshStandardMaterial({
    color: 0x1a0505,
    emissive: 0xff3020,
    emissiveIntensity: 1.1
  })
  disposables.push(barMetal, bezelMetal, rimMetal, ledMaterial)

  // Four vertical corner poles (y 0.26 → 1.15)
  for (const px of [-0.48, 0.48]) {
    for (const pz of [-0.1, 0.1]) {
      const pole = new THREE.Mesh(poleGeometry, barMetal)
      pole.position.set(px, 0.705, pz)
      pole.castShadow = false
      pole.receiveShadow = true
      cartRoot.add(pole)
    }
  }

  // Perimeter bars at the top (TV mount rail) and bottom (foot rail)
  for (const py of [1.15, 0.35]) {
    for (const pz of [-0.1, 0.1]) {
      const barX = new THREE.Mesh(barXGeometry, barMetal)
      barX.position.set(0, py, pz)
      barX.castShadow = false
      barX.receiveShadow = true
      cartRoot.add(barX)
    }
    for (const px of [-0.48, 0.48]) {
      const barZ = new THREE.Mesh(barZGeometry, barMetal)
      barZ.position.set(px, py, 0)
      barZ.castShadow = false
      barZ.receiveShadow = true
      cartRoot.add(barZ)
    }
  }

  // Sphere weld joints at the eight frame corners
  for (const px of [-0.48, 0.48]) {
    for (const py of [1.15, 0.35]) {
      for (const pz of [-0.1, 0.1]) {
        const joint = new THREE.Mesh(jointGeometry, barMetal)
        joint.position.set(px, py, pz)
        joint.castShadow = false
        joint.receiveShadow = false
        cartRoot.add(joint)
      }
    }
  }

  const wheels: THREE.Mesh[] = []
  for (const wx of [-0.42, 0.42]) {
    for (const wz of [-0.1, 0.1]) {
      const wheel = new THREE.Mesh(wheelGeometry, wheelMaterial)
      wheel.position.set(wx, 0.17, wz)
      wheel.userData.dynamic = true // wheels spin every frame
      wheel.castShadow = false
      wheel.receiveShadow = false
      wheels.push(wheel)
      cartRoot.add(wheel)
    }
  }

  // TV mount bracket tying the top frame to the bezel
  const tvBracket = new THREE.Mesh(bracketGeometry, barMetal)
  tvBracket.position.set(0, 1.145, 0.22)
  tvBracket.castShadow = false
  tvBracket.receiveShadow = false
  cartRoot.add(tvBracket)

  // Realistic TV: dark bezel shell, brushed metal rim around the recessed
  // screen, and a standby LED on the chin.
  const tvBezel = new THREE.Mesh(bezelGeometry, bezelMetal)
  tvBezel.position.set(0, 1.55, 0.22)
  tvBezel.castShadow = false
  tvBezel.receiveShadow = true
  cartRoot.add(tvBezel)

  for (const rx of [-0.559, 0.559]) {
    const rimV = new THREE.Mesh(rimVertGeometry, rimMetal)
    rimV.position.set(rx, 1.55, 0.245)
    rimV.castShadow = false
    cartRoot.add(rimV)
  }
  for (const ry of [1.55 - 0.319, 1.55 + 0.319]) {
    const rimH = new THREE.Mesh(rimHorizGeometry, rimMetal)
    rimH.position.set(0, ry, 0.245)
    rimH.castShadow = false
    cartRoot.add(rimH)
  }

  const powerLed = new THREE.Mesh(ledGeometry, ledMaterial)
  powerLed.position.set(0.52, 1.21, 0.248)
  cartRoot.add(powerLed)

  const tvScreen = new THREE.Mesh(screenGeometry, screenMaterial)
  tvScreen.position.set(0, 1.55, 0.25)
  tvScreen.castShadow = false
  tvScreen.receiveShadow = false
  cartRoot.add(tvScreen)

  const initialCartX = layout.windowCentersX[0] ?? 0
  cartRoot.position.set(initialCartX, 0, face + CART_Z_OFF)

  // -------------------------------------------------------------------------
  // Animation state
  // -------------------------------------------------------------------------
  let screenState: ScreenStateInternal = 'static'
  let activeIndex = -1
  let cartX = initialCartX
  let wheelSpin = 0
  let transitionT = 0
  let transitionWindow = -1
  let staticCycleT = 0
  let staticIdx = 0
  let glitchSwapT = 0
  let glitchShowContent = false
  const windowGlow = windows.map(() => 0)
  const scrollOffsets = items.map(() => 0)

  /**
   * Per-frame driver: proximity detection → cart-follow animation →
   * static/content screen state machine with the glitch transition →
   * per-window dim trim strip lighting.
   */
  function update(playerX: number, _time: number, dt: number): void {
    if (layout.count === 0) return

    // 1. Nearest window within the activation radius
    let nearest = -1
    let nearestDist = Infinity
    for (let i = 0; i < layout.count; i++) {
      const centerX = layout.windowCentersX[i]
      if (centerX === undefined) continue
      const d = Math.abs(playerX - centerX)
      if (d <= ACTIVATION_RADIUS && d < nearestDist) {
        nearestDist = d
        nearest = i
      }
    }
    activeIndex = nearest
    const nearestX = nearest >= 0 ? layout.windowCentersX[nearest] : undefined

    // 2. Cart glides toward the active window (damped, frame-rate independent)
    const prevX = cartX
    if (nearestX !== undefined) {
      cartX = THREE.MathUtils.damp(cartX, nearestX, CART_LAMBDA, dt)
      if (Math.abs(cartX - nearestX) < SETTLE_EPSILON) {
        cartX = nearestX
      }
    }
    cartRoot.position.x = cartX
    wheelSpin += (cartX - prevX) / WHEEL_RADIUS
    for (const wheel of wheels) wheel.rotation.z = wheelSpin

    const settled =
      nearestX !== undefined && Math.abs(cartX - nearestX) < SETTLE_EPSILON

    // 3. Screen state machine
    if (nearest >= 0 && settled) {
      if (screenState === 'content' && transitionWindow === nearest) {
        // Holding steady on this window's content.
      } else {
        // Tune in: static burst → alternating roll → content settles.
        if (transitionWindow !== nearest) {
          transitionT = 0
          transitionWindow = nearest
          glitchSwapT = 0
          glitchShowContent = false
        }
        screenState = 'transition'
        transitionT += dt
        const content = contentTexOf(nearest)

        if (transitionT < 0.18) {
          // Phase 1 — rapid static burst with horizontal jitter
          glitchSwapT += dt
          if (staticFrames.length && glitchSwapT > 0.045) {
            glitchSwapT = 0
            staticIdx = (staticIdx + 1) % staticFrames.length
            setScreenMap(staticFrames[staticIdx] ?? null)
          }
          if (screenMaterial.map) screenMaterial.map.offset.x = (Math.random() - 0.5) * 0.05
        } else if (transitionT < TRANSITION_DURATION - 0.12) {
          // Phase 2 — alternating content/static roll-in
          glitchSwapT += dt
          if (glitchSwapT > 0.05) {
            glitchSwapT = 0
            glitchShowContent = !glitchShowContent
          }
          const tex =
            glitchShowContent && content ? content : staticFrames[staticIdx] ?? content
          setScreenMap(tex)
          if (screenMaterial.map) screenMaterial.map.offset.x = (Math.random() - 0.5) * 0.03
        } else {
          // Phase 3 — content locked with a vertical roll settling
          if (content) {
            setScreenMap(content)
            const roll = Math.max(0, (TRANSITION_DURATION - transitionT) / 0.12)
            content.offset.y = roll * 1.5
          } else if (staticFrames.length) {
            setScreenMap(staticFrames[staticIdx] ?? null)
          }
        }

        if (transitionT >= TRANSITION_DURATION) {
          screenState = 'content'
          if (content) content.offset.set(0, 0)
          setScreenMap(content)
        }
      }
    } else {
      // Traveling between windows or nobody in front → analog static.
      if (screenState !== 'static') {
        screenState = 'static'
        transitionWindow = -1
      }
      staticCycleT += dt
      if (staticCycleT >= STATIC_CYCLE_INTERVAL) {
        staticCycleT = 0
        if (staticFrames.length) {
          staticIdx = (staticIdx + 1) % staticFrames.length
          const tex = staticFrames[staticIdx]
          if (tex) {
            tex.offset.x = 0
            setScreenMap(tex)
          }
        }
      }
    }

    // 4. Recessed string lighting: the bulb emissive fades in per window (that
    // is a material property, so it stays per-window), while the actual point
    // light is a single pooled instance that follows the active window.
    for (let i = 0; i < layout.count; i++) {
      const win = windows[i]
      const glow = windowGlow[i]
      if (!win || glow === undefined) continue
      const target = i === nearest ? 1 : 0
      const nextGlow = THREE.MathUtils.damp(glow, target, 5, dt)
      windowGlow[i] = nextGlow
      win.bulbMaterial.emissiveIntensity = BULB_EMISSIVE * nextGlow
    }

    // The pooled light is the TV's backlight, so it is HARD-ATTACHED to the
    // cart: it rides the rail with the TV itself — mid-glide, parked, idle —
    // instead of sitting on a window the cart has already left. The cart's
    // rail span stays deep inside the window zone, so the glow can never
    // drift back over the poster gallery (x ≈ 0) either. Only the intensity
    // is window-driven: idle floor, ramping to full at the active window.
    let brightest = -1
    let brightestGlow = 0
    for (let i = 0; i < layout.count; i++) {
      const glow = windowGlow[i]
      if (glow !== undefined && glow > brightestGlow) {
        brightestGlow = glow
        brightest = i
      }
    }
    glowLight.position.x = cartX
    glowLight.intensity = GLOW_LIGHT_INTENSITY * Math.max(GLOW_LIGHT_IDLE_FLOOR, brightestGlow)
  }

  /** Scrolls the active window's TV texture text by one step (3 lines). */
  function scrollActiveTvText(direction: 1 | -1): void {
    const i = activeIndex
    if (i < 0) return
    const rec = contentDraws[i]
    if (!rec) return
    const total = wrappedContentLines(rec.ctx, rec.content).length
    const maxOffset = Math.max(0, total - CONTENT_VISIBLE_LINES)
    const current = scrollOffsets[i] ?? 0
    scrollOffsets[i] = Math.min(maxOffset, Math.max(0, current + direction * 3))
    drawContent(rec.ctx, rec.content, rec.index, scrollOffsets[i])
    rec.tex.needsUpdate = true
  }

  function activeTvLink(): string | null {
    return activeIndex >= 0 ? (items[activeIndex]?.link ?? null) : null
  }

  function dispose(): void {
    for (const tex of staticFrames) tex.dispose()
    for (const tex of contentTexs) tex?.dispose()
    for (const tex of titleTexs) tex?.dispose()
    for (const d of disposables) d.dispose()
  }

  return {
    group,
    layout,
    windows,
    update,
    get screenState(): ScreenState {
      return screenState
    },
    get cartX(): number {
      return cartX
    },
    get activeIndex(): number {
      return activeIndex
    },
    get glowLight(): THREE.PointLight {
      return glowLight
    },
    scrollActiveTvText,
    activeTvLink,
    dispose
  }
}
