import * as THREE from 'three'
import type { DoorKit } from './doorKit'
import {
  BOTTOM_RAIL_H,
  GLASS_T,
  JAMB_W,
  MULLION_W,
  PANEL_DEPTH,
  PANEL_FLOOR_CLEAR,
  PANEL_HEADER_CLEAR,
  PANEL_JAMB_CLEAR,
  STILE_W,
  THRESHOLD_H,
  TOP_RAIL_H,
  TRACK_OFFSET,
  HEADER_H
} from './frame'

export interface SlidingPanel {
  group: THREE.Group
  side: -1 | 1
  closedZ: number
}

export interface SlidingPanelsRig {
  northPanel: SlidingPanel
  southPanel: SlidingPanel
  panels: SlidingPanel[]
  /** Total outward travel of each centre leaf. */
  travel: number
}

/**
 * Two corridor-side sliding centre leaves (framed smoked-glass panels with
 * opaque backing). Closed, they meet flush at the doorway center; open, they
 * glide outward in front of the fixed lights.
 */
export function createSlidingPanels(
  kit: DoorKit,
  group: THREE.Group,
  bandCenterX: number,
  doorCenterZ: number,
  halfW: number,
  doorHeight: number,
  doorWidth: number,
  mullionZ: number
): SlidingPanelsRig {
  const { addMesh, rbox, box, mats } = kit
  const jambInnerZ = halfW - JAMB_W
  const headerBottomY = doorHeight - HEADER_H
  const panelW = mullionZ - MULLION_W / 2
  const panelBottomY = THRESHOLD_H + PANEL_FLOOR_CLEAR
  const panelTopY = headerBottomY - PANEL_HEADER_CLEAR
  const panelH = panelTopY - panelBottomY
  const travel = jambInnerZ - PANEL_JAMB_CLEAR - panelW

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
          mats.frameMat,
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
        mats.frameMat,
        panel,
        0,
        panelTopY - TOP_RAIL_H / 2,
        0
      )
    )
    const bottomRail = dyn(
      addMesh(
        rbox(PANEL_DEPTH, BOTTOM_RAIL_H, railW),
        mats.frameMat,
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
        mats.glassMat,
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
        mats.backingMat,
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
  return { northPanel, southPanel, panels: [northPanel, southPanel], travel }
}
