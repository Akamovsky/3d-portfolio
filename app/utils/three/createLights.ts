import * as THREE from 'three'
import { lightingConfig } from '~/config/three/lighting.config'

export interface SceneLights {
  ambient: THREE.AmbientLight
  dispose: () => void
}

/**
 * Scene lights. Performance contract:
 * - Ambient only: one cheap, directionless fill covering the whole scene.
 * - The flashlight spot + two neon points are the only other lights, so the
 *   fragment light loop stays at exactly 3 entries.
 */
export function createLights(): SceneLights {
  const { ambient } = lightingConfig

  const ambientLight = new THREE.AmbientLight(ambient.color, ambient.intensity)

  function dispose() {
    ambientLight.dispose()
  }

  return { ambient: ambientLight, dispose }
}

export function addLightsToScene(scene: THREE.Scene, lights: SceneLights): void {
  scene.add(lights.ambient)
}
