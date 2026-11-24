import * as THREE from 'three'
import { environmentConfig } from '~/config/three/environment.config'
import { windowItems, windowsLayoutConfig } from '~/config/content/windows.config'
import { computeWindowLayout, DOOR_BAND_THICKNESS, DOOR_HEIGHT, DOOR_WIDTH } from './windowLayout'
import { playDoorClose, playDoorOpen } from '~/utils/audio/sfx'

export interface HallDoorRig {
  group: THREE.Group
  update: (playerX: number, dt: number) => void
  /** True while the leaf is mid-swing (drives the room shadow re-bake). */
  readonly swingAnimating: boolean
  /** True while the door's target state is OPEN (swing may not have finished). */
  readonly openTarget: boolean
  /** True when the leaf fully blocks the doorway (closed and settled). */
  readonly sealed: boolean
  dispose: () => void
}

/** Damping rate of the door swing — snappy ~0.5s to 90°. */
const SWING_LAMBDA = 4.5
/**
 * Fully-open swing angle: EXACTLY 90°. Any further and the leaf re-enters
 * the doorway wall's volume past the hinge, clipping into the wall.
 */
const OPEN_ANGLE = -Math.PI / 2
/**
 * Door proximity trigger with a dead zone (hysteresis). OPEN_AT opens the
 * door as the player walks up (either side); CLOSE_AT shuts it once they
 * are clear of the swing arc. Between the two distances the previous state
 * is HELD — without the dead zone a player idling near the boundary flips
 * the open target every frame, which re-baked the room lamp's cube shadow
 * per frame (FPS plummet) and re-triggered the swing sounds.
 */
const OPEN_AT = 1.5
const CLOSE_AT = 2.0

/** Leaf thickness. */
const LEAF_T = 0.045

/**
 * Far-end doorway door — built from scratch entirely out of axis-aligned
 * boxes (≈40 boxes, ~500 triangles: cheap to render AND to shadow-map), but
 * with enough real door anatomy that it never reads as a plain box:
 * recessed panel fields inside proud stile/rail frames on BOTH faces,
 * a layered casing + stop profile on the frame, rose-and-knob hardware,
 * and a threshold plate. The frame is static; only the leaf rides a hinge
 * pivot. Proximity-driven from both sides; swinging plays a creak, shutting
 * plays a slam + latch snap (procedural WebAudio).
 */
export function createHallDoor(): HallDoorRig {
  const layout = computeWindowLayout(windowItems, windowsLayoutConfig)
  const group = new THREE.Group()
  group.name = 'hall-door'

  // The door lives in the west end wall's band, centered on hall2's width
  // (hall2 spans 4.0m northward from the shared north face plane).
  const doorCenterZ = layout.northWallFaceZ + environmentConfig.room.width / 2
  // Middle of the THIN doorway wall band (DOOR_BAND_THICKNESS, not the 0.2 m
  // room wall): its east face stays flush with the corridor's west end plane.
  const bandCenterX = layout.westEndX - DOOR_BAND_THICKNESS / 2

  const geometries: THREE.BufferGeometry[] = []
  const materials: THREE.Material[] = []
  const box = (w: number, h: number, d: number): THREE.BoxGeometry => {
    const g = new THREE.BoxGeometry(w, h, d)
    geometries.push(g)
    return g
  }
  const addBox = (
    geo: THREE.BoxGeometry,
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
  // Materials — dielectric wood family (this scene has no environment map:
  // metalness reads near-black, so everything stays ≤ 0.05). The leaf uses a
  // mid-tone slab, darker recessed fields and lighter stile/rail frames so
  // the panel seams read at any light level.
  // -------------------------------------------------------------------------
  // All wood surfaces are MATTE (roughness >= 0.8): the flashlight and room
  // lamp are strong point lights, and any glossier finish throws harsh
  // specular blobs across the panels.
  const slabMaterial = new THREE.MeshStandardMaterial({
    color: 0x2e261e,
    roughness: 0.84,
    metalness: 0.02
  })
  const fieldMaterial = new THREE.MeshStandardMaterial({
    color: 0x231c15,
    roughness: 0.88,
    metalness: 0.02
  })
  const stripMaterial = new THREE.MeshStandardMaterial({
    color: 0x46392c,
    roughness: 0.78,
    metalness: 0.03
  })
  const casingMaterial = new THREE.MeshLambertMaterial({ color: 0x242426 })
  // Aged brass hardware — metalness held low (no env map: full metal reads
  // black) with a warm tint carrying the brass look.
  const metalMaterial = new THREE.MeshStandardMaterial({
    color: 0x8a6f3f,
    roughness: 0.45,
    metalness: 0.3
  })
  materials.push(slabMaterial, fieldMaterial, stripMaterial, casingMaterial, metalMaterial)

  // -------------------------------------------------------------------------
  // Frame (static — never moves with the leaf): layered profile per side —
  // an outer casing proud of the hallway face and an inner stop strip proud
  // of the room face — plus a header casing and a threshold plate.
  // -------------------------------------------------------------------------
  const frame = new THREE.Group()
  frame.name = 'door-frame'
  group.add(frame)

  // Frame depth MATCHES the thin doorway wall band: the jamb/header liner
  // spans the band so no bare plaster reveal shows around the opening. The
  // liner is inset 2 mm per face so its end faces are never coplanar with the
  // wall's (z-fighting flicker at the doorway corners).
  const t = DOOR_BAND_THICKNESS
  const tInset = t - 0.004
  const jambGeo = box(tInset, DOOR_HEIGHT + 0.06, 0.035)
  const stopGeo = box(0.035, DOOR_HEIGHT, 0.03)
  const headerGeo = box(tInset, 0.035, DOOR_WIDTH + 0.27)
  const headerStopGeo = box(0.035, 0.03, DOOR_WIDTH + 0.06)
  const thresholdGeo = box(tInset, 0.02, DOOR_WIDTH)
  const frameTop = DOOR_HEIGHT + 0.05

  for (const side of [-1, 1]) {
    // Outer casing on the hallway (east) face
    addBox(
      jambGeo,
      casingMaterial,
      frame,
      bandCenterX,
      frameTop / 2,
      doorCenterZ + side * (DOOR_WIDTH / 2 + 0.0175)
    )
    // Inner stop strip on the room (west) face — seals the leaf-to-frame seam
    addBox(
      stopGeo,
      casingMaterial,
      frame,
      bandCenterX - 0.0325,
      DOOR_HEIGHT / 2,
      doorCenterZ + side * (DOOR_WIDTH / 2 + 0.015)
    )
  }
  addBox(headerGeo, casingMaterial, frame, bandCenterX, DOOR_HEIGHT + 0.0175, doorCenterZ)
  addBox(headerStopGeo, casingMaterial, frame, bandCenterX - 0.0325, DOOR_HEIGHT - 0.015, doorCenterZ)
  // Threshold plate — seals the under-leaf gap against the room lamp
  addBox(thresholdGeo, casingMaterial, frame, bandCenterX, 0.01, doorCenterZ, false)

  // -------------------------------------------------------------------------
  // Leaf (hinged): slab + two recessed panel fields per face, each inside a
  // proud stile/rail frame. The slab is the FIRST pivot child (spatial tests
  // read it) and casts shadows — the closed leaf is the room's light seal.
  // -------------------------------------------------------------------------
  const pivot = new THREE.Group()
  pivot.name = 'door-leaf-pivot'
  pivot.position.set(bandCenterX, 0, doorCenterZ - DOOR_WIDTH / 2)
  pivot.userData.dynamic = true // swings every frame — the static bake must skip it
  group.add(pivot)

  const leafH = DOOR_HEIGHT - 0.01 // 1cm under the header casing line
  const leafBottom = -0.01 // 1cm below the floor: seals the under-door gap
  const slabGeo = box(LEAF_T, leafH, DOOR_WIDTH)
  const slab = addBox(slabGeo, slabMaterial, pivot, 0, leafBottom + leafH / 2, DOOR_WIDTH / 2)
  void slab

  // Panel layout along the leaf: margins for stiles/rails, two fields split
  // by an intermediate rail.
  const fieldW = DOOR_WIDTH - 0.22
  const fieldZMid = DOOR_WIDTH / 2
  const lowerY0 = leafBottom + 0.16
  const lowerY1 = leafBottom + leafH * 0.46
  const upperY0 = leafBottom + leafH * 0.54
  const upperY1 = leafBottom + leafH - 0.14
  const faceX = LEAF_T / 2 // slab faces
  const PROUD_FRAME = 0.009 // stile/rail stand-off
  const stripLenPad = 0.1

  const panelFrameGeoTop = box(0.009, upperY1 - upperY0 + stripLenPad, fieldW + stripLenPad)
  const panelFrameGeoBottom = box(0.009, lowerY1 - lowerY0 + stripLenPad, fieldW + stripLenPad)
  const fieldGeoTop = box(0.006, upperY1 - upperY0, fieldW)
  const fieldGeoBottom = box(0.006, lowerY1 - lowerY0, fieldW)

  for (const side of [1, -1]) {
    // side = 1 → hallway face (+x), side = -1 → room face (-x)
    const face = side * faceX
    const frameX = face + side * (PROUD_FRAME / 2)
    const fieldX = face + side * 0.0008

    // Proud stile/rail frame (single box: the field sits inside its footprint)
    addBox(panelFrameGeoTop, stripMaterial, pivot, frameX, (upperY0 + upperY1) / 2, fieldZMid)
    addBox(panelFrameGeoBottom, stripMaterial, pivot, frameX, (lowerY0 + lowerY1) / 2, fieldZMid)
    // Recessed field — darker, sits flush inside the frame footprint
    addBox(fieldGeoTop, fieldMaterial, pivot, fieldX, (upperY0 + upperY1) / 2, fieldZMid, false)
    addBox(fieldGeoBottom, fieldMaterial, pivot, fieldX, (lowerY0 + lowerY1) / 2, fieldZMid, false)
  }

  // Hardware: vintage knob set on both faces — octagonal rosette, tapered
  // shank, collar and an egg-shaped brass knob, with a keyhole escutcheon
  // plate beneath it.
  const knobY = leafBottom + leafH * 0.46
  const knobZ = DOOR_WIDTH - 0.12
  const rosetteGeo = new THREE.CylinderGeometry(0.034, 0.038, 0.014, 8).rotateZ(Math.PI / 2)
  const shankGeo = new THREE.CylinderGeometry(0.011, 0.015, 0.022, 10).rotateZ(Math.PI / 2)
  const collarGeo = new THREE.CylinderGeometry(0.02, 0.025, 0.016, 12).rotateZ(Math.PI / 2)
  const knobGeo = new THREE.SphereGeometry(0.026, 12, 8)
  knobGeo.scale(1.3, 1, 1) // egg-shaped, pointing out of the door
  const keyholePlateGeo = box(0.01, 0.11, 0.042)
  const keyholeGeo = box(0.014, 0.048, 0.014)
  geometries.push(rosetteGeo, shankGeo, collarGeo, knobGeo, keyholePlateGeo, keyholeGeo)
  const keyholeMaterial = new THREE.MeshStandardMaterial({
    color: 0x0c0b09,
    roughness: 0.9,
    metalness: 0.0
  })
  materials.push(keyholeMaterial)

  for (const side of [1, -1]) {
    const face = side * faceX
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(geo, mat)
      mesh.position.set(x, y, z)
      mesh.castShadow = false
      mesh.receiveShadow = false
      pivot.add(mesh)
      return mesh
    }
    add(rosetteGeo, metalMaterial, face + side * 0.004, knobY, knobZ)
    add(shankGeo, metalMaterial, face + side * 0.018, knobY, knobZ)
    add(collarGeo, metalMaterial, face + side * 0.03, knobY, knobZ)
    add(knobGeo, metalMaterial, face + side * 0.044, knobY, knobZ)
    add(keyholePlateGeo, metalMaterial, face + side * 0.004, knobY - 0.11, knobZ)
    add(keyholeGeo, keyholeMaterial, face + side * 0.011, knobY - 0.11, knobZ)
  }

  let lastTarget: number | null = null
  let openTargetState = false
  let open01 = 0

  function update(playerX: number, dt: number): void {
    // Proximity from either side of the doorway wall (plane = band center),
    // with the dead zone held between OPEN_AT and CLOSE_AT.
    const dist = Math.abs(playerX - bandCenterX)
    if (dist <= OPEN_AT) openTargetState = true
    else if (dist >= CLOSE_AT) openTargetState = false
    const target = openTargetState ? 1 : 0
    if (target !== lastTarget) {
      // Sound fires on the state change, not while held open/shut.
      if (lastTarget !== null) {
        if (target === 1) playDoorOpen()
        else playDoorClose()
      }
      lastTarget = target
    }
    open01 = THREE.MathUtils.damp(open01, target, SWING_LAMBDA, dt)
    if (Math.abs(open01 - target) < 0.001) open01 = target
    pivot.rotation.y = OPEN_ANGLE * open01
  }

  function dispose(): void {
    for (const g of geometries) g.dispose()
    for (const m of materials) m.dispose()
  }

  return {
    group,
    update,
    get swingAnimating(): boolean {
      return Math.abs(open01 - (open01 < 0.5 ? 0 : 1)) > 0.001 && open01 > 0.001 && open01 < 0.999
    },
    get openTarget(): boolean {
      return openTargetState
    },
    get sealed(): boolean {
      // Fully blocking the frame: the remaining gap is a 2cm sliver — any
      // wider and the streaming unload would be visible through it.
      return !openTargetState && open01 <= 0.02
    },
    dispose
  }
}
