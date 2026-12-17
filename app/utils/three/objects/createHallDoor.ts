import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { environmentConfig } from '~/config/three/environment.config'
import { windowItems, windowsLayoutConfig } from '~/config/content/windows.config'
import { computeWindowLayout, DOOR_BAND_THICKNESS, DOOR_HEIGHT, DOOR_WIDTH } from './windowLayout'
import { playRollerShutter } from '~/utils/audio/sfx'

export interface HallDoorRig {
  group: THREE.Group
  update: (playerX: number, playerZ: number, dt: number) => void
  /** True while the panels are sliding (drives the room shadow re-bake). */
  readonly swingAnimating: boolean
  /** True while the sensor's target state is OPEN (motion may not have finished). */
  readonly openTarget: boolean
  /** True when the closed panels fully block the doorway. */
  readonly sealed: boolean
  dispose: () => void
}

/**
 * Sensor distance hysteresis (from the doorway band center): opens at
 * OPEN_AT, holds through the dead zone, closes at CLOSE_AT — without it
 * a player idling at the boundary would flap the target every frame,
 * re-baking the room lamp's cube shadow per frame.
 */
const OPEN_AT = 1.5
const CLOSE_AT = 2.1
/** Uniform slide: full travel at constant velocity in this many seconds. */
const SLIDE_DURATION = 0.9
/** Sensor cone half-width beyond the opening edges. */
const SENSOR_MARGIN = 1.1

// ---- Frame & panel dimensions (meters) ------------------------------------
const FRAME_DEPTH = 0.1
const JAMB_W = 0.08
const HEADER_H = 0.06
const THRESHOLD_H = 0.02
const MULLION_W = 0.06
const MULLION_DEPTH = 0.03
const STILE_W = 0.05
const TOP_RAIL_H = 0.05
const BOTTOM_RAIL_H = 0.06
const PANEL_DEPTH = 0.05
const GLASS_T = 0.012
/** Corridor-side track (moving leaves) and room-side track (fixed lights). */
const TRACK_OFFSET = 0.022
const FIXED_OFFSET = -0.022
const MULLION_OFFSET = -0.035
/** Clearances so sliding leaves never scrape frame members. */
const PANEL_FLOOR_CLEAR = 0.005
const PANEL_HEADER_CLEAR = 0.02
const PANEL_JAMB_CLEAR = 0.005

/**
 * Far-end sensor sliding door — four-section telescopic unit that fits the
 * corridor's full end wall (DOOR_WIDTH = clear corridor width; the band
 * jambs wall off the rest of the wider bright-room entrance).
 *
 *   [ fixed north ][ moving north | moving south ][ fixed south ]
 *
 * The two outer sections are fixed smoked-glass lights set in the frame on
 * the room-side plane. The two centre leaves ride a corridor-side track and
 * slide apart at a constant, uniform velocity, passing in front of (and
 * covering) the fixed lights when open. The centre leaves meet flush with
 * matching stiles when closed — no gap, no overlap. Smoked glass is a real
 * glossy tinted glass material (clearcoat + reflection environment), not a
 * flat black slab. A ceiling sensor on each face (tiny underside LED)
 * triggers the slide from either side. Closed leaves cast shadows: they are
 * the room lamp's light seal.
 */
export function createHallDoor(): HallDoorRig {
  const layout = computeWindowLayout(windowItems, windowsLayoutConfig)
  const group = new THREE.Group()
  group.name = 'hall-door'

  const doorCenterZ = layout.northWallFaceZ + environmentConfig.room.width / 2
  const bandCenterX = layout.westEndX - DOOR_BAND_THICKNESS / 2
  const halfW = DOOR_WIDTH / 2
  const jambInnerZ = halfW - JAMB_W
  const mullionZ = DOOR_WIDTH / 4

  const geometries: THREE.BufferGeometry[] = []
  const materials: THREE.Material[] = []
  const textures: THREE.Texture[] = []

  const box = (w: number, h: number, d: number): THREE.BoxGeometry => {
    const g = new THREE.BoxGeometry(w, h, d)
    geometries.push(g)
    return g
  }
  /** Beveled frame bar — soft edges catch light like machined aluminium. */
  const rbox = (w: number, h: number, d: number): RoundedBoxGeometry => {
    const radius = Math.min(0.0035, Math.min(w, h, d) * 0.3)
    const g = new RoundedBoxGeometry(w, h, d, 2, radius)
    geometries.push(g)
    return g
  }
  const addMesh = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    cast = true
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(geo, mat)
    mesh.position.set(x, y, z)
    mesh.castShadow = cast
    mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }

  // -------------------------------------------------------------------------
  // Reflection environment — a tiny procedural equirect (cool overhead
  // streaks from the corridor lights + a warm lamp glint) so the smoked
  // glass and metal frames read as glossy glass/metal rather than flat colour.
  // -------------------------------------------------------------------------
  function makeReflectionEnv(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas')
    canvas.width = 256
    canvas.height = 128
    const ctx = canvas.getContext('2d')
    if (ctx) {
      const sky = ctx.createLinearGradient(0, 0, 0, 128)
      sky.addColorStop(0, '#2a343d')
      sky.addColorStop(0.42, '#11161b')
      sky.addColorStop(1, '#04060a')
      ctx.fillStyle = sky
      ctx.fillRect(0, 0, 256, 128)
      const streak = (cy: number, h: number, alpha: number): void => {
        const g = ctx.createLinearGradient(0, cy - h, 0, cy + h)
        g.addColorStop(0, 'rgba(220,235,255,0)')
        g.addColorStop(0.5, `rgba(220,235,255,${alpha})`)
        g.addColorStop(1, 'rgba(220,235,255,0)')
        ctx.fillStyle = g
        ctx.fillRect(0, cy - h, 256, h * 2)
      }
      streak(16, 6, 0.85)
      streak(32, 4, 0.4)
      // Horizon band + soft columns: horizontal reflections (the angles the
      // corridor player actually sees the door from) catch this band, so the
      // smoked glass reads as glossy glass instead of a black slab.
      const horizon = ctx.createLinearGradient(0, 46, 0, 90)
      horizon.addColorStop(0, 'rgba(175,195,215,0)')
      horizon.addColorStop(0.5, 'rgba(175,195,215,0.28)')
      horizon.addColorStop(1, 'rgba(175,195,215,0)')
      ctx.fillStyle = horizon
      ctx.fillRect(0, 46, 256, 44)
      const column = (cx: number, r: number, alpha: number): void => {
        const g = ctx.createRadialGradient(cx, 68, 1, cx, 68, r)
        g.addColorStop(0, `rgba(200,220,240,${alpha})`)
        g.addColorStop(1, 'rgba(200,220,240,0)')
        ctx.fillStyle = g
        ctx.fillRect(cx - r, 68 - r, r * 2, r * 2)
      }
      column(44, 30, 0.35)
      column(214, 26, 0.3)
      const warm = ctx.createRadialGradient(198, 72, 2, 198, 72, 48)
      warm.addColorStop(0, 'rgba(255,205,140,0.55)')
      warm.addColorStop(1, 'rgba(255,205,140,0)')
      ctx.fillStyle = warm
      ctx.fillRect(140, 16, 116, 112)
    }
    const tex = new THREE.CanvasTexture(canvas)
    tex.mapping = THREE.EquirectangularReflectionMapping
    tex.colorSpace = THREE.SRGBColorSpace
    textures.push(tex)
    return tex
  }

  // -------------------------------------------------------------------------
  // Materials — smoked tinted glass (glossy, clearcoat, ~88% dark tint) and
  // plain dark anodised aluminium (no texture maps, per request).
  // -------------------------------------------------------------------------
  const env = makeReflectionEnv()
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1a222a,
    metalness: 0,
    roughness: 0.05,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.82,
    envMap: env,
    envMapIntensity: 2.2
  })
  const backingMat = new THREE.MeshPhysicalMaterial({
    // Opaque smoked backing: kills the void view when the neighbouring
    // streaming section unloads, while its own clearcoat/env keeps the
    // glassy read from whichever side faces the player.
    color: 0x10161c,
    metalness: 0.1,
    roughness: 0.08,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    envMap: env,
    envMapIntensity: 1.8
  })
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x4e5863,
    roughness: 0.26,
    metalness: 0.9,
    envMap: env,
    envMapIntensity: 1.5
  })
  const trackMat = new THREE.MeshStandardMaterial({
    color: 0x2a3037,
    roughness: 0.46,
    metalness: 0.55,
    envMap: env,
    envMapIntensity: 0.8
  })
  const sensorBodyMat = new THREE.MeshStandardMaterial({
    color: 0x343b43,
    roughness: 0.3,
    metalness: 0.6,
    envMap: env,
    envMapIntensity: 1.2
  })
  const ledMat = new THREE.MeshStandardMaterial({
    color: 0x180b0b,
    emissive: 0xff2a1e,
    emissiveIntensity: 0.45,
    roughness: 0.4
  })
  materials.push(glassMat, backingMat, frameMat, trackMat, sensorBodyMat, ledMat)

  // -------------------------------------------------------------------------
  // Static outer frame: jambs, header, threshold + the two slim mullions that
  // separate the fixed outer lights from the sliding centre opening.
  // -------------------------------------------------------------------------
  const frame = new THREE.Group()
  frame.name = 'door-frame'
  group.add(frame)

  const jambGeo = rbox(FRAME_DEPTH, DOOR_HEIGHT, JAMB_W)
  for (const side of [-1, 1]) {
    addMesh(jambGeo, frameMat, frame, bandCenterX, DOOR_HEIGHT / 2, doorCenterZ + side * (halfW - JAMB_W / 2))
  }
  addMesh(
    rbox(FRAME_DEPTH, HEADER_H, DOOR_WIDTH),
    frameMat,
    frame,
    bandCenterX,
    DOOR_HEIGHT - HEADER_H / 2,
    doorCenterZ
  )
  addMesh(
    rbox(FRAME_DEPTH, THRESHOLD_H, DOOR_WIDTH),
    trackMat,
    frame,
    bandCenterX,
    THRESHOLD_H / 2,
    doorCenterZ,
    false
  )

  const headerBottomY = DOOR_HEIGHT - HEADER_H
  const mullionY0 = THRESHOLD_H
  const mullionH = headerBottomY - mullionY0
  const mullionGeo = rbox(MULLION_DEPTH, mullionH, MULLION_W)
  for (const side of [-1, 1]) {
    addMesh(
      mullionGeo,
      frameMat,
      frame,
      bandCenterX + MULLION_OFFSET,
      mullionY0 + mullionH / 2,
      doorCenterZ + side * mullionZ
    )
  }

  // -------------------------------------------------------------------------
  // Fixed outer glass lights (room-side plane): between jamb and mullion.
  // -------------------------------------------------------------------------
  const fixedW = jambInnerZ - (mullionZ + MULLION_W / 2)
  const fixedCenterZ = (jambInnerZ + mullionZ + MULLION_W / 2) / 2
  const fixedGlassGeo = box(GLASS_T, mullionH, fixedW)
  const fixedBackingGeo = box(0.004, mullionH, fixedW)
  const fixedBackingOffset = FIXED_OFFSET - GLASS_T / 2 - 0.003
  for (const side of [-1, 1]) {
    const pane = addMesh(
      fixedGlassGeo,
      glassMat,
      frame,
      bandCenterX + FIXED_OFFSET,
      mullionY0 + mullionH / 2,
      doorCenterZ + side * fixedCenterZ
    )
    pane.name = side < 0 ? 'fixed-glass-north' : 'fixed-glass-south'
    const backing = addMesh(
      fixedBackingGeo,
      backingMat,
      frame,
      bandCenterX + fixedBackingOffset,
      mullionY0 + mullionH / 2,
      doorCenterZ + side * fixedCenterZ,
      false
    )
    backing.name = side < 0 ? 'fixed-glass-backing-north' : 'fixed-glass-backing-south'
  }

  // -------------------------------------------------------------------------
  // Sliding centre leaves (corridor-side track): each leaf is a framed
  // smoked-glass panel that meets flush at the centre when closed and glides
  // outward in front of its fixed light when open.
  // -------------------------------------------------------------------------
  const panelW = mullionZ - MULLION_W / 2
  const panelBottomY = THRESHOLD_H + PANEL_FLOOR_CLEAR
  const panelTopY = headerBottomY - PANEL_HEADER_CLEAR
  const panelH = panelTopY - panelBottomY
  const travel = jambInnerZ - PANEL_JAMB_CLEAR - panelW

  interface SlidingPanel {
    group: THREE.Group
    side: -1 | 1
    closedZ: number
  }

  function buildPanel(side: -1 | 1): SlidingPanel {
    const closedZ = doorCenterZ + side * (panelW / 2) // centre edge at doorway center
    const panel = new THREE.Group()
    panel.name = side < 0 ? 'roller-panel-north' : 'roller-panel-south'
    panel.userData.dynamic = true
    panel.userData.panelSide = side < 0 ? 'north' : 'south'
    panel.position.set(bandCenterX + TRACK_OFFSET, 0, closedZ)

    const dyn = (mesh: THREE.Mesh): THREE.Mesh => {
      mesh.userData.dynamic = true
      return mesh
    }

    // Full-height stiles (equal width on leading + trailing edges).
    const stileGeo = rbox(PANEL_DEPTH, panelH, STILE_W)
    for (const stileSide of [-1, 1]) {
      dyn(
        addMesh(
          stileGeo,
          frameMat,
          panel,
          0,
          panelBottomY + panelH / 2,
          stileSide * (panelW / 2 - STILE_W / 2)
        )
      )
    }
    // Top + bottom rails between the stiles.
    const railW = panelW - STILE_W * 2
    dyn(
      addMesh(
        rbox(PANEL_DEPTH, TOP_RAIL_H, railW),
        frameMat,
        panel,
        0,
        panelTopY - TOP_RAIL_H / 2,
        0
      )
    )
    const bottomRail = dyn(
      addMesh(
        rbox(PANEL_DEPTH, BOTTOM_RAIL_H, railW),
        frameMat,
        panel,
        0,
        panelBottomY + BOTTOM_RAIL_H / 2,
        0
      )
    )
    bottomRail.name = 'panel-bottom-rail'

    // Smoked glass pane inset between the frame members.
    const glassH = panelH - TOP_RAIL_H - BOTTOM_RAIL_H
    const glass = dyn(
      addMesh(
        box(GLASS_T, glassH, railW),
        glassMat,
        panel,
        0,
        panelBottomY + BOTTOM_RAIL_H + glassH / 2,
        0
      )
    )
    glass.name = 'panel-glass'
    glass.castShadow = true

    // Opaque smoked backing on the room side of the leaf: from the corridor
    // the glossy glass front stays exactly as-is; from the room the backing's
    // own clearcoat reads as the same smoked glass — and the void left by an
    // unloaded corridor section never shows through.
    const backing = dyn(
      addMesh(
        box(0.004, glassH, railW),
        backingMat,
        panel,
        -(GLASS_T / 2 + 0.004),
        panelBottomY + BOTTOM_RAIL_H + glassH / 2,
        0,
        false
      )
    )
    backing.name = 'panel-glass-backing'

    group.add(panel)
    return { group: panel, side, closedZ }
  }

  const northPanel = buildPanel(-1)
  const southPanel = buildPanel(1)
  const panels: SlidingPanel[] = [northPanel, southPanel]

  // -------------------------------------------------------------------------
  // Sensor pods on BOTH faces: a machined mount plate with two tiny screws,
  // a low-profile rounded housing, a glossy smoked detector window, and ONE
  // tiny red LED recessed in its socket under the front lip.
  // -------------------------------------------------------------------------
  const sensorY = DOOR_HEIGHT + 0.15
  const sensorPlateGeo = rbox(0.016, 0.15, 0.4)
  const sensorBodyGeo = rbox(0.05, 0.07, 0.34)
  const sensorWindowGeo = rbox(0.006, 0.028, 0.24)
  const screwGeo = new THREE.CylinderGeometry(0.0075, 0.0075, 0.006, 12)
  screwGeo.rotateZ(Math.PI / 2)
  geometries.push(screwGeo)
  const ledSocketGeo = new THREE.CylinderGeometry(0.01, 0.012, 0.012, 12)
  geometries.push(ledSocketGeo)
  const ledGeo = new THREE.SphereGeometry(0.008, 12, 10)
  geometries.push(ledGeo)

  for (const face of [1, -1]) {
    const sensor = new THREE.Group()
    sensor.name = 'door-sensor'
    sensor.position.set(bandCenterX, sensorY, doorCenterZ)
    frame.add(sensor)
    // Mount plate + two tiny screws at its ends.
    addMesh(sensorPlateGeo, trackMat, sensor, face * 0.068, 0, 0, false)
    for (const screwZ of [-0.165, 0.165]) {
      addMesh(screwGeo, frameMat, sensor, face * 0.078, 0, screwZ, false)
    }
    // Low-profile housing and its glossy smoked detector window.
    addMesh(sensorBodyGeo, sensorBodyMat, sensor, face * 0.095, 0, 0, false)
    addMesh(sensorWindowGeo, backingMat, sensor, face * 0.119, 0.004, 0, false)
    // LED socket + tiny red LED tucked under the front lip.
    addMesh(ledSocketGeo, trackMat, sensor, face * 0.112, -0.041, 0.105, false)
    const led = new THREE.Mesh(ledGeo, ledMat)
    led.name = 'door-sensor-led'
    led.position.set(face * 0.112, -0.05, 0.105)
    sensor.add(led)
  }

  let lastTarget: number | null = null
  let openTargetState = false
  let open01 = 0

  function update(playerX: number, playerZ: number, dt: number): void {
    // Sensor cone: near the band plane AND across the entrance width —
    // approaching from either side triggers; the X dead zone holds state.
    const distX = Math.abs(playerX - bandCenterX)
    const withinCone = Math.abs(playerZ - doorCenterZ) <= halfW + SENSOR_MARGIN
    if (withinCone && distX <= OPEN_AT) openTargetState = true
    else if (!withinCone || distX >= CLOSE_AT) openTargetState = false

    const target = openTargetState ? 1 : 0
    if (target !== lastTarget) {
      if (lastTarget !== null) playRollerShutter(target === 1)
      lastTarget = target
    }

    // Uniform velocity — same speed across the whole travel (no easing tail).
    const step = dt / SLIDE_DURATION
    if (open01 < target) open01 = Math.min(target, open01 + step)
    else if (open01 > target) open01 = Math.max(target, open01 - step)

    // Centre leaves glide outward in front of the fixed lights.
    northPanel.group.position.z = northPanel.closedZ - travel * open01
    southPanel.group.position.z = southPanel.closedZ + travel * open01

    // Tiny underside LED brightens while triggered (emissive only).
    ledMat.emissiveIntensity = openTargetState ? 0.9 : 0.45
  }

  function dispose(): void {
    for (const g of geometries) g.dispose()
    for (const m of materials) m.dispose()
    for (const tex of textures) tex.dispose()
  }

  return {
    group,
    update,
    get swingAnimating(): boolean {
      return open01 > 0.001 && open01 < 0.999
    },
    get openTarget(): boolean {
      return openTargetState
    },
    get sealed(): boolean {
      // Fully slid shut: any wider and the streaming unload shows through.
      return !openTargetState && open01 <= 0.02
    },
    dispose
  }
}
