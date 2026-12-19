import type * as THREE from 'three'
import type { ThreeSceneInstance } from '~/composables/useThreeScene'
import { QUALITY_PRESETS, type QualityPresetName } from '~/config/three/quality.config'

/** Resize a light shadow map to a new square resolution, disposing the old buffer. */
function resizeShadowMap(shadow: THREE.LightShadow, size: number): void {
  if (shadow.mapSize.x === size && shadow.mapSize.y === size) return
  shadow.mapSize.set(size, size)
  // WebGLShadowMap re-creates the target on the next shadow pass; drop the old
  // GPU allocation so the higher/lower resolution takes effect immediately.
  shadow.map?.dispose()
  shadow.map = null
  shadow.needsUpdate = true
}

/**
 * Apply a graphics preset to the live scene: bloom pass enable/resolution,
 * flashlight spotlight shadow map and archive-room cube shadow map. Pixel
 * ratio is applied separately by `applySceneSize`, which also handles resize.
 */
export function applyQualityPreset(
  instance: ThreeSceneInstance,
  presetName: QualityPresetName
): void {
  const preset = QUALITY_PRESETS[presetName]
  instance.post.setBloomQuality(preset.bloom)
  resizeShadowMap(instance.flashlight.light.shadow, preset.flashlightShadowSize)
  const flashCamera = instance.flashlight.light.shadow.camera
  if (flashCamera.far !== preset.flashlightShadowFar) {
    flashCamera.far = preset.flashlightShadowFar
    flashCamera.updateProjectionMatrix()
  }
  resizeShadowMap(instance.environment.room.roomLamp.shadow, preset.roomLampShadowSize)
  const openLamp = instance.environment.room.roomOpenLamp
  if (openLamp) resizeShadowMap(openLamp.shadow, preset.roomLampShadowSize)
}
