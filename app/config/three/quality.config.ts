/**
 * Two graphics quality modes:
 * - High (default): the original full-fidelity renderer — PBR/Physical
 *   materials, full-resolution decorative textures, every-frame flashlight
 *   shadows and full shadow range at native device resolution (up to 3×).
 * - Low: the 60 FPS-oriented pipeline — direct forward rendering (no bloom
 *   composer), matte/diffuse materials (incl. desk/device GLBs), lighter
 *   decorative textures, basic single-tap shadows, environment/light culling
 *   and sharply throttled flashlight shadows. Rendering stays crisp at up to
 *   2× DPR (never downscaled below the device DPR cap).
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
    description:
      'Optimized — crisp up to 2× rendering, no bloom, lighter materials, culled lights, basic shadows and throttled updates tuned for 60 FPS.',
    maxPixelRatio: { desktop: 2, touch: 2 },
    // Low bypasses the HDR composer (RenderPass + bloom mips + OutputPass)
    // and renders straight to the canvas; bloom was the heaviest pass.
    bloom: { enabled: false, maxWidth: 640, maxHeight: 360 },
    flashlightShadowSize: 512,
    flashlightShadowIntervalMs: 110,
    flashlightShadowFar: 14,
    roomLampShadowSize: 256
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
