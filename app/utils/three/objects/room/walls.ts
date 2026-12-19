import * as THREE from 'three'
import type { WindowLayout } from '~/utils/three/layout/windowLayout'
import type { CollisionBox } from '~/utils/three/collision'
import { DOOR_BAND_THICKNESS, DOOR_HEIGHT, DOOR_WIDTH } from '~/utils/three/layout/windowLayout'
import { getCachedTexture, bakeUVs } from './textures'
import { isLowGraphics } from '~/utils/three/materialQuality'

/**
 * Wallpapered corridor shell: wallDefs (main corridor, hall2 window-zone
 * segments around the doorway), per-wall streamed section placement, UV
 * tiling/patch, collision boxes and the collision-free door header band.
 */
export function createRoomWalls(params: {
  cfg: { width: number; depth: number; height: number; wallThickness: number }
  t: number
  windowLayout: WindowLayout
  group: THREE.Group
  hall2WestGroup: THREE.Group
  hall2NorthWallZ: number
  hall2Length: number
  hall2CenterX: number
  hall2SouthFaceZ: number
  hall2MidZ: number
  leftWallSouthLength: number
  leftWallSouthZ: number
  northEastSegW: number
  northEastSegX: number
  northWestSegW: number
  northWestSegX: number
  doorNorthSegZ: number
  doorSouthSegZ: number
  roomZMin: number
  roomZMax: number
}): {
  wallMaterial: THREE.MeshStandardMaterial | THREE.MeshLambertMaterial
  wallTilesY: number
  tileHeight: number
  collisionBoxes: CollisionBox[]
} {
  const {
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
  } = params
  const doorCenterZ = (doorNorthSegZ + doorSouthSegZ) / 2
  const wallTilesY = 3
  const tileHeight = cfg.height / wallTilesY // ~1.0667m per tile

  const wallTexture = getCachedTexture('/textures/wall.jpeg')
  const wallMaterial = isLowGraphics()
    ? new THREE.MeshLambertMaterial({ color: 0xffffff, map: wallTexture })
    : new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: wallTexture,
        roughness: 0.98,
        metalness: 0.0
      })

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

  return { wallMaterial, wallTilesY, tileHeight, collisionBoxes }
}
