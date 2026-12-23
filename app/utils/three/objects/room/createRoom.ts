import * as THREE from 'three'
import { environmentConfig } from '~/config/three/environment.config'
import { windowItems, windowsLayoutConfig } from '~~/content/windows'
import { computeWindowLayout, DOOR_BAND_THICKNESS, DOOR_WIDTH } from '~/utils/three/layout/windowLayout'
import type { CollisionBox } from '~/utils/three/collision'
import { getCachedTexture, clearTextureCache, bakeUVs } from './textures'
import { createBrightRoomLamp } from './brightRoomLamp'
import { createWindowWallSegments } from './windowWall'
import { createSkirting } from './skirting'
import { createRoomWalls } from './walls'
import { isLowGraphics } from '~/utils/three/materialQuality'

export { clearTextureCache } from './textures'

export interface RoomBuild {
  group: THREE.Group
  collisionBoxes: CollisionBox[]
  /**
   * Light gate, synced to the door: the lamp fades up while the door swings
   * open (from either side — the room is lit through the doorway) and fades
   * down in lockstep when the leaf starts closing, finishing behind the
   * sealed door. `doorSealed` = the leaf fully blocks the frame.
   */
  update: (playerX: number, dt: number, doorSealed: boolean, doorOpening?: boolean) => void
  /** The gated ceiling lamp (closed-door shadow state; spatial tests). */
  roomLamp: THREE.PointLight
  /** Same lamp paired with the open-door pre-baked cube shadow map. */
  roomOpenLamp: THREE.PointLight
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

export function createRoom(): RoomBuild {
  const cfg = environmentConfig.room
  const group = new THREE.Group()
  const collisionBoxes: CollisionBox[] = []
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
  const low = isLowGraphics()
  const floorMaterial = low
    ? new THREE.MeshLambertMaterial({ color: 0xffffff, map: groundTexture })
    : new THREE.MeshStandardMaterial({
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
  const floorSillMat = low
    ? new THREE.MeshLambertMaterial({ color: 0x181a1d })
    : new THREE.MeshStandardMaterial({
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
  const ceilingMaterial = low
    ? new THREE.MeshLambertMaterial({ color: 0xffffff, map: roofTexture })
    : new THREE.MeshStandardMaterial({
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
  const ceilingBeamMat = low
    ? new THREE.MeshLambertMaterial({ color: 0x16181b })
    : new THREE.MeshStandardMaterial({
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

  const walls = createRoomWalls({
    cfg,
    t,
    windowLayout,
    group,
    hall2WestGroup,
    hall2NorthWallZ,
    hall2Length,
    hall2CenterX,
    hall2SouthFaceZ,
    hall2MidZ,
    leftWallSouthLength,
    leftWallSouthZ,
    northEastSegW,
    northEastSegX,
    northWestSegW,
    northWestSegX,
    doorNorthSegZ,
    doorSouthSegZ,
    roomZMin,
    roomZMax
  })
  const { wallMaterial, wallTilesY, tileHeight } = walls
  collisionBoxes.push(...walls.collisionBoxes)

  const windowWall = createWindowWallSegments({
    windowLayout,
    windowsLayoutConfig,
    wallMaterial,
    tileHeight,
    wallTilesY,
    hall2NorthFaceZ,
    roomHeight: cfg.height,
    wallThickness: t
  })
  hall2WestGroup.add(windowWall.group)
  collisionBoxes.push(...windowWall.collisionBoxes)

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

  const brightLights = createBrightRoomLamp({
    roomXMid,
    roomZMid,
    roomEastFaceX,
    ceilingHeight: cfg.height
  })
  brightRoomShell.add(brightLights.panel)
  group.add(brightLights.roomLamp, brightLights.roomOpenLamp)
  const ENTER_X = brightLights.enterX

  // -------------------------------------------------------------------------
  // 4. Architectural Plaster Baseboard & Crown Molding (Bottom & Top Perimeter Trims)
  // Matte plaster (0x242426) strips along the floor and ceiling perimeters,
  // vertical divider strips, and the hallway window zone wall segments.
  // castShadow = false on all flush moldings (perf).
  // -------------------------------------------------------------------------
  const skirtingGroup = createSkirting({
    cfg,
    wallThickness: t,
    windowLayout,
    hall2Length,
    hall2CenterX,
    hall2NorthFaceZ,
    hall2SouthFaceZ,
    hall2MidZ,
    hall2WidthZ,
    leftWallSouthLength,
    leftWallSouthZ,
    leftWallNorthEndZ,
    roomWidth,
    roomXWest,
    roomEastFaceX,
    roomZMin,
    roomZMax,
    roomZMid,
    doorNorthSegZ,
    doorSouthSegZ
  })

  group.add(floor, floorSill, ceiling, ceilingBeam, skirtingGroup)
  return {
    group,
    collisionBoxes,
    update: brightLights.update,
    roomLamp: brightLights.roomLamp,
    roomOpenLamp: brightLights.roomOpenLamp,
    roomEnterX: ENTER_X,
    bounds: { xWest: roomXWest, xEast: roomXEast, zMin: roomZMin, zMax: roomZMax },
    requestShadowUpdate: brightLights.requestShadowUpdate
  }
}
