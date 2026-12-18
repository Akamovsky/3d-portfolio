import * as THREE from 'three'
import type { DoorKit } from './doorKit'

// ---- Frame & panel dimensions (meters) ------------------------------------
export const FRAME_DEPTH = 0.1
export const JAMB_W = 0.08
export const HEADER_H = 0.06
export const THRESHOLD_H = 0.02
export const MULLION_W = 0.06
export const MULLION_DEPTH = 0.03
export const STILE_W = 0.05
export const TOP_RAIL_H = 0.05
export const BOTTOM_RAIL_H = 0.06
export const PANEL_DEPTH = 0.05
export const GLASS_T = 0.012
/** Corridor-side track (moving leaves) and room-side track (fixed lights). */
export const TRACK_OFFSET = 0.022
export const FIXED_OFFSET = -0.022
export const MULLION_OFFSET = -0.035
/** Clearances so sliding leaves never scrape frame members. */
export const PANEL_FLOOR_CLEAR = 0.005
export const PANEL_HEADER_CLEAR = 0.02
export const PANEL_JAMB_CLEAR = 0.005

/**
 * Static outer frame (jambs, header, threshold, slim mullions) plus the two
 * fixed outer smoked-glass lights on the room-side plane. Returns the mullion
 * z offset the moving panels reference.
 */
export function createDoorFrame(
  kit: DoorKit,
  frame: THREE.Group,
  bandCenterX: number,
  doorCenterZ: number,
  halfW: number,
  doorHeight: number,
  doorWidth: number
): number {
  const { addMesh, rbox, box, mats } = kit
  const mullionZ = doorWidth / 4
  const jambInnerZ = halfW - JAMB_W

  const jambGeo = rbox(FRAME_DEPTH, doorHeight, JAMB_W)
  for (const side of [-1, 1]) {
    addMesh(jambGeo, mats.frameMat, frame, bandCenterX, doorHeight / 2, doorCenterZ + side * (halfW - JAMB_W / 2))
  }
  addMesh(
    rbox(FRAME_DEPTH, HEADER_H, doorWidth),
    mats.frameMat,
    frame,
    bandCenterX,
    doorHeight - HEADER_H / 2,
    doorCenterZ
  )
  addMesh(
    rbox(FRAME_DEPTH, THRESHOLD_H, doorWidth),
    mats.trackMat,
    frame,
    bandCenterX,
    THRESHOLD_H / 2,
    doorCenterZ,
    false
  )

  const headerBottomY = doorHeight - HEADER_H
  const mullionY0 = THRESHOLD_H
  const mullionH = headerBottomY - mullionY0
  const mullionGeo = rbox(MULLION_DEPTH, mullionH, MULLION_W)
  for (const side of [-1, 1]) {
    addMesh(
      mullionGeo,
      mats.frameMat,
      frame,
      bandCenterX + MULLION_OFFSET,
      mullionY0 + mullionH / 2,
      doorCenterZ + side * mullionZ
    )
  }

  // Fixed outer glass lights (room-side plane): between jamb and mullion.
  const fixedW = jambInnerZ - (mullionZ + MULLION_W / 2)
  const fixedCenterZ = (jambInnerZ + mullionZ + MULLION_W / 2) / 2
  const fixedGlassGeo = box(GLASS_T, mullionH, fixedW)
  const fixedBackingGeo = box(0.004, mullionH, fixedW)
  const fixedBackingOffset = FIXED_OFFSET - GLASS_T / 2 - 0.003
  for (const side of [-1, 1]) {
    const pane = addMesh(
      fixedGlassGeo,
      mats.glassMat,
      frame,
      bandCenterX + FIXED_OFFSET,
      mullionY0 + mullionH / 2,
      doorCenterZ + side * fixedCenterZ
    )
    pane.name = side < 0 ? 'fixed-glass-north' : 'fixed-glass-south'
    const backing = addMesh(
      fixedBackingGeo,
      mats.backingMat,
      frame,
      bandCenterX + fixedBackingOffset,
      mullionY0 + mullionH / 2,
      doorCenterZ + side * fixedCenterZ,
      false
    )
    backing.name = side < 0 ? 'fixed-glass-backing-north' : 'fixed-glass-backing-south'
  }

  return mullionZ
}
