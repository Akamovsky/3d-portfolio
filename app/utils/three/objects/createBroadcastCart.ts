import * as THREE from 'three'

/**
 * Broadcast cart + CRT television that rides the rail in the void behind the
 * window gallery.
 *
 * Built to read as a real object rather than a floating slab:
 * - Walnut plinth: one thick solid shelf on four steel legs, rubber casters
 *   resting on the rail (wheel z matches the rail pair so the wheels actually
 *   sit on them). No push handle, no stacked tiers — nothing protrudes past
 *   the television silhouette on either side.
 * - CRT television: deep rounded walnut cabinet with a rear tube hump, a
 *   recessed screen behind a charcoal bezel, a swivel pedestal on the plinth,
 *   speaker grille, channel knobs, brand badge and standby LED.
 *
 * Local space: origin at the rail center, y = 0 at the rail floor, +z faces
 * into the corridor (toward the viewer behind the glass).
 */
export const CART_WHEEL_RADIUS = 0.09
/** Wheel z offsets in cart space — must line up with the rail pair. */
export const CART_WHEEL_Z = [-0.22, 0.08] as const
export const CART_WHEEL_X = [-0.58, 0.58] as const
/** Rail top y — the wheel bottoms rest here. */
export const CART_RAIL_TOP_Y = 0.08

export const BROADCAST_CART_LAYOUT = {
  shelfWidth: 1.32,
  shelfDepth: 0.52,
  /** One thick solid walnut plinth — no stacked tiers. */
  shelfThickness: 0.06,
  shelfZ: -0.07,
  /** Plinth center (top surface stays at 1.14, same as before). */
  shelfYs: [1.11],
  topShelfSurfaceY: 1.14,
  cabinet: { width: 1.18, height: 0.8, centerY: 1.68, centerZ: -0.07, depth: 0.4 },
  screen: { centerY: 1.735, z: 0.136, width: 1.04, height: 0.585 },
  bezel: {
    centerY: 1.68,
    z: 0.167,
    outerWidth: 1.12,
    outerHeight: 0.74,
    holeWidth: 1.0,
    holeHeight: 0.5625,
    /** Hole center relative to the bezel center (screen lifted off the chin). */
    holeCenterY: 0.055
  },
  wheelY: 0.17
} as const

export interface BroadcastCartRig {
  root: THREE.Group
  /** Wheel + hub meshes (z axis baked into geometry) — spin with rotation.z. */
  wheels: THREE.Mesh[]
  screen: THREE.Mesh
  dispose: () => void
}

function roundedRect<T extends THREE.Shape | THREE.Path>(
  target: T,
  w: number,
  h: number,
  r: number,
  cy = 0
): T {
  const x0 = -w / 2
  const y0 = cy - h / 2
  const x1 = w / 2
  const y1 = cy + h / 2
  const rr = Math.min(r, w / 2, h / 2)
  target.moveTo(x0 + rr, y0)
  target.lineTo(x1 - rr, y0)
  target.quadraticCurveTo(x1, y0, x1, y0 + rr)
  target.lineTo(x1, y1 - rr)
  target.quadraticCurveTo(x1, y1, x1 - rr, y1)
  target.lineTo(x0 + rr, y1)
  target.quadraticCurveTo(x0, y1, x0, y1 - rr)
  target.lineTo(x0, y0 + rr)
  target.quadraticCurveTo(x0, y0, x0 + rr, y0)
  return target
}

/**
 * Rounded solid extruded along z and centered on z = 0.
 * With a bevel, the widest silhouette is `w × h` and the caps are slightly
 * smaller; the full z span is `depth + 2 · bevelThickness`.
 */
function extrudeRounded(
  w: number,
  h: number,
  r: number,
  depth: number,
  bevelThickness: number,
  bevelSize: number,
  hole?: { w: number; h: number; r: number; cy: number }
): THREE.ExtrudeGeometry {
  const shape = roundedRect(new THREE.Shape(), w, h, r)
  if (hole) shape.holes.push(roundedRect(new THREE.Path(), hole.w, hole.h, hole.r, hole.cy))
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments: 3,
    curveSegments: 6,
    steps: 1
  })
  geo.translate(0, 0, -depth / 2)
  return geo
}

/** Subtle horizontal walnut grain, tinted by the material color. */
function makeWoodTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  ctx.fillStyle = '#cfc6b8'
  ctx.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 170; i++) {
    const y = Math.random() * 256
    const len = 70 + Math.random() * 186
    const x0 = Math.random() * (256 - len)
    const amp = (Math.random() - 0.5) * 7
    const light = Math.random() < 0.42
    ctx.strokeStyle = light
      ? `rgba(255, 246, 228, ${0.05 + Math.random() * 0.08})`
      : `rgba(72, 48, 28, ${0.05 + Math.random() * 0.11})`
    ctx.lineWidth = 0.6 + Math.random() * 1.7
    ctx.beginPath()
    ctx.moveTo(x0, y)
    ctx.bezierCurveTo(
      x0 + len * 0.33,
      y + amp * 0.4,
      x0 + len * 0.66,
      y - amp * 0.5,
      x0 + len,
      y + amp * 0.25
    )
    ctx.stroke()
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.anisotropy = 4
  return tex
}

function makeBadgeTexture(text: string): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 96
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  ctx.clearRect(0, 0, 512, 96)
  ctx.fillStyle = '#e6decd'
  ctx.font = '600 62px Georgia, serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const spacing = ctx as CanvasRenderingContext2D & { letterSpacing?: string }
  try {
    spacing.letterSpacing = '14px'
  } catch {
    /* letterSpacing unsupported — plain kerning still reads fine */
  }
  ctx.fillText(text, 260, 51)
  try {
    spacing.letterSpacing = '0px'
  } catch {
    /* no-op */
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

export function createBroadcastCart(
  screenMaterial: THREE.MeshBasicMaterial
): BroadcastCartRig {
  const root = new THREE.Group()
  root.name = 'tv-cart'
  root.userData.dynamic = true

  const L = BROADCAST_CART_LAYOUT
  const disposables: Array<{ dispose: () => void }> = []

  // -------------------------------------------------------------------------
  // Materials — a restrained 1970s broadcast palette: walnut furniture,
  // charcoal bezel, warm steel. No environment map in this scene, so metalness
  // stays low (<= 0.25) or the parts have no diffuse term and render black.
  // -------------------------------------------------------------------------
  const woodTexture = makeWoodTexture()
  const badgeTexture = makeBadgeTexture('ORRERY')
  if (woodTexture) disposables.push(woodTexture)
  if (badgeTexture) disposables.push(badgeTexture)

  const woodMaterial = new THREE.MeshStandardMaterial({
    color: 0x7d5738,
    map: woodTexture,
    roughness: 0.58,
    metalness: 0.04
  })
  const bezelMaterial = new THREE.MeshStandardMaterial({
    // Charcoal faceplate: a dark frame around the self-lit screen, with just
    // enough sheen to catch the window glow along its rounded bevel.
    color: 0x282c33,
    roughness: 0.4,
    metalness: 0.18
  })
  const steelMaterial = new THREE.MeshStandardMaterial({
    // Cart legs, handle and swivel pedestal — readable warm steel.
    color: 0x59606b,
    roughness: 0.45,
    metalness: 0.22
  })
  const trimMaterial = new THREE.MeshStandardMaterial({
    // Small brushed accents: knob faces, wheel hubs.
    color: 0xb8bdc4,
    roughness: 0.34,
    metalness: 0.2
  })
  const rubberMaterial = new THREE.MeshStandardMaterial({
    color: 0x131417,
    roughness: 0.86,
    metalness: 0.02
  })
  const slotMaterial = new THREE.MeshStandardMaterial({
    // Speaker grille slots — matte black holes.
    color: 0x090a0c,
    roughness: 0.9,
    metalness: 0
  })
  const ledMaterial = new THREE.MeshStandardMaterial({
    color: 0x1a0505,
    emissive: 0xff3020,
    emissiveIntensity: 1.1
  })
  const badgeMaterial = new THREE.MeshBasicMaterial({
    map: badgeTexture,
    transparent: true,
    depthWrite: false,
    color: 0xd8cfbc,
    opacity: badgeTexture ? 1 : 0
  })
  disposables.push(
    woodMaterial,
    bezelMaterial,
    steelMaterial,
    trimMaterial,
    rubberMaterial,
    slotMaterial,
    ledMaterial,
    badgeMaterial
  )

  // -------------------------------------------------------------------------
  // Plinth: a single thick walnut board on four steel legs, casters on the
  // rail. No handle or side furniture — nothing sticks out beside the TV.
  // -------------------------------------------------------------------------
  const shelfGeometry = new THREE.BoxGeometry(
    L.shelfWidth,
    L.shelfThickness,
    L.shelfDepth
  )
  disposables.push(shelfGeometry)
  const plinth = new THREE.Mesh(shelfGeometry, woodMaterial)
  plinth.position.set(0, L.shelfYs[0], L.shelfZ)
  plinth.castShadow = false
  plinth.receiveShadow = true
  root.add(plinth)

  const legTopY = L.shelfYs[0] - L.shelfThickness / 2
  const legHeight = legTopY - 0.26
  const legGeometry = new THREE.CylinderGeometry(0.022, 0.022, legHeight, 10)
  const forkGeometry = new THREE.BoxGeometry(0.05, 0.065, 0.085)
  const wheelGeometry = new THREE.CylinderGeometry(
    CART_WHEEL_RADIUS,
    CART_WHEEL_RADIUS,
    0.055,
    18
  ).rotateX(Math.PI / 2)
  const hubGeometry = new THREE.CylinderGeometry(0.036, 0.036, 0.06, 12).rotateX(
    Math.PI / 2
  )
  disposables.push(legGeometry, forkGeometry, wheelGeometry, hubGeometry)

  for (const wx of CART_WHEEL_X) {
    for (const wz of CART_WHEEL_Z) {
      const leg = new THREE.Mesh(legGeometry, steelMaterial)
      leg.position.set(wx, 0.26 + legHeight / 2, wz)
      leg.castShadow = false
      leg.receiveShadow = true
      root.add(leg)

      const fork = new THREE.Mesh(forkGeometry, steelMaterial)
      fork.position.set(wx, 0.245, wz)
      fork.castShadow = false
      root.add(fork)
    }
  }

  const wheels: THREE.Mesh[] = []
  for (const wx of CART_WHEEL_X) {
    for (const wz of CART_WHEEL_Z) {
      const wheel = new THREE.Mesh(wheelGeometry, rubberMaterial)
      wheel.position.set(wx, L.wheelY, wz)
      wheel.castShadow = false
      wheel.receiveShadow = false
      root.add(wheel)
      wheels.push(wheel)

      const hub = new THREE.Mesh(hubGeometry, trimMaterial)
      hub.position.set(wx, L.wheelY, wz)
      hub.castShadow = false
      hub.receiveShadow = false
      root.add(hub)
      wheels.push(hub)
    }
  }

  // -------------------------------------------------------------------------
  // Television: swivel pedestal, deep walnut CRT cabinet, rounded beveled
  // bezel with a recessed screen, and the chin control strip.
  // -------------------------------------------------------------------------
  const baseGeometry = new THREE.CylinderGeometry(0.27, 0.3, 0.05, 28)
  const neckGeometry = new THREE.BoxGeometry(0.44, 0.14, 0.26)
  const cabinetGeometry = extrudeRounded(1.144, 0.764, 0.047, 0.36, 0.02, 0.018)
  const humpGeometry = extrudeRounded(0.8, 0.54, 0.048, 0.1, 0.015, 0.012)
  const bezelGeometry = extrudeRounded(1.108, 0.728, 0.054, 0.034, 0.006, 0.006, {
    w: L.bezel.holeWidth,
    h: L.bezel.holeHeight,
    r: 0.03,
    cy: L.bezel.holeCenterY
  })
  const screenGeometry = new THREE.PlaneGeometry(L.screen.width, L.screen.height)
  disposables.push(
    baseGeometry,
    neckGeometry,
    cabinetGeometry,
    humpGeometry,
    bezelGeometry,
    screenGeometry
  )

  const swivelBase = new THREE.Mesh(baseGeometry, steelMaterial)
  swivelBase.position.set(0, L.topShelfSurfaceY + 0.025, L.shelfZ)
  swivelBase.scale.z = 0.68
  swivelBase.castShadow = false
  swivelBase.receiveShadow = true
  root.add(swivelBase)

  const neck = new THREE.Mesh(neckGeometry, steelMaterial)
  neck.position.set(0, 1.235, L.shelfZ)
  neck.castShadow = false
  neck.receiveShadow = true
  root.add(neck)

  const cabinet = new THREE.Mesh(cabinetGeometry, woodMaterial)
  cabinet.position.set(0, L.cabinet.centerY, L.cabinet.centerZ)
  cabinet.castShadow = false
  cabinet.receiveShadow = true
  root.add(cabinet)

  // Rear tube hump: gives the CRT its stepped silhouette at oblique angles.
  const hump = new THREE.Mesh(humpGeometry, woodMaterial)
  hump.position.set(0, L.cabinet.centerY, -0.325)
  hump.castShadow = false
  hump.receiveShadow = true
  root.add(hump)

  const bezel = new THREE.Mesh(bezelGeometry, bezelMaterial)
  bezel.position.set(0, L.bezel.centerY, L.bezel.z)
  bezel.castShadow = false
  bezel.receiveShadow = true
  root.add(bezel)

  const screen = new THREE.Mesh(screenGeometry, screenMaterial)
  screen.position.set(0, L.screen.centerY, L.screen.z)
  screen.castShadow = false
  screen.receiveShadow = false
  root.add(screen)

  // Chin control strip sits between the cabinet bottom and the screen hole.
  const chinY = 1.385

  // Two rotary channel knobs with light inlays and pointer ticks.
  const knobBodyGeometry = new THREE.CylinderGeometry(0.028, 0.03, 0.026, 20).rotateX(
    Math.PI / 2
  )
  const knobFaceGeometry = new THREE.CylinderGeometry(0.017, 0.017, 0.006, 16).rotateX(
    Math.PI / 2
  )
  const knobPointerGeometry = new THREE.BoxGeometry(0.004, 0.021, 0.004)
  disposables.push(knobBodyGeometry, knobFaceGeometry, knobPointerGeometry)

  for (const [kx, angle] of [
    [-0.43, -0.7],
    [-0.335, 0.5]
  ] as const) {
    const knob = new THREE.Group()
    knob.position.set(kx, chinY, 0.196)
    knob.rotation.z = angle

    const body = new THREE.Mesh(knobBodyGeometry, steelMaterial)
    body.castShadow = false
    knob.add(body)

    const face = new THREE.Mesh(knobFaceGeometry, trimMaterial)
    face.position.z = 0.015
    face.castShadow = false
    knob.add(face)

    const pointer = new THREE.Mesh(knobPointerGeometry, trimMaterial)
    pointer.position.set(0, 0.007, 0.0165)
    pointer.castShadow = false
    knob.add(pointer)

    root.add(knob)
  }

  // Speaker grille: six recessed dark slats on the right of the chin.
  const slatGeometry = new THREE.BoxGeometry(0.29, 0.0065, 0.006)
  disposables.push(slatGeometry)
  for (let i = 0; i < 6; i++) {
    const slat = new THREE.Mesh(slatGeometry, slotMaterial)
    slat.position.set(0.24, chinY + (i - 2.5) * 0.0165, 0.1925)
    slat.castShadow = false
    root.add(slat)
  }

  // Brushed brand badge centred on the chin.
  const badgeGeometry = new THREE.PlaneGeometry(0.17, 0.036)
  disposables.push(badgeGeometry)
  const badge = new THREE.Mesh(badgeGeometry, badgeMaterial)
  badge.position.set(-0.08, chinY, 0.1915)
  badge.castShadow = false
  root.add(badge)

  // Standby LED at the far right of the chin.
  const ledGeometry = new THREE.BoxGeometry(0.014, 0.014, 0.006)
  disposables.push(ledGeometry)
  const powerLed = new THREE.Mesh(ledGeometry, ledMaterial)
  powerLed.position.set(0.47, chinY, 0.1935)
  root.add(powerLed)

  function dispose(): void {
    for (const d of disposables) d.dispose()
  }

  return { root, wheels, screen, dispose }
}
