import * as THREE from 'three'
import { environmentConfig } from '~/config/three/environment.config'
import { windowItems, windowsLayoutConfig } from '~/config/content/windows.config'
import { computeWindowLayout } from './windowLayout'
import type { CollisionBox } from '~/utils/three/collision'

export interface RoomBuild {
  group: THREE.Group
  collisionBoxes: CollisionBox[]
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
  const northWestSegW = windowLayout.zoneEndX - (windowLayout.westEndX - t)
  const northWestSegX = (windowLayout.zoneEndX + (windowLayout.westEndX - t)) / 2

  const wallDefs: Array<{ w: number; h: number; d: number; x: number; y: number; z: number }> = [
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

    // Second Hallway North Wall — West textured segment (between window zone and west wall)
    { w: northWestSegW, h: cfg.height, d: t, x: northWestSegX, y: cfg.height / 2, z: hall2NorthWallZ },
    // Second Hallway West End Wall (widened to the flush north face)
    { w: t, h: cfg.height, d: hall2WidthZ + t * 2, x: windowLayout.westEndX - t / 2, y: cfg.height / 2, z: hall2MidZ },
    // Second Hallway South Wall (full window-driven length, extended by one third).
    // The box centers OUTSIDE the face plane (south of it) so hall2 keeps its
    // configured 4.0m clear width and the west end wall's corner overhangs seal
    // flush against it. Its east end tucks INTO the main left wall's volume
    // (end face buried, edge-to-edge with the left wall's flush north end);
    // its west end sits flush against the west end wall.
    { w: hall2Length - 0.2, h: cfg.height, d: t, x: hall2CenterX - 0.1, y: cfg.height / 2, z: hall2SouthFaceZ + t / 2 }
  ]

  const collisionBoxes: CollisionBox[] = []
  const wallMeshes: THREE.Mesh[] = []

  for (const def of wallDefs) {
    const wallLength = def.w > def.d ? def.w : def.d
    const geo = new THREE.BoxGeometry(def.w, def.h, def.d)
    bakeUVs(geo, Math.max(1, Math.round(wallLength / tileHeight)), wallTilesY)
    const wall = new THREE.Mesh(geo, wallMaterial)
    wall.position.set(def.x, def.y, def.z)
    wall.receiveShadow = true
    group.add(wall)
    wallMeshes.push(wall)

    collisionBoxes.push({
      minX: def.x - def.w / 2,
      maxX: def.x + def.w / 2,
      minZ: def.z - def.d / 2,
      maxZ: def.z + def.d / 2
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
  patchFaceUVs(wallMeshes[3].geometry as THREE.BoxGeometry, 20)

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
  group.add(hall2WindowWallGroup)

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
    zonePiers.push({
      x: (windowLayout.windowCentersX[i] + windowLayout.windowCentersX[i + 1]) / 2,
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
    maxZ: hall2NorthFaceZ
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
    // West end wall + hall2 south wall — both strips span their wall's full
    // run, ending flush at the west end wall and tucking into the mouth jamb.
    { w: 0.02, h: 0.12, d: hall2WidthZ, x: windowLayout.westEndX + 0.01, y: 0.06, z: hall2MidZ },
    { w: hall2Length - 0.2, h: 0.12, d: 0.02, x: hall2CenterX - 0.1, y: 0.06, z: hall2SouthFaceZ - 0.01 },
    // Main corridor left wall — south segment (hall2 opening → spawn wall),
    // baseboard ending flush at the wall's north end; the jamb caps below
    // wrap the trim line around the corner onto hall2's wall plane.
    { w: 0.02, h: 0.12, d: leftWallSouthLength, x: -1.99, y: 0.06, z: leftWallSouthZ },
    { w: 4.0, h: 0.12, d: 0.02, x: 0.0, y: 0.06, z: cfg.depth / 2 - 0.01 },
    { w: 0.02, h: 0.12, d: cfg.depth, x: 1.99, y: 0.06, z: 0.0 },

    // --- (B) Horizontal Ceiling Crown Molding Strips (y = 3.14m, h = 0.12m, d = 0.02m) ---
    { w: northTrimW, h: 0.12, d: 0.02, x: northTrimX, y: ceilingY, z: northTrimZ },
    { w: 0.02, h: 0.12, d: hall2WidthZ, x: windowLayout.westEndX + 0.01, y: ceilingY, z: hall2MidZ },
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

  group.add(floor, hallway2Floor, floorSill, ceiling, hallway2Ceiling, ceilingBeam, skirtingGroup)
  return { group, collisionBoxes }
}
