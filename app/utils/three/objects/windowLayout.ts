import type { WindowItem, WindowSeriesConfig } from '~/config/content/windows.config'
import { environmentConfig } from '~/config/three/environment.config'

/**
 * Computed window-gallery layout — the single source of truth shared by
 * `createRoom` (which sizes the extended corridor) and `createWindows`
 * (which places the frames). All coordinates are world-space; the corridor
 * runs west along -x from the T-junction at x = -2.0.
 */
export interface WindowLayout {
  /** Number of windows (= number of data items). */
  count: number
  /** Total inner length of the second corridor in meters (junction → west wall). */
  corridorLength: number
  /** Inner face of the west end wall. */
  westEndX: number
  /** East edge of the window zone on the north wall. */
  zoneStartX: number
  /** West edge of the window zone on the north wall. */
  zoneEndX: number
  /** Glazing center X per window, ordered east → west. */
  windowCentersX: number[]
  glazingWidth: number
  glazingHeight: number
  /** Floor → bottom of glazing. */
  sillY: number
  /** Floor → top of glazing. */
  headY: number
  /** Glazing center height. */
  centerY: number
  /**
   * Inner face (z) of hall2's north wall — flush with the main corridor's
   * painting wall. Every window element derives its depth from this plane.
   */
  northWallFaceZ: number
}

/** Base second-corridor inner length before any extension (x ∈ [-9, -2]). */
const BASE_CORRIDOR_LENGTH = 7

/** Every hallway grows by one third of its length. */
const CORRIDOR_EXTENSION_FACTOR = 4 / 3

/** Far-end doorway into the bright room — matches the corridor's clear width. */
export const DOOR_WIDTH = 4.0
export const DOOR_HEIGHT = 2.1
/**
 * Thickness of the wall band the door is set into. It MATCHES the door
 * frame's depth (jamb liner 0.1 + room-side stop 0.025): the wall around the
 * doorway is built this thin instead of thickening the frame out to a 0.2 m
 * wall. createRoom's doorway band and createHallDoor's liner share this.
 */
export const DOOR_BAND_THICKNESS = 0.125

export function computeWindowLayout(
  items: WindowItem[],
  cfg: WindowSeriesConfig
): WindowLayout {
  const count = Math.max(0, items.length)
  const zoneLen = count * cfg.pitch

  // The corridor must at least keep its base length; every window stretches
  // it westward: junction→zone + zone + west margin. The whole run then grows
  // by one third so the hallways read long and gallery-like, and the far-end
  // door vestibule is appended AFTER the factor so it never shifts the zone.
  const corridorLength =
    Math.max(
      BASE_CORRIDOR_LENGTH,
      cfg.startAfterJunction - 2 + zoneLen + cfg.westMargin
    ) *
      CORRIDOR_EXTENSION_FACTOR +
    cfg.endExtension
  const westEndX = -(2 + corridorLength)

  // The window row pins toward the WEST END of the hallway (small margin
  // behind the last window). endExtension is added back so growing the door
  // vestibule extends the tail only — the zone itself stays put.
  const zoneEndX = westEndX + cfg.westMargin + cfg.endExtension
  const zoneStartX = zoneEndX + zoneLen

  const windowCentersX: number[] = []
  for (let i = 0; i < count; i++) {
    windowCentersX.push(zoneStartX - (i + 0.5) * cfg.pitch)
  }

  return {
    count,
    corridorLength,
    westEndX,
    zoneStartX,
    zoneEndX,
    windowCentersX,
    glazingWidth: cfg.windowWidth,
    glazingHeight: cfg.windowHeight,
    sillY: cfg.sillHeight,
    headY: cfg.sillHeight + cfg.windowHeight,
    centerY: cfg.sillHeight + cfg.windowHeight / 2,
    // Flush with the main corridor's painting wall (same north plane)
    northWallFaceZ: -environmentConfig.room.depth / 2
  }
}
