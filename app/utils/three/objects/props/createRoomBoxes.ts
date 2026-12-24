import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { getProjects, type ContentLocale } from '~~/content/localized'
import { activeContentLocale } from '~/utils/contentLocale'
import { makeCrateLabelTexture, makeCrateWoodTexture } from '../../textures/crateTextures'
import {
  makeProjectSheetTexture,
  PROJECT_SHEET_ASPECT
} from '../../textures/projectSheetTexture'
import { isLowGraphics } from '~/utils/three/materialQuality'

export interface RoomBoxBounds {
  xWest: number
  xEast: number
  zMin: number
  zMax: number
}

export interface RoomBoxCrate {
  index: number
  /** The raycastable crate body — userData.boxIndex identifies it. */
  mesh: THREE.Mesh
  label: THREE.Mesh
  /** The whole crate (body + lid + sheet + label) — slides forward / lifts. */
  group: THREE.Group
  /** Rest world position: the crate slides toward +x when opened. */
  baseX: number
  baseY: number
  baseZ: number
  /** Damped hover feedback level (0 = idle, 1 = laser on it). */
  hover01: number
  /** Damped open state (0 = closed, 1 = slid forward, lid aside, sheet up). */
  open01: number
  /** Lid group — lifts, slides beside the crate and leans there when open. */
  lidGroup: THREE.Group
  /** Sheet root — rises/tilts out of the crate interior when open. */
  sheetRoot: THREE.Group
  /** Tilt pivot inside the sheet root (top leans toward the wall). */
  sheetTilt: THREE.Group
  /** Soft floor contact shadow (kept grounded while the crate lifts). */
  shadow: THREE.Mesh
}

export interface RoomBoxesRig {
  group: THREE.Group
  boxes: RoomBoxCrate[]
  /** Meshes the laser ray may hit (crate shells, labels, sheets). */
  pickTargets: THREE.Mesh[]
  setHovered: (index: number | null) => void
  /** Which crate is open (`null` closes all). */
  setOpen: (index: number | null) => void
  /** Advances hover + open animations; true while any crate is moving. */
  update: (dt: number) => boolean
  /** Uploads every crate texture (incl. hidden sheet pages) behind the loader. */
  warmup: (renderer: THREE.WebGLRenderer) => void
  dispose: () => void
}

const CRATE_W = 0.56
const CRATE_H = 0.44
const CRATE_D = 0.56
/** Side-by-side gap between crates. */
const CRATE_GAP = 0.14
const WALL_T = 0.028
const LID_T = 0.035
/** How far the selected crate slides toward the room (+x). */
const OPEN_SLIDE = 0.86
const OPEN_RATE = 5.4

/** Label glow at rest — high enough to READ in the dim room. */
const LABEL_BASE = 0.32
const LABEL_HOVER = 1.15
const HOVER_LIFT = 0.06

/** In-world dossier sheet dimensions (matches the painted page aspect). */
const SHEET_W = 0.9
const SHEET_H = SHEET_W * PROJECT_SHEET_ASPECT
const SHEET_TILT_OPEN = 0.4 // rad from vertical, top leaning back toward the wall
const SHEET_TILT_START = 0.05
const SHEET_SCALE_START = 0.31
const SHEET_CENTER_Y_OPEN = 1.01
const SHEET_CENTER_Y_START = 0.16
const SHEET_BOTTOM_ANCHOR_X = 0.14

/**
 * Lid rest (closed) and set-aside pose: the slab lifts off and settles flat on
 * the floor beside the opened crate (clear of the neighbouring crates because
 * the crate itself has slid forward), slightly toed-in for a natural rest.
 */
const LID_CLOSED_Y = CRATE_H + LID_T / 2 - 0.001
const LID_ASIDE_Y = LID_T / 2 + 0.004
const LID_ASIDE_Z = CRATE_D / 2 + 0.02 + (CRATE_D + 0.04) / 2 + 0.035
const LID_ASIDE_YAW = THREE.MathUtils.degToRad(7)

function clamp01(t: number): number {
  return Math.min(1, Math.max(0, t))
}

function smoothstep01(t: number): number {
  const c = clamp01(t)
  return c * c * (3 - 2 * c)
}

function easeOutCubic(t: number): number {
  const c = clamp01(t)
  const inv = 1 - c
  return 1 - inv * inv * inv
}

function translatedBox(
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number
): THREE.BoxGeometry {
  const geo = new THREE.BoxGeometry(w, h, d)
  geo.translate(x, y, z)
  return geo
}

function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts, false)
  for (const part of parts) part.dispose()
  return merged ?? new THREE.BufferGeometry()
}

/**
 * Soft floor contact shadow: an opaque core fading to transparent around the
 * crate footprint. Crates do not cast into the room lamp's pre-baked cube
 * shadow maps (those maps never re-render at runtime), so this grounded blob
 * follows each sliding/lifted crate and keeps it planted in the room.
 */
function makeContactShadowTexture(low: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = low ? 160 : 256
  canvas.height = canvas.width
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const s = canvas.width
    const k = s / 256
    ctx.shadowColor = 'rgba(0, 0, 0, 0.95)'
    ctx.shadowBlur = 30 * k
    ctx.shadowOffsetY = 4 * k
    ctx.fillStyle = 'rgba(0, 0, 0, 0.9)'
    const rectW = s * 0.55
    const rectH = s * 0.55
    const x = (s - rectW) / 2
    const y = (s - rectH) / 2
    const r = 26 * k
    ctx.beginPath()
    ctx.moveTo(x + r, y)
    ctx.lineTo(x + rectW - r, y)
    ctx.quadraticCurveTo(x + rectW, y, x + rectW, y + r)
    ctx.lineTo(x + rectW, y + rectH - r)
    ctx.quadraticCurveTo(x + rectW, y + rectH, x + rectW - r, y + rectH)
    ctx.lineTo(x + r, y + rectH)
    ctx.quadraticCurveTo(x, y + rectH, x, y + rectH - r)
    ctx.lineTo(x, y + r)
    ctx.quadraticCurveTo(x, y, x + r, y)
    ctx.closePath()
    ctx.fill()
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = low ? 1 : 2
  return tex
}

/**
 * Archive crates in the bright room — ONE PER PROJECT, generated from the
 * projects dataset. Each is a hollow, open-top wooden crate with a separate
 * overhanging lid, dark interior, corner posts and a title plate.
 *
 * Selecting a crate plays its in-world reveal: the crate slides forward
 * toward the room, its lid lifts off and leans beside it, and a large
 * parchment dossier rises from inside carrying the project's localized title,
 * full description, stack chips and link. No 2D reader panel is involved.
 * Hover feedback stays label glow + gentle lift (the wood itself never tints).
 */
export function createRoomBoxes(
  bounds: RoomBoxBounds,
  locale: ContentLocale = activeContentLocale()
): RoomBoxesRig {
  const group = new THREE.Group()
  const projects = getProjects(locale)
  group.name = 'room-boxes'

  const geometries: THREE.BufferGeometry[] = []
  const materials: THREE.Material[] = []
  const textures: THREE.Texture[] = []
  const boxes: RoomBoxCrate[] = []
  const pickTargets: THREE.Mesh[] = []

  const count = projects.length
  const zMid = (bounds.zMin + bounds.zMax) / 2
  const rowX = bounds.xWest + 0.62 // along the west wall
  // Side-by-side: centered run with a tight, even gap between crates.
  const pitch = CRATE_D + CRATE_GAP
  const runStart = zMid - ((count - 1) * pitch) / 2

  const low = isLowGraphics()
  const woodTexture = makeCrateWoodTexture(low)
  const contactShadowTexture = makeContactShadowTexture(low)
  textures.push(woodTexture, contactShadowTexture)

  // -------------------------------------------------------------------------
  // Shared crate geometry. The body is five panels merged into one mesh
  // (bottom + four walls, open top); the dark liner uses BackSide faces so
  // the interior reads deep while the rim stays open. Posts are merged too.
  // -------------------------------------------------------------------------
  const wallH = CRATE_H - WALL_T
  const bodyGeo = mergeParts([
    translatedBox(CRATE_W, WALL_T, CRATE_D, 0, WALL_T / 2, 0),
    translatedBox(WALL_T, wallH, CRATE_D, CRATE_W / 2 - WALL_T / 2, WALL_T + wallH / 2, 0),
    translatedBox(WALL_T, wallH, CRATE_D, -CRATE_W / 2 + WALL_T / 2, WALL_T + wallH / 2, 0),
    translatedBox(
      CRATE_W - WALL_T * 2,
      wallH,
      WALL_T,
      0,
      WALL_T + wallH / 2,
      CRATE_D / 2 - WALL_T / 2
    ),
    translatedBox(
      CRATE_W - WALL_T * 2,
      wallH,
      WALL_T,
      0,
      WALL_T + wallH / 2,
      -CRATE_D / 2 + WALL_T / 2
    )
  ])

  const linerGeo = new THREE.BoxGeometry(
    CRATE_W - WALL_T * 2 - 0.004,
    CRATE_H - WALL_T - 0.004,
    CRATE_D - WALL_T * 2 - 0.004
  )
  linerGeo.translate(0, (CRATE_H + WALL_T) / 2, 0)

  const postH = CRATE_H + 0.03
  const trimGeo = mergeParts(
    ([[-1, -1], [-1, 1], [1, -1], [1, 1]] as const).map(([sx, sz]) =>
      translatedBox(
        0.034,
        postH,
        0.034,
        sx * (CRATE_W / 2 - 0.012),
        postH / 2,
        sz * (CRATE_D / 2 - 0.012)
      )
    )
  )

  // Lid slab + two top battens merged into one mesh (moves with lid group).
  const lidGeo = mergeParts([
    translatedBox(CRATE_W + 0.04, LID_T, CRATE_D + 0.04, 0, 0, 0),
    translatedBox(CRATE_W + 0.02, 0.014, 0.058, 0, LID_T / 2 + 0.007, -0.165),
    translatedBox(CRATE_W + 0.02, 0.014, 0.058, 0, LID_T / 2 + 0.007, 0.165)
  ])

  const plateGeo = new THREE.BoxGeometry(0.01, 0.115, 0.345)
  const labelGeo = new THREE.PlaneGeometry(0.32, 0.1)
  const sheetPlaneGeo = new THREE.PlaneGeometry(SHEET_W, SHEET_H)
  const shadowGeo = new THREE.PlaneGeometry(CRATE_W + 0.42, CRATE_D + 0.42)
  geometries.push(bodyGeo, linerGeo, trimGeo, lidGeo, plateGeo, labelGeo, sheetPlaneGeo, shadowGeo)

  // Shared materials across all crates.
  const bodyMaterial = low
    ? new THREE.MeshLambertMaterial({
        map: woodTexture,
        color: 0xffffff,
        emissiveIntensity: 0 // explicit: the body never glows, hover or not
      })
    : new THREE.MeshStandardMaterial({
        map: woodTexture,
        color: 0xffffff,
        roughness: 0.82,
        metalness: 0.04,
        emissiveIntensity: 0
      })
  const trimMaterial = low
    ? new THREE.MeshLambertMaterial({
        map: woodTexture,
        color: new THREE.Color(0.52, 0.48, 0.44)
      })
    : new THREE.MeshStandardMaterial({
        map: woodTexture,
        color: new THREE.Color(0.52, 0.48, 0.44),
        roughness: 0.9,
        metalness: 0.06
      })
  const lidMaterial = low
    ? new THREE.MeshLambertMaterial({
        map: woodTexture,
        color: new THREE.Color(0.82, 0.8, 0.78)
      })
    : new THREE.MeshStandardMaterial({
        map: woodTexture,
        color: new THREE.Color(0.82, 0.8, 0.78),
        roughness: 0.85,
        metalness: 0.04
      })
  const plateMaterial = low
    ? new THREE.MeshLambertMaterial({ color: 0x2a2620 })
    : new THREE.MeshStandardMaterial({
        color: 0x2a2620,
        roughness: 0.6,
        metalness: 0.45
      })
  // Dark interior liner seen from inside only (BackSide): depth + contrast
  // behind the pale sheet without needing another light.
  const linerMaterial = low
    ? new THREE.MeshLambertMaterial({ color: 0x1b130c, side: THREE.BackSide })
    : new THREE.MeshStandardMaterial({
        color: 0x1b130c,
        roughness: 0.96,
        metalness: 0,
        side: THREE.BackSide
      })
  // Unlit paper stock: the room lamp is bright enough to clip a lit white page
  // (washing out the ink at close range). Drawing the page on a matte Basic
  // material preserves the exact ink-to-paper contrast in both quality tiers.
  const sheetBackMaterial = new THREE.MeshBasicMaterial({
    color: 0xe0d2b8,
    toneMapped: false
  })
  const shadowMaterial = new THREE.MeshBasicMaterial({
    map: contactShadowTexture,
    transparent: true,
    depthWrite: false,
    opacity: 0.56,
    toneMapped: false
  })
  materials.push(
    bodyMaterial,
    trimMaterial,
    lidMaterial,
    plateMaterial,
    linerMaterial,
    sheetBackMaterial,
    shadowMaterial
  )

  for (let i = 0; i < count; i++) {
    const project = projects[i]
    if (!project) continue
    const z = runStart + i * pitch

    // One group per crate: the slide + hover lift move the whole crate
    // together (lid and sheet animate in local space beneath this group).
    const crateGroup = new THREE.Group()
    crateGroup.name = `archive-crate-${i}`
    // The crate group and every descendant animate at runtime — flag them
    // all dynamic so the stage's static matrix bake cannot freeze the slide,
    // lid, sheet or raycast matrices.
    crateGroup.userData.dynamic = true
    crateGroup.position.set(rowX, 0, z)
    group.add(crateGroup)

    // Hollow body — merged panels, open top, raycast target.
    const mesh = new THREE.Mesh(bodyGeo, bodyMaterial)
    mesh.castShadow = false // room-lamp cube shadows are pre-baked; blob below
    mesh.receiveShadow = true
    mesh.userData.boxIndex = i
    mesh.userData.dynamic = true
    crateGroup.add(mesh)

    // Dark interior liner — raycast target so aiming inside the open crate
    // still resolves the project.
    const liner = new THREE.Mesh(linerGeo, linerMaterial)
    liner.castShadow = false
    liner.receiveShadow = false
    liner.userData.boxIndex = i
    liner.userData.dynamic = true
    crateGroup.add(liner)

    // Corner posts merged into one trim mesh.
    const trim = new THREE.Mesh(trimGeo, trimMaterial)
    trim.castShadow = false
    trim.receiveShadow = true
    trim.userData.dynamic = true
    crateGroup.add(trim)

    // Overhanging lid (slab + battens) in its own animated group.
    const lidGroup = new THREE.Group()
    lidGroup.userData.dynamic = true
    lidGroup.position.set(0, LID_CLOSED_Y, 0)
    const lid = new THREE.Mesh(lidGeo, lidMaterial)
    lid.castShadow = false
    lid.receiveShadow = true
    lid.userData.boxIndex = i
    lid.userData.dynamic = true
    lidGroup.add(lid)
    crateGroup.add(lidGroup)
    pickTargets.push(lid)

    // Label plate on the doorway-facing (+x) side.
    const plate = new THREE.Mesh(plateGeo, plateMaterial)
    plate.position.set(CRATE_W / 2 - 0.002, CRATE_H * 0.55, 0)
    plate.castShadow = false
    plate.receiveShadow = true
    plate.userData.boxIndex = i
    plate.userData.dynamic = true
    crateGroup.add(plate)
    pickTargets.push(plate)

    const labelTexture = makeCrateLabelTexture(project.title, locale)
    textures.push(labelTexture)
    const labelMaterial = low
      ? new THREE.MeshLambertMaterial({
          color: 0xffffff,
          map: labelTexture,
          emissive: 0xffffff,
          emissiveMap: labelTexture,
          emissiveIntensity: LABEL_BASE
        })
      : new THREE.MeshStandardMaterial({
          color: 0xffffff,
          roughness: 0.75,
          metalness: 0.0,
          map: labelTexture,
          emissive: 0xffffff,
          emissiveMap: labelTexture,
          emissiveIntensity: LABEL_BASE
        })
    materials.push(labelMaterial)
    const label = new THREE.Mesh(labelGeo, labelMaterial)
    label.rotation.y = Math.PI / 2
    label.position.set(CRATE_W / 2 + 0.006, CRATE_H * 0.55, 0)
    label.castShadow = false
    label.receiveShadow = false
    label.userData.boxIndex = i
    label.userData.dynamic = true
    crateGroup.add(label)
    pickTargets.push(label)

    // In-world project dossier sheet (front mapped page + plain paper back).
    const sheetTexture = makeProjectSheetTexture(project, locale, low)
    textures.push(sheetTexture)
    const sheetFrontMaterial = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      map: sheetTexture,
      // Display the painted page stock/ink verbatim: ACES highlight roll-off
      // desaturates bright paper and softens the contrast at reading distance.
      toneMapped: false
    })
    materials.push(sheetFrontMaterial)

    const sheetRoot = new THREE.Group()
    sheetRoot.name = `archive-sheet-${i}`
    sheetRoot.userData.dynamic = true
    sheetRoot.rotation.y = Math.PI / 2 // page faces +x (toward the room)
    sheetRoot.visible = false
    const sheetTilt = new THREE.Group()
    sheetTilt.userData.dynamic = true
    sheetRoot.add(sheetTilt)

    const sheetFront = new THREE.Mesh(sheetPlaneGeo, sheetFrontMaterial)
    sheetFront.position.z = 0.0012
    sheetFront.castShadow = false
    sheetFront.receiveShadow = false
    sheetFront.userData.boxIndex = i
    sheetFront.userData.dynamic = true
    sheetTilt.add(sheetFront)
    pickTargets.push(sheetFront)

    const sheetBack = new THREE.Mesh(sheetPlaneGeo, sheetBackMaterial)
    sheetBack.rotation.y = Math.PI
    sheetBack.position.z = -0.0012
    sheetBack.castShadow = false
    sheetBack.receiveShadow = false
    sheetBack.userData.dynamic = true
    sheetTilt.add(sheetBack)
    crateGroup.add(sheetRoot)

    // Soft floor contact shadow follows the crate; compensated in y so it
    // stays on the floor while the crate lifts/slides.
    const shadow = new THREE.Mesh(shadowGeo, shadowMaterial)
    shadow.rotation.x = -Math.PI / 2
    shadow.position.set(0, 0.004, 0)
    shadow.castShadow = false
    shadow.receiveShadow = false
    shadow.userData.dynamic = true
    crateGroup.add(shadow)

    boxes.push({
      index: i,
      mesh,
      label,
      group: crateGroup,
      baseX: rowX,
      baseY: 0,
      baseZ: z,
      hover01: 0,
      open01: 0,
      lidGroup,
      sheetRoot,
      sheetTilt,
      shadow
    })
    pickTargets.push(mesh, liner)
  }

  let hovered: number | null = null
  let openIndex: number | null = null

  function setHovered(index: number | null): void {
    hovered = index
  }

  function setOpen(index: number | null): void {
    openIndex = index
  }

  function poseSheet(crate: RoomBoxCrate, open01: number): void {
    // Sheet stays small inside the cavity until it has cleared the rim (so
    // the oversize page never clips through the walls), then grows to full
    // reading size while it rises and leans back toward the viewer's eye.
    const s = smoothstep01(clamp01((open01 - 0.1) / 0.9))
    const grow = smoothstep01(clamp01((s - 0.36) / 0.64))
    const scale = SHEET_SCALE_START + (1 - SHEET_SCALE_START) * grow
    const tilt = SHEET_TILT_START + (SHEET_TILT_OPEN - SHEET_TILT_START) * s
    const centerY =
      SHEET_CENTER_Y_START + (SHEET_CENTER_Y_OPEN - SHEET_CENTER_Y_START) * easeOutCubic(s)
    // Keep the bottom edge anchored just inside the crate opening while the
    // top leans back toward the wall.
    const halfH = (SHEET_H * scale) / 2
    const centerX = SHEET_BOTTOM_ANCHOR_X - halfH * Math.sin(tilt)
    crate.sheetRoot.position.set(centerX, centerY, 0)
    crate.sheetRoot.scale.setScalar(scale)
    // The tilt group is rotated -x: top leans toward -x (wall side), normal
    // tilts up toward a standing viewer's eye.
    crate.sheetTilt.rotation.x = -tilt
    crate.sheetRoot.visible = open01 > 0.002
  }

  function poseLid(crate: RoomBoxCrate, open01: number): void {
    const t = smoothstep01(open01)
    // Lift in an arc so the slab clears the rim and corner posts, give it a
    // gentle mid-air tilt, then lay it flat on the floor beside the crate.
    const arc = Math.sin(Math.PI * t)
    crate.lidGroup.position.set(
      THREE.MathUtils.lerp(0, 0.02, t),
      THREE.MathUtils.lerp(LID_CLOSED_Y, LID_ASIDE_Y, t) + arc * 0.15,
      THREE.MathUtils.lerp(0, LID_ASIDE_Z, t)
    )
    crate.lidGroup.rotation.x = arc * 0.38
    crate.lidGroup.rotation.y = LID_ASIDE_YAW * smoothstep01(t)
  }

  function update(dt: number): boolean {
    let animating = false
    for (const crate of boxes) {
      // Hover feedback: damped lift + label glow.
      const hoverTarget = hovered === crate.index ? 1 : 0
      const hoverBefore = crate.hover01
      crate.hover01 = THREE.MathUtils.damp(crate.hover01, hoverTarget, 9, dt)
      if (Math.abs(crate.hover01 - hoverTarget) < 0.001) crate.hover01 = hoverTarget
      if (Math.abs(crate.hover01 - hoverBefore) > 1e-5) animating = true

      const labelMat = crate.label.material as
        | THREE.MeshStandardMaterial
        | THREE.MeshLambertMaterial
      labelMat.emissiveIntensity =
        LABEL_BASE + (LABEL_HOVER - LABEL_BASE) * crate.hover01

      // Open transition: slide forward, lid aside, dossier rises.
      const openTarget = openIndex === crate.index ? 1 : 0
      const openBefore = crate.open01
      if (crate.open01 !== openTarget) {
        crate.open01 = THREE.MathUtils.damp(crate.open01, openTarget, OPEN_RATE, dt)
        if (Math.abs(crate.open01 - openTarget) < 0.002) crate.open01 = openTarget
        if (crate.open01 !== openBefore) animating = true
      }

      const slideT = smoothstep01(crate.open01)
      // Lift a touch on hover, but keep the opened dossier/crate steady while
      // the visitor is reading.
      const hoverLift = HOVER_LIFT * crate.hover01 * (1 - slideT)
      crate.group.position.set(
        crate.baseX + OPEN_SLIDE * slideT,
        crate.baseY + hoverLift,
        crate.baseZ
      )
      // Contact shadow stays on the floor while the crate lifts.
      crate.shadow.position.y = 0.004 - (crate.group.position.y - crate.baseY)

      poseLid(crate, crate.open01)
      poseSheet(crate, crate.open01)
    }
    return animating
  }

  function warmup(renderer: THREE.WebGLRenderer): void {
    for (const texture of textures) renderer.initTexture(texture)
  }

  function dispose(): void {
    for (const g of geometries) g.dispose()
    for (const m of materials) m.dispose()
    for (const t of textures) t.dispose()
  }

  return { group, boxes, pickTargets, setHovered, setOpen, update, warmup, dispose }
}
