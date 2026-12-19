import { useQualityState } from '~/stores/qualityState'

/**
 * Material/texture fidelity tier resolved at scene construction time.
 * The two quality modes build different material definitions (Low: diffuse
 * Lambert/Phong + lighter shadow updates; High: original full PBR/Physical
 * materials and full-resolution decorative textures). Switching quality in
 * Settings persists the choice and reloads the scene, so every constructor
 * reads a single consistent tier.
 */
export function isLowGraphics(): boolean {
  return useQualityState().setting.value === 'low'
}

/** High tier uses maximum detail filtering; Low keeps the optimized value. */
export function graphicsAnisotropy(lowValue: number, highValue = 16): number {
  return isLowGraphics() ? lowValue : highValue
}
