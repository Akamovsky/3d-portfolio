import * as THREE from 'three'
import type { WindowLayout } from '~/utils/three/layout/windowLayout'

/**
 * Baseboard + crown molding strips around the main corridor, window gallery,
 * doorway band and bright room (matte plaster, no shadow casting).
 */
export function createSkirting(params: {
  cfg: { width: number; depth: number; height: number }
  wallThickness: number
  windowLayout: WindowLayout
  hall2Length: number
  hall2CenterX: number
  hall2NorthFaceZ: number
  hall2SouthFaceZ: number
  hall2MidZ: number
  hall2WidthZ: number
  leftWallSouthLength: number
  leftWallSouthZ: number
  leftWallNorthEndZ: number
  roomWidth: number
  roomXWest: number
  roomEastFaceX: number
  roomZMin: number
  roomZMax: number
  roomZMid: number
  doorNorthSegZ: number
  doorSouthSegZ: number
}): THREE.Group {
  const {
    cfg,
    wallThickness,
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
  } = params
  const t = wallThickness

  const skirtingGroup = new THREE.Group()
  skirtingGroup.name = 'skirting'

  const skirtingMat = new THREE.MeshLambertMaterial({
    color: 0x242426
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

  return skirtingGroup
}
