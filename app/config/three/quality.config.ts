/**
 * Two graphics quality modes:
 * - High (default): the original full-fidelity renderer — PBR/Physical
 *   materials, full-resolution decorative textures, every-frame flashlight
 *   shadows and full shadow range at native device resolution (up to 2×).
 * - Low: the optimized pipeline — matte surfaces use lighter diffuse
 *   materials, decorative wood/contact textures are half-resolution with
 *   scale-corrected strokes, and flashlight shadows update on a throttle
 *   with a tighter far plane. Native 2× crispness, bloom, terrain/room light
 *   layout and in-world text textures are unchanged.
 */

export type QualityPresetName = 'low' | 'high'
export type QualitySetting = QualityPresetName

export interface QualityPreset {
  label: string
  description: string
  /** Upper bound on renderer pixel ratio (device DPR is also respected). */
  maxPixelRatio: { desktop: number; touch: number }
  /** Internal bloom buffer cap; low disables the bloom pass entirely. */
  bloom: { enabled: boolean; maxWidth: number; maxHeight: number }
  /** Flashlight spotlight shadow map edge (px). */
  flashlightShadowSize: number
  /** Minimum interval (ms) between flashlight shadow re-bakes (0 = every frame). */
  flashlightShadowIntervalMs: number
  /** Flashlight shadow camera far plane (matches the beam's useful range). */
  flashlightShadowFar: number
  /** Bright-room ceiling lamp shadow map edge (px, cube = 6 faces). */
  roomLampShadowSize: number
}

export const QUALITY_PRESETS: Record<QualityPresetName, QualityPreset> = {
  low: {
    label: 'Low',
    description: 'Optimized — lighter materials/textures and lighter shadow updates, still full native crispness.',
    maxPixelRatio: { desktop: 2, touch: 2 },
    bloom: { enabled: true, maxWidth: 640, maxHeight: 360 },
    flashlightShadowSize: 1024,
    flashlightShadowIntervalMs: 28,
    flashlightShadowFar: 22,
    roomLampShadowSize: 512
  },
  high: {
    label: 'High',
    description: 'Maximum — full PBR materials, full textures, full-res bloom, up to 3x DPR and sharp 2048/1024 shadows.',
    maxPixelRatio: { desktop: 3, touch: 3 },
    // Uncapped physical-resolution bloom (Low keeps the optimized 640x360 cap).
    bloom: { enabled: true, maxWidth: 8192, maxHeight: 8192 },
    flashlightShadowSize: 2048,
    flashlightShadowIntervalMs: 0,
    flashlightShadowFar: 40,
    roomLampShadowSize: 1024
  }
}

export const QUALITY_SETTINGS: QualitySetting[] = ['low', 'high']
export const DEFAULT_QUALITY_SETTING: QualitySetting = 'high'
/** Versioned so old Auto/Medium choices never override the two-mode default. */
export const QUALITY_STORAGE_KEY = 'portfolio:quality:v3'

export function isQualitySetting(value: unknown): value is QualitySetting {
  return value === 'low' || value === 'high'
}

/** Pixel ratio cap for a preset on this device class. */
export function qualityPixelRatioCap(
  preset: QualityPresetName,
  touchOnly: boolean
): number {
  const caps = QUALITY_PRESETS[preset].maxPixelRatio
  return touchOnly ? caps.touch : caps.desktop
}

/**
 * Resolve renderer pixel ratio for a preset: respects the device DPR and
 * clamps between 0.5 and the preset cap. No sub-native scaling is applied —
 * crisp text/HUD is a hard requirement in every mode.
 */
export function resolveQualityPixelRatio(
  devicePixelRatio: number,
  touchOnly: boolean,
  preset: QualityPresetName
): number {
  const dpr =
    Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1
  const cap = qualityPixelRatioCap(preset, touchOnly)
  return Math.min(Math.max(dpr, 0.5), cap)
}
