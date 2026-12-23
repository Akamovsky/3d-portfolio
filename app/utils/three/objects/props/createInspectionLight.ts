import * as THREE from 'three'
import type { InspectionLightConfig } from '~/config/three/types'
import { isLowGraphics } from '~/utils/three/materialQuality'

export interface InspectionLight {
  light: THREE.PointLight
  update: (held: boolean) => void
  dispose: () => void
}

/**
 * Dedicated reading light for when the player inspects the paper.
 * Mounted directly to the camera and points downward onto the held sheet.
 * Kept permanently in the scene with intensity modulation to eliminate
 * any runtime shader recompilation when picking up or returning the paper.
 */
export function createInspectionLight(config: InspectionLightConfig, camera: THREE.Camera): InspectionLight {
  // Low culls the reading light from the fragment loop while the sheet is on
  // the desk; High keeps it parked visible at zero intensity (constant light
  // count, precompiled variants).
  const low = isLowGraphics()
  const light = new THREE.PointLight(config.color, 0, config.distance, config.decay)
  light.position.set(config.offset.x, config.offset.y, config.offset.z)
  light.castShadow = false
  light.visible = !low
  camera.add(light)

  function update(held: boolean) {
    light.intensity = held ? config.intensity : 0
    if (low) light.visible = held
  }

  function dispose() {
    light.dispose()
    camera.remove(light)
  }

  return { light, update, dispose }
}
