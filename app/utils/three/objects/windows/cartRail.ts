import * as THREE from 'three'
import type { WindowLayout } from '~/utils/three/layout/windowLayout'

/** Rail + broadcast-cart depth constants (shared with createWindows/cart). */
const RAIL_END_MARGIN = 1.2 // rail extends past the first/last window centers
// Depth offsets relative to the hall2 north wall inner face (layout.northWallFaceZ).
// Must line up with the cart's wheel pair: world z = face + CART_Z_OFF + CART_WHEEL_Z.
const RAIL_Z_OFF_A = -0.40
const RAIL_Z_OFF_B = -0.70
export const CART_Z_OFF = -0.48
const RAIL_Y = 0.055
const TIE_SPACING = 0.55

/**
 * Twin rail track + cross ties in the void behind the windows, running from
 * the first window center to the last (with end margins). The broadcast cart
 * glides along this rail; wheel z aligns with the two rail z offsets.
 */
export function createCartRail(
  layout: WindowLayout,
  face: number,
  railMaterial: THREE.Material,
  tieMaterial: THREE.Material,
  disposables: Array<{ dispose: () => void }>
): THREE.Group {
  const railGroup = new THREE.Group()
  railGroup.name = 'rail'

  const firstRailCenterX = layout.windowCentersX[0]
  const lastRailCenterX = layout.windowCentersX[layout.count - 1]
  if (firstRailCenterX === undefined || lastRailCenterX === undefined) return railGroup

  const railStartX = firstRailCenterX + RAIL_END_MARGIN
  const railEndX = lastRailCenterX - RAIL_END_MARGIN
  const railSpan = railStartX - railEndX
  const railMidX = (railStartX + railEndX) / 2

  const railGeometry = new THREE.BoxGeometry(railSpan, 0.05, 0.05)
  const tieGeometry = new THREE.BoxGeometry(0.14, 0.04, 0.44)
  disposables.push(railGeometry, tieGeometry)

  for (const zOff of [RAIL_Z_OFF_A, RAIL_Z_OFF_B]) {
    const rail = new THREE.Mesh(railGeometry, railMaterial)
    rail.position.set(railMidX, RAIL_Y, face + zOff)
    rail.castShadow = false
    rail.receiveShadow = true
    railGroup.add(rail)
  }

  const tieCount = Math.max(1, Math.floor(railSpan / TIE_SPACING) + 1)
  for (let i = 0; i < tieCount; i++) {
    const tie = new THREE.Mesh(tieGeometry, tieMaterial)
    tie.position.set(railEndX + i * TIE_SPACING, 0.02, face + (RAIL_Z_OFF_A + RAIL_Z_OFF_B) / 2)
    tie.castShadow = false
    tie.receiveShadow = true
    railGroup.add(tie)
  }

  return railGroup
}
