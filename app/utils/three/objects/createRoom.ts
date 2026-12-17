import * as THREE from 'three'
import { environmentConfig } from '~/config/three/environment.config'
import { windowItems, windowsLayoutConfig } from '~/config/content/windows.config'
import { computeWindowLayout, DOOR_BAND_THICKNESS, DOOR_HEIGHT, DOOR_WIDTH } from './windowLayout'
import type { CollisionBox } from '~/utils/three/collision'
import { playElectricalCrackle } from '~/utils/audio/sfx'

export interface RoomBuild {
  group: THREE.Group
  collisionBoxes: CollisionBox[]
  /**
   * Light gate, synced to the door: the lamp fades up while the door swings
   * open (from either side — the room is lit through the doorway) and fades
   * down in lockstep when the leaf starts closing, finishing behind the
   * sealed door. `doorSealed` = the leaf fully blocks the frame.
   */
  update: (playerX: number, dt: number, doorSealed: boolean) => void
  /** The gated ceiling lamp (exposed for spatial tests). */
  roomLamp: THREE.PointLight
  /** Player x threshold marking "inside the bright room" (light gate + streaming). */
  readonly roomEnterX: number
  /** Interior extents of the bright room (for props like the archive crates). */
  readonly bounds: { xWest: number; xEast: number; zMin: number; zMax: number }
  /**
   * Flags the lamp's cube shadow map for a re-bake on the next frame. The
   * shadow renders ONCE otherwise (autoUpdate off) — re-bake only while a
   * shadow caster in range actually moves (the door leaf swinging).
   */
  requestShadowUpdate: () => void
}

// Global texture cache — one GPU upload per source image, ever.
const textureLoader = new THREE.TextureLoader()
const textureCache = new Map<string, THREE.Texture>()

function getCachedTexture(path: string): THREE.Texture | null {
  if (typeof document === 'undefined') return null
  let texture = textureCache.get(path)
  if (!texture) {
    texture = textureLoader.load(path)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.wrapS = THREE.RepeatWrapping
    texture.wrapT = THREE.RepeatWrapping
    textureCache.set(path, texture)
  }
  return texture
}

/**
 * Drops the shared texture cache.
 *
 * `useThreeScene.dispose()` disposes every texture it finds in the scene graph,
 * but the cache kept holding those same (now disposed) references. On remount —
 * HMR in development, or any route change — `getCachedTexture` handed back a
 * disposed texture and the walls rendered black. Clearing on teardown forces a
 * fresh upload next time.
 */
export function clearTextureCache(): void {
  textureCache.clear()
}

/**
 * Bakes tiling factors directly into a geometry's UVs (uv * rep + offset).
 * Every mesh then shares ONE texture and ONE material — a handful of GPU
 * texture uploads for the whole room instead of one clone per mesh.
 */
function bakeUVs(
  geo: THREE.BufferGeometry,
  repU: number,
  repV: number,
  offU = 0,
  offV = 0
): void {
  const uv = geo.attributes.uv as THREE.BufferAttribute
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * repU + offU, uv.getY(i) * repV + offV)
  }
  uv.needsUpdate = true
}

export function createRoom(): RoomBuild {
  const cfg = environmentConfig.room
  const group = new THREE.Group()
  const texAspect = 2048 / 1280 // 1.6 (aspect ratio of ground/roof textures)

  // Window-gallery layout drives the second corridor's westward extension:
  // the more windows in the data config, the longer the corridor becomes.
  const windowLayout = computeWindowLayout(windowItems, windowsLayoutConfig)
  const hall2Length = windowLayout.corridorLength // 17.07m for the default 4 windows (+1/3)
  const hall2CenterX = -(2 + hall2Length / 2) // geometry center between x = -2 and the west wall

  // Streaming subgroups — declared early so every area's meshes route into
  // them at creation. The stage re-parents these into its section containers
  // and hide/shows them as the player moves between areas.
  const hall2WestGroup = new THREE.Group()
  hall2WestGroup.name = 'hall2-west'
  const brightRoomShell = new THREE.Group()
  brightRoomShell.name = 'bright-room-shell'
  group.add(hall2WestGroup, brightRoomShell)

  // -------------------------------------------------------------------------
  // 1. Floors (ground.jpeg) — one shared texture, UVs baked per mesh
  // -------------------------------------------------------------------------
  const floorTileLength = cfg.width / texAspect // 4.0 / 1.6 = 2.5m

  // Hall2's north wall is flush with the main corridor's painting wall, and
  // its south wall is pulled north so hall2 is 4.0m wide — matching the main
  // corridor exactly.
  const hall2NorthFaceZ = windowLayout.northWallFaceZ // -depth/2 — flush with painting wall
  const hall2SouthFaceZ = hall2NorthFaceZ + cfg.width // -5.3333 → 4.0m width
  const hall2WidthZ = hall2SouthFaceZ - hall2NorthFaceZ // 4.0m
  const hall2MidZ = (hall2NorthFaceZ + hall2SouthFaceZ) / 2 // -7.3333m

  const groundTexture = getCachedTexture('/textures/ground.jpeg')
  const floorMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: groundTexture,
    roughness: 0.94,
    metalness: 0.0
  })

  // Main Corridor Floor (4.0m wide, depth extended by one third)
  const floorGeo = new THREE.PlaneGeometry(cfg.width, cfg.depth)
  bakeUVs(floorGeo, 1.0, cfg.depth / floorTileLength)
  const floor = new THREE.Mesh(floorGeo, floorMaterial)
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true

  // Second Hallway Floor (width flush north → south, length window-driven)
  const hallway2FloorGeo = new THREE.PlaneGeometry(hall2WidthZ, hall2Length)
  bakeUVs(hallway2FloorGeo, hall2WidthZ / floorTileLength, hall2Length / floorTileLength)
  const hallway2Floor = new THREE.Mesh(hallway2FloorGeo, floorMaterial)
  hallway2Floor.rotation.x = -Math.PI / 2
  hallway2Floor.rotation.z = Math.PI / 2
  hallway2Floor.position.set(hall2CenterX, 0, hall2MidZ)
  hallway2Floor.receiveShadow = true
  hall2WestGroup.add(hallway2Floor)

  // Architectural Floor Transition Sill (Expansion Joint at the Hallway T-junction)
  // — spans the full (widened) mouth
  const floorSillMat = new THREE.MeshStandardMaterial({
    color: 0x181a1d,
    roughness: 0.45,
    metalness: 0.85
  })
  const floorSill = new THREE.Mesh(new THREE.PlaneGeometry(0.08, hall2WidthZ), floorSillMat)
  floorSill.rotation.x = -Math.PI / 2
  floorSill.position.set(-cfg.width / 2, 0.001, hall2MidZ)
  floorSill.receiveShadow = true

  // -------------------------------------------------------------------------
  // 2. Ceilings (roof.jpeg) - Suspended T-Bar Acoustic Grid Ceiling
  // 50cm x 50cm modular tiles; 2.0m per texture unit (4x4 panel grid).
  // One shared texture, UVs baked per mesh.
  // -------------------------------------------------------------------------
  const ceilingGridUnitMeters = 2.0
  const roofTexture = getCachedTexture('/textures/roof.jpeg')
  const ceilingMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: roofTexture,
    roughness: 0.95,
    metalness: 0.0
  })

  // Main corridor ceiling
  const ceilingGeo = new THREE.PlaneGeometry(cfg.width, cfg.depth)
  bakeUVs(ceilingGeo, cfg.width / ceilingGridUnitMeters, cfg.depth / ceilingGridUnitMeters)
  const ceiling = new THREE.Mesh(ceilingGeo, ceilingMaterial)
  ceiling.rotation.x = Math.PI / 2
  ceiling.position.y = cfg.height
  ceiling.receiveShadow = true

  // Second hallway ceiling (flush north → south, length window-driven)
  const hallway2CeilingGeo = new THREE.PlaneGeometry(hall2WidthZ, hall2Length)
  bakeUVs(
    hallway2CeilingGeo,
    hall2WidthZ / ceilingGridUnitMeters,
    hall2Length / ceilingGridUnitMeters
  )
  const hallway2Ceiling = new THREE.Mesh(hallway2CeilingGeo, ceilingMaterial)
  hallway2Ceiling.rotation.x = Math.PI / 2
  hallway2Ceiling.rotation.z = Math.PI / 2
  hallway2Ceiling.position.set(hall2CenterX, cfg.height, hall2MidZ)
  hallway2Ceiling.receiveShadow = true
  hall2WestGroup.add(hallway2Ceiling)

  // Architectural Ceiling Structural Beam at the Hallway T-junction — spans
  // the full (widened) mouth
  const ceilingBeamMat = new THREE.MeshStandardMaterial({
    color: 0x16181b,
    roughness: 0.5,
    metalness: 0.8
  })
  const ceilingBeam = new THREE.Mesh(new THREE.PlaneGeometry(0.12, hall2WidthZ), ceilingBeamMat)
  ceilingBeam.rotation.x = Math.PI / 2
  ceilingBeam.position.set(-cfg.width / 2, cfg.height - 0.001, hall2MidZ)
  ceilingBeam.receiveShadow = true

  // -------------------------------------------------------------------------
  // 3. Walls (wall.jpeg) — one shared texture + one shared material.
  // Every wall bakes its own integer tiling into its geometry UVs:
  // exactly 3 complete tiles vertically, integer tiles along the length.
  // -------------------------------------------------------------------------
  const wallTilesY = 3
  const tileHeight = cfg.height / wallTilesY // ~1.0667m per tile

  const wallTexture = getCachedTexture('/textures/wall.jpeg')
  const wallMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: wallTexture,
    roughness: 0.98,
    metalness: 0.0
  })

  const t = cfg.wallThickness
  const hall2NorthWallZ = hall2NorthFaceZ - t / 2 // wall box center (behind the flush face)

  // `hall2NorthFaceZ` (declared with the floors) is the flush plane shared
  // with the painting wall — hall2's north wall boxes center just behind it.

  // Main corridor left wall: south segment only (hall2 opening → spawn wall).
  // Hall2's south wall sits at hall2SouthFaceZ, so this wall seals from there
  // east to the spawn wall.
  const hall2OpeningSouthZ = hall2SouthFaceZ
  const leftWallSouthLength = cfg.depth / 2 - hall2OpeningSouthZ
  const leftWallSouthZ = (hall2OpeningSouthZ + cfg.depth / 2) / 2
  // North end plane of the left wall segment — flush with hall2's south wall
  // face so the two read as one continuous plane (no jamb protrusion).
  const leftWallNorthEndZ = leftWallSouthZ - leftWallSouthLength / 2

  // Second hallway north wall segmentation around the window zone.
  // The east segment MERGES with the main corridor's painting wall into one
  // continuous 7.6m run (x ∈ [-5.4, 2.2]) — no seam at the old junction.
  const northWallWestEdgeX = windowLayout.zoneStartX // -9.76 — east segment's west edge
  const northEastSegW = 2.2 - northWallWestEdgeX // merged run: zone start → main corridor east edge
  const northEastSegX = (northWallWestEdgeX + 2.2) / 2
  // Ends flush at the doorway wall's EAST face — the doorway jambs own the
  // corner band themselves; letting this wall continue into their volume
  // would put two coplanar west-facing faces at the same plane (visible
  // z-fighting from inside the bright room — reads as light flickering at
  // the hallway corners).
  const northWestSegW = windowLayout.zoneEndX - windowLayout.westEndX
  const northWestSegX = (windowLayout.zoneEndX + (windowLayout.westEndX - t)) / 2

  // Far-end doorway into the bright room — centered on hall2's width.
  const doorCenterZ = hall2MidZ
  const doorNorthSegZ = doorCenterZ - DOOR_WIDTH / 2
  const doorSouthSegZ = doorCenterZ + DOOR_WIDTH / 2

  // Under-door void seal. The bright room's floor streams out with its
  // section, so through an ajar door the corridor sight line used to drop
  // into empty black behind the threshold. A static dark plate (hidden under
  // the room floor whenever the room IS loaded) closes that view, plus a
  // sub-floor backer for steep below-floor angles. Both live in the CORE
  // group — they must survive the room section unloading.
  const doorSealMat = new THREE.MeshBasicMaterial({ color: 0x06050a })
  // Geometry-rotated (not mesh-rotated) so scene-graph probes that identify
  // "the floor" by mesh.rotation.x keep finding the real floor.
  const doorSealGeo = new THREE.PlaneGeometry(1.2, DOOR_WIDTH + 0.4).rotateX(-Math.PI / 2)
  const doorSeal = new THREE.Mesh(doorSealGeo, doorSealMat)
  doorSeal.name = 'doorway-void-seal'
  // Covers the whole wall band plus 0.85 m into the room and 0.35 m into the
  // hallway, 1.5 mm BELOW floor level so both loaded floors hide it.
  doorSeal.position.set(windowLayout.westEndX - t / 2 - 0.25, -0.0015, doorCenterZ)
  group.add(doorSeal)
  const doorBackerGeo = new THREE.PlaneGeometry(DOOR_WIDTH + 0.2, 0.6).rotateY(Math.PI / 2)
  const doorBacker = new THREE.Mesh(doorBackerGeo, doorSealMat)
  doorBacker.name = 'doorway-void-backer'
  doorBacker.position.set(windowLayout.westEndX - t - 0.002, -0.3005, doorCenterZ)
  group.add(doorBacker)

  // Bright room extents (defined here so the doorway wall can span the room's
  // FULL width — the room is wider than hall2, and a hall-width end wall
  // would leave open void strips at both room corners).
  const roomDepth = 7.0 // along x, behind the west end wall
  const roomWidth = 6.0 // along z, centered on the doorway
  const roomXEast = windowLayout.westEndX - t // the end wall's west face
  const roomXWest = roomXEast - roomDepth
  const roomXMid = (roomXWest + roomXEast) / 2
  const roomZMin = doorCenterZ - roomWidth / 2
  const roomZMax = doorCenterZ + roomWidth / 2
  const roomZMid = (roomZMin + roomZMax) / 2

  const wallDefs: Array<{
    w: number
    h: number
    d: number
    x: number
    y: number
    z: number
    exact?: boolean
    cast?: boolean
    /** Streaming section: meshes+collision tagged for hide/show cycles. */
    section?: 'hall2' | 'room'
  }> = [
    // Main Corridor Far End (North) Wall — MERGED with the hall2 arrow wall:
    // one continuous flush run from the window zone to the main corridor's
    // east edge (x ∈ [-5.4, 2.2]) — no seam, no junction gap.
    { w: northEastSegW, h: cfg.height, d: t, x: northEastSegX, y: cfg.height / 2, z: hall2NorthWallZ },
    // Main Corridor Spawn (South) Wall
    { w: cfg.width + t * 2, h: cfg.height, d: t, x: 0, y: cfg.height / 2, z: cfg.depth / 2 + t / 2 },
    // Main Corridor Right Wall (extended by one third)
    { w: t, h: cfg.height, d: cfg.depth, x: cfg.width / 2 + t / 2, y: cfg.height / 2, z: 0 },
    // Main Corridor Left Wall — south segment (hall2 opening → spawn wall).
    // Its north end sits flush with hall2's south wall face plane (the two
    // faces meet edge-to-edge, forming one continuous plane — no protruding
    // jamb); the end face carries a correct-scale wallpaper patch.
    { w: t, h: cfg.height, d: leftWallSouthLength, x: -cfg.width / 2 - t / 2, y: cfg.height / 2, z: leftWallSouthZ },

    // Second Hallway North Wall — West textured segment (between window zone
    // and west wall) — streams with the hall2 section.
    { w: northWestSegW, h: cfg.height, d: t, x: northWestSegX, y: cfg.height / 2, z: hall2NorthWallZ, section: 'hall2' },
    // Second Hallway West End Wall — split around the doorway into the bright
    // room: two full-height jambs flank the 1.0m opening. The jambs span the
    // ROOM's full width (the room is wider than hall2 — a hall-width end wall
    // would leave open void strips at the room's corners). The header above
    // the door is a separate collision-free mesh (collision boxes are 2D and
    // would otherwise block the walkable doorway). The jambs bake EXACT
    // fractional tile repeats (their lengths aren't tile-tuned) and extend
    // 5cm past floor/ceiling so the room lamp's shadow cannot seep under or
    // over them at the contact lines.
    //
    // THIN BAND: the doorway wall is DOOR_BAND_THICKNESS (0.125 m) — the door
    // frame's depth — not the 0.2 m room wall. Its EAST face stays flush with
    // the corridor's west end plane; the room's north/south walls extend east
    // to meet its west face.
    {
      w: DOOR_BAND_THICKNESS,
      h: cfg.height + 0.1,
      d: doorNorthSegZ - (roomZMin - t),
      x: windowLayout.westEndX - DOOR_BAND_THICKNESS / 2,
      y: cfg.height / 2 - 0.05,
      z: (roomZMin - t + doorNorthSegZ) / 2,
      exact: true,
      cast: true
    },
    {
      w: DOOR_BAND_THICKNESS,
      h: cfg.height + 0.1,
      d: roomZMax + t - doorSouthSegZ,
      x: windowLayout.westEndX - DOOR_BAND_THICKNESS / 2,
      y: cfg.height / 2 - 0.05,
      z: (doorSouthSegZ + roomZMax + t) / 2,
      exact: true,
      cast: true
    },
    // Second Hallway South Wall (full window-driven length, extended by one third).
    // The box centers OUTSIDE the face plane (south of it) so hall2 keeps its
    // configured 4.0m clear width and the west end wall's corner overhangs seal
    // flush against it. Its east end tucks INTO the main left wall's volume
    // (end face buried, edge-to-edge with the left wall's flush north end);
    // its west end sits flush against the west end wall.
    { w: hall2Length - 0.2, h: cfg.height, d: t, x: hall2CenterX - 0.1, y: cfg.height / 2, z: hall2SouthFaceZ + t / 2, section: 'hall2' }
  ]

  const collisionBoxes: CollisionBox[] = []
  const wallMeshes: THREE.Mesh[] = []

  for (const def of wallDefs) {
    const wallLength = def.w > def.d ? def.w : def.d
    const geo = new THREE.BoxGeometry(def.w, def.h, def.d)
    // `exact` walls bake fractional repeats at true physical scale (doorway
    // jambs); the rest use the integer-tile convention the room was tuned to.
    bakeUVs(
      geo,
      def.exact ? wallLength / tileHeight : Math.max(1, Math.round(wallLength / tileHeight)),
      wallTilesY
    )
    const wall = new THREE.Mesh(geo, wallMaterial)
    wall.position.set(def.x, def.y, def.z)
    // `cast` walls (doorway jambs) shadow-block the room lamp at the boundary.
    wall.castShadow = def.cast === true
    wall.receiveShadow = true
    ;(def.section === 'hall2' ? hall2WestGroup : group).add(wall)
    wallMeshes.push(wall)

    collisionBoxes.push({
      minX: def.x - def.w / 2,
      maxX: def.x + def.w / 2,
      minZ: def.z - def.d / 2,
      maxZ: def.z + def.d / 2,
      section: def.section
    })
  }

  // The wall-end face at the hall2 mouth's south jamb carries a squashed
  // multi-tile UV bake (14 tiles compressed onto a 0.2m edge — the ribbed
  // stripe). Re-map it to a correct-scale slice of the same wallpaper: a
  // 0.2m-wide window (t / tileHeight texture units) with the full 3-tile
  // vertical run, so its block rows line up with the adjoining main face.
  function patchFaceUVs(geo: THREE.BoxGeometry, faceStart: number): void {
    const uv = geo.attributes.uv as THREE.BufferAttribute
    const du = t / tileHeight
    uv.setXY(faceStart, 0, wallTilesY)
    uv.setXY(faceStart + 1, du, wallTilesY)
    uv.setXY(faceStart + 2, 0, 0)
    uv.setXY(faceStart + 3, du, 0)
    uv.needsUpdate = true
  }
  // main left wall (def 3): north end face = nz face (verts 20-23)
  const leftWallMesh = wallMeshes[3]
  if (leftWallMesh) patchFaceUVs(leftWallMesh.geometry as THREE.BoxGeometry, 20)

  // Door header above the doorway — collision-free (collision boxes are 2D
  // and would block the walkable doorway); UVs baked at physical scale for
  // its 1.0 × 1.1 face. Extends 5cm above the ceiling to seal the lamp.
  // The header's BOTTOM edge must sit exactly at the opening top (2.1m): a
  // down-shifted header would overlap the leaf's top 3cm and the swinging
  // door would clip through it. It seals at the ceiling by extending UP.
  const headerGeo = new THREE.BoxGeometry(DOOR_BAND_THICKNESS, cfg.height - DOOR_HEIGHT + 0.1, DOOR_WIDTH)
  bakeUVs(headerGeo, DOOR_WIDTH / tileHeight, (cfg.height - DOOR_HEIGHT) / tileHeight)
  const header = new THREE.Mesh(headerGeo, wallMaterial)
  header.position.set(
    windowLayout.westEndX - DOOR_BAND_THICKNESS / 2,
    DOOR_HEIGHT + (cfg.height - DOOR_HEIGHT + 0.1) / 2,
    doorCenterZ
  )
  header.receiveShadow = true
  header.castShadow = true // doorway shadow boundary
  // Marks this as a partial wall band (above the doorway): the grounding
  // test's floor→ceiling 3-tile assertion can't apply to it.
  header.userData.wallBand = true
  group.add(header)

  // -------------------------------------------------------------------------
  // 3c. Bright room beyond the far doorway. SAME shell textures as the
  // hallways (wall.jpeg / ground.jpeg / roof.jpeg) — brightness comes from
  // the lighting, not different materials. The ceiling lamp CASTS SHADOWS:
  // point lights pass straight through geometry unless something casts, and
  // without that the room light bleeds through every wall edge into the
  // hallway. The shell walls (extending 5cm past floor/ceiling so the lamp's
  // shadow cannot seep along the contact lines) + the doorway jambs/header
  // form the shadow boundary.
  // -------------------------------------------------------------------------
  // East face where the THIN doorway band begins (its west face). The room's
  // north/south walls must reach it — the band no longer fills the old 0.2 m
  // wall depth.
  const roomEastFaceX = windowLayout.westEndX - DOOR_BAND_THICKNESS
  const roomWallDefs = [
    {
      // West wall — spans the room's width; ends at roomXEast where the
      // doorway wall's jambs take over the corner (no coplanar overlap).
      w: t,
      h: cfg.height + 0.1,
      d: roomWidth + t * 2,
      x: roomXWest - t / 2,
      y: cfg.height / 2 - 0.05,
      z: roomZMid
    },
    {
      // North wall — runs 2 mm INTO the thin doorway band (overlap, not a
      // coplanar butt joint — the band was thinned from 0.2 m, and its west
      // face is now at roomEastFaceX).
      w: roomEastFaceX + 0.002 - (roomXWest - t),
      h: cfg.height + 0.1,
      d: t,
      x: (roomXWest - t + roomEastFaceX + 0.002) / 2,
      y: cfg.height / 2 - 0.05,
      z: roomZMin - t / 2
    },
    {
      // South wall — same east end as the north wall.
      w: roomEastFaceX + 0.002 - (roomXWest - t),
      h: cfg.height + 0.1,
      d: t,
      x: (roomXWest - t + roomEastFaceX + 0.002) / 2,
      y: cfg.height / 2 - 0.05,
      z: roomZMax + t / 2
    }
  ]
  for (const def of roomWallDefs) {
    const geo = new THREE.BoxGeometry(def.w, def.h, def.d)
    // Exact-scale wallpaper bake (the room's lengths aren't tile-tuned).
    bakeUVs(geo, Math.max(def.w, def.d) / tileHeight, wallTilesY)
    const wall = new THREE.Mesh(geo, wallMaterial)
    wall.position.set(def.x, def.y, def.z)
    wall.castShadow = true // shadow boundary: keeps the lamp inside the room
    wall.receiveShadow = true
    brightRoomShell.add(wall)
    collisionBoxes.push({
      minX: def.x - def.w / 2,
      maxX: def.x + def.w / 2,
      minZ: def.z - def.d / 2,
      maxZ: def.z + def.d / 2,
      section: 'room'
    })
  }

  // Floor + ceiling share the hallway materials, UVs baked like their
  // hallway counterparts (ground.jpeg planks / T-bar acoustic grid).
  const roomFloorGeo = new THREE.PlaneGeometry(roomDepth + t * 2, roomWidth + t * 2)
  bakeUVs(
    roomFloorGeo,
    (roomDepth + t * 2) / floorTileLength,
    (roomWidth + t * 2) / floorTileLength
  )
  const roomFloor = new THREE.Mesh(roomFloorGeo, floorMaterial)
  roomFloor.name = 'bright-room-floor'
  roomFloor.rotation.x = -Math.PI / 2
  roomFloor.position.set(roomXMid, 0, roomZMid)
  roomFloor.receiveShadow = true
  brightRoomShell.add(roomFloor)

  const roomCeilingGeo = new THREE.PlaneGeometry(roomDepth + t * 2, roomWidth + t * 2)
  bakeUVs(
    roomCeilingGeo,
    (roomDepth + t * 2) / ceilingGridUnitMeters,
    (roomWidth + t * 2) / ceilingGridUnitMeters
  )
  const roomCeiling = new THREE.Mesh(roomCeilingGeo, ceilingMaterial)
  roomCeiling.name = 'bright-room-ceiling'
  roomCeiling.rotation.x = Math.PI / 2
  roomCeiling.position.set(roomXMid, cfg.height, roomZMid)
  brightRoomShell.add(roomCeiling)

  // Emissive ceiling panel (gentle bloom source, matched to the warm bulb
  // family) + one shadow-casting ceiling flood. Exactly one point light: the
  // per-fragment light budget is deliberate (see light-budget.test).
  const panelMat = new THREE.MeshStandardMaterial({
    color: 0xfff1dd,
    emissive: 0xffd9a3,
    emissiveIntensity: 0 // fades up with the lamp once the player enters
  })
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.2), panelMat)
  panel.rotation.x = Math.PI / 2 // face down
  panel.position.set(roomXMid, cfg.height - 0.02, roomZMid)
  brightRoomShell.add(panel)

  const roomLamp = new THREE.PointLight(0xffc98a, 0, 14, 2)
  roomLamp.position.set(roomXMid, cfg.height - 0.35, roomZMid)
  // The shadow map IS the light containment: it stops the lamp at the room's
  // walls so no light leaks into the hallway through edges or corners.
  roomLamp.castShadow = true
  roomLamp.shadow.mapSize.set(512, 512)
  roomLamp.shadow.camera.near = 0.3
  // far 8, not 14: the room's far corner sits ~5.4m from the lamp, so every
  // wall/leaf/crate that must cast for containment is inside 8m. The old 14
  // pulled ~6m of corridor geometry BEHIND the doorway wall into all six cube
  // passes — pure waste on every re-bake (the door-approach FPS drop).
  roomLamp.shadow.camera.far = 8
  roomLamp.shadow.normalBias = 0.02
  roomLamp.shadow.bias = -0.0002
  roomLamp.shadow.camera.updateProjectionMatrix()
  // PERF: a point-light shadow is a CUBE map — re-rendering it every frame
  // costs six depth passes of everything in range, from anywhere in the map.
  // The lamp is static and its only moving caster is the door leaf, so the
  // shadow bakes ONCE and re-bakes on demand (requestShadowUpdate, driven by
  // the door swing).
  roomLamp.shadow.autoUpdate = false
  roomLamp.shadow.needsUpdate = true
  group.add(roomLamp)

  const ROOM_LAMP_INTENSITY = 34
  const PANEL_EMISSIVE = 1.5
  const ENTER_X = roomEastFaceX - 0.4 // "entered" = 0.4m inside the doorway face
  let lit01 = 0
  // Aging-fixture flicker state: a smoothed random walk (mostly steady,
  // occasional dips), applied on top of the door gate below.
  let flicker = 1
  let flickerTarget = 1
  let flickerTimer = 0
  function updateLights(playerX: number, dt: number, doorSealed: boolean): void {
    // The light RIDES THE DOOR: on while the leaf is open or swinging (the
    // room reads as lit through the doorway from either side), fading down
    // in lockstep with the closing swing and staying off behind the sealed
    // leaf. The player standing inside keeps it on regardless.
    const target = playerX < ENTER_X || !doorSealed ? 1 : 0
    // Fade rate matches the door swing (4.5) on the way UP, so light and leaf
    // stay in lockstep at the doorway. On the way DOWN it must be FASTER: the
    // sealed leaf still leaves a 2 cm sliver, and the old swing-rate tail kept
    // a wash of lamp light leaking into the dark corridor for ~1 s after the
    // door visibly shut — the "door closes but everything stays lit" artefact.
    const rate = target === 0 ? 16 : 4.5
    lit01 = THREE.MathUtils.damp(lit01, target, rate, dt)
    if (target === 0 && lit01 < 0.02) lit01 = 0
    if (Math.abs(lit01 - target) < 0.001) lit01 = target
    // Random flicker atop the gate: mostly steady warm light with
    // occasional dips; a dip usually crackles electrically. Only while
    // lit — a sealed dark room stays dark and silent.
    flickerTimer -= dt
    if (flickerTimer <= 0) {
      flickerTimer = 0.06 + Math.random() * 0.14
      const dip = Math.random() < 0.14
      flickerTarget = dip ? 0.5 + Math.random() * 0.3 : 0.93 + Math.random() * 0.07
      if (dip && lit01 > 0.5 && Math.random() < 0.6) playElectricalCrackle()
    }
    flicker = THREE.MathUtils.damp(flicker, flickerTarget, 16, dt)
    roomLamp.intensity = ROOM_LAMP_INTENSITY * lit01 * flicker
    panelMat.emissiveIntensity = PANEL_EMISSIVE * lit01 * flicker
  }

  // -------------------------------------------------------------------------
  // 4. Architectural Plaster Baseboard & Crown Molding (Bottom & Top Perimeter Trims)
  // Matte plaster (0x242426) strips along the floor and ceiling perimeters,
  // vertical divider strips, and the hallway window zone wall segments.
  // castShadow = false on all flush moldings (perf).
  // -------------------------------------------------------------------------
  const skirtingGroup = new THREE.Group()
  skirtingGroup.name = 'skirting'

  const skirtingMat = new THREE.MeshLambertMaterial({
    color: 0x242426
  })

  // -------------------------------------------------------------------------
  // 3b. Second Hallway Window Zone Wall Segments (wallpapered)
  // Sill band, lintel band, and full-height piers around the window openings,
  // all sharing the wall material with UVs baked at physical scale.
  // Nested in a subgroup — band UVs are offset-cropped slices that the
  // full-wall tiling test cannot express.
  // -------------------------------------------------------------------------
  const hall2WindowWallGroup = new THREE.Group()
  hall2WindowWallGroup.name = 'hall2-window-walls'
  hall2WestGroup.add(hall2WindowWallGroup)

  const northWallZ = hall2NorthWallZ
  const zoneLen = windowLayout.zoneStartX - windowLayout.zoneEndX
  const zoneMidX = (windowLayout.zoneStartX + windowLayout.zoneEndX) / 2
  const edgePierW = (windowsLayoutConfig.pitch - windowsLayoutConfig.windowWidth) / 2
  const internalPierW = windowsLayoutConfig.pitch - windowsLayoutConfig.windowWidth

  // Continuous sill band (floor → sill height) — also the zone's collision footprint
  const sillGeo = new THREE.BoxGeometry(zoneLen, windowLayout.sillY, t)
  bakeUVs(
    sillGeo,
    zoneLen / tileHeight,
    windowLayout.sillY / tileHeight,
    0,
    0
  )
  const sillBand = new THREE.Mesh(sillGeo, wallMaterial)
  sillBand.position.set(zoneMidX, windowLayout.sillY / 2, northWallZ)
  sillBand.receiveShadow = true
  hall2WindowWallGroup.add(sillBand)

  // Continuous lintel band (head height → ceiling)
  const lintelGeo = new THREE.BoxGeometry(zoneLen, cfg.height - windowLayout.headY, t)
  bakeUVs(
    lintelGeo,
    zoneLen / tileHeight,
    (cfg.height - windowLayout.headY) / tileHeight,
    0,
    windowLayout.headY / tileHeight
  )
  const lintelBand = new THREE.Mesh(lintelGeo, wallMaterial)
  lintelBand.position.set(zoneMidX, (cfg.height + windowLayout.headY) / 2, northWallZ)
  lintelBand.receiveShadow = true
  hall2WindowWallGroup.add(lintelBand)

  // Full-height piers: east edge, between each pair of windows, west edge
  const zonePiers: Array<{ x: number; w: number }> = [
    { x: windowLayout.zoneStartX - edgePierW / 2, w: edgePierW }
  ]
  for (let i = 0; i < windowLayout.count - 1; i++) {
    const pierLeft = windowLayout.windowCentersX[i]
    const pierRight = windowLayout.windowCentersX[i + 1]
    if (pierLeft === undefined || pierRight === undefined) continue
    zonePiers.push({
      x: (pierLeft + pierRight) / 2,
      w: internalPierW
    })
  }
  if (windowLayout.count > 0) {
    zonePiers.push({ x: windowLayout.zoneEndX + edgePierW / 2, w: edgePierW })
  }
  for (const pier of zonePiers) {
    const pierGeo = new THREE.BoxGeometry(pier.w, cfg.height, t)
    bakeUVs(pierGeo, pier.w / tileHeight, wallTilesY)
    const pierMesh = new THREE.Mesh(pierGeo, wallMaterial)
    pierMesh.position.set(pier.x, cfg.height / 2, northWallZ)
    pierMesh.receiveShadow = true
    hall2WindowWallGroup.add(pierMesh)
  }

  // One collision strip spans the whole zone at the player's movement level
  collisionBoxes.push({
    minX: windowLayout.zoneEndX,
    maxX: windowLayout.zoneStartX,
    minZ: hall2NorthFaceZ - t,
    maxZ: hall2NorthFaceZ,
    section: 'hall2'
  })

  const ceilingY = cfg.height - 0.06 // 3.14m

  // North perimeter trim spans the full extended corridor
  const northTrimW = 2.0 - windowLayout.westEndX
  const northTrimX = (windowLayout.westEndX + 2.0) / 2
  // Trim z: proud of the flush north face
  const northTrimZ = hall2NorthFaceZ + 0.01

  const skirtingDefs: Array<{ w: number; h: number; d: number; x: number; y: number; z: number }> = [
    // --- (A) Horizontal Floor Baseboard Molding (y = 0.06m, h = 0.12m, d = 0.02m) ---
    { w: northTrimW, h: 0.12, d: 0.02, x: northTrimX, y: 0.06, z: northTrimZ },
    // West end wall baseboard — split around the doorway (two runs flanking
    // the 1.0m opening), each ending flush at its wall segment.
    { w: 0.02, h: 0.12, d: doorNorthSegZ - hall2NorthFaceZ, x: windowLayout.westEndX + 0.01, y: 0.06, z: (hall2NorthFaceZ + doorNorthSegZ) / 2 },
    { w: 0.02, h: 0.12, d: hall2SouthFaceZ - doorSouthSegZ, x: windowLayout.westEndX + 0.01, y: 0.06, z: (doorSouthSegZ + hall2SouthFaceZ) / 2 },
    { w: hall2Length - 0.2, h: 0.12, d: 0.02, x: hall2CenterX - 0.1, y: 0.06, z: hall2SouthFaceZ - 0.01 },
    // Main corridor left wall — south segment (hall2 opening → spawn wall),
    // baseboard ending flush at the wall's north end; the jamb caps below
    // wrap the trim line around the corner onto hall2's wall plane.
    { w: 0.02, h: 0.12, d: leftWallSouthLength, x: -1.99, y: 0.06, z: leftWallSouthZ },
    { w: 4.0, h: 0.12, d: 0.02, x: 0.0, y: 0.06, z: cfg.depth / 2 - 0.01 },
    { w: 0.02, h: 0.12, d: cfg.depth, x: 1.99, y: 0.06, z: 0.0 },
    // --- (A2) Bright room baseboard — all four interior faces (the doorway
    // wall's runs split around the opening). The doorway wall face is
    // roomEastFaceX (the THIN band's west face), not the old roomXEast.
    { w: 0.02, h: 0.12, d: roomWidth, x: roomXWest + 0.01, y: 0.06, z: roomZMid },
    { w: roomEastFaceX - roomXWest, h: 0.12, d: 0.02, x: (roomXWest + roomEastFaceX) / 2, y: 0.06, z: roomZMin + 0.01 },
    { w: roomEastFaceX - roomXWest, h: 0.12, d: 0.02, x: (roomXWest + roomEastFaceX) / 2, y: 0.06, z: roomZMax - 0.01 },
    { w: 0.02, h: 0.12, d: doorNorthSegZ - roomZMin, x: roomEastFaceX - 0.01, y: 0.06, z: (roomZMin + doorNorthSegZ) / 2 },
    { w: 0.02, h: 0.12, d: roomZMax - doorSouthSegZ, x: roomEastFaceX - 0.01, y: 0.06, z: (doorSouthSegZ + roomZMax) / 2 },

    // --- (B) Horizontal Ceiling Crown Molding Strips (y = 3.14m, h = 0.12m, d = 0.02m) ---
    { w: northTrimW, h: 0.12, d: 0.02, x: northTrimX, y: ceilingY, z: northTrimZ },
    { w: 0.02, h: 0.12, d: hall2WidthZ, x: windowLayout.westEndX + 0.01, y: ceilingY, z: hall2MidZ },
    // Bright room crown — west, north and south interior faces.
    { w: 0.02, h: 0.12, d: roomWidth, x: roomXWest + 0.01, y: ceilingY, z: roomZMid },
    // Doorway wall (east, room-facing) crown — full run across, above the door.
    { w: 0.02, h: 0.12, d: roomWidth, x: roomEastFaceX - 0.01, y: ceilingY, z: roomZMid },
    { w: roomEastFaceX - roomXWest, h: 0.12, d: 0.02, x: (roomXWest + roomEastFaceX) / 2, y: ceilingY, z: roomZMin + 0.01 },
    { w: roomEastFaceX - roomXWest, h: 0.12, d: 0.02, x: (roomXWest + roomEastFaceX) / 2, y: ceilingY, z: roomZMax - 0.01 },
    { w: hall2Length - 0.2, h: 0.12, d: 0.02, x: hall2CenterX - 0.1, y: ceilingY, z: hall2SouthFaceZ - 0.01 },
    { w: 0.02, h: 0.12, d: leftWallSouthLength, x: -1.99, y: ceilingY, z: leftWallSouthZ },
    { w: 4.0, h: 0.12, d: 0.02, x: 0.0, y: ceilingY, z: cfg.depth / 2 - 0.01 },
    { w: 0.02, h: 0.12, d: cfg.depth, x: 1.99, y: ceilingY, z: 0.0 },

    // --- (C) Mouth's south jamb — the main left wall's north end face closes
    // the corner; wrap the baseboard/crown lines around onto it so the trim
    // runs continuously to the very end of the wall (proud of the end face).
    { w: t, h: 0.12, d: 0.02, x: -cfg.width / 2 - t / 2, y: 0.06, z: leftWallNorthEndZ - 0.01 },
    { w: t, h: 0.12, d: 0.02, x: -cfg.width / 2 - t / 2, y: ceilingY, z: leftWallNorthEndZ - 0.01 }
  ]

  for (const sDef of skirtingDefs) {
    const skirtingMesh = new THREE.Mesh(
      new THREE.BoxGeometry(sDef.w, sDef.h, sDef.d),
      skirtingMat
    )
    skirtingMesh.position.set(sDef.x, sDef.y, sDef.z)
    skirtingMesh.castShadow = false // Perf: disable shadow casting on flush wall moldings
    skirtingMesh.receiveShadow = true
    skirtingGroup.add(skirtingMesh)
  }

  group.add(floor, floorSill, ceiling, ceilingBeam, skirtingGroup)
  return {
    group,
    collisionBoxes,
    update: updateLights,
    roomLamp,
    roomEnterX: ENTER_X,
    bounds: { xWest: roomXWest, xEast: roomXEast, zMin: roomZMin, zMax: roomZMax },
    requestShadowUpdate: () => {
      roomLamp.shadow.needsUpdate = true
    }
  }
}
