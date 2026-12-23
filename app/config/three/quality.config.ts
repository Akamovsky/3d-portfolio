/**
 * Two graphics quality modes:
 * - High (default): the original full-fidelity renderer — PBR/Physical
 *   materials, full-resolution decorative textures, every-frame flashlight
 *   shadows and full shadow range at native device resolution (up to 2×).
 * - Low: the 60 FPS-oriented pipeline — direct forward rendering (no bloom
 *   composer), matte/diffuse materials (incl. the desk GLB), half-resolution
 *   wood/contact textures, 1× pixel ratio with adaptive resolution scaling
 *   if FPS drops below target, and sharply throttled flashlight shadows.
 *   Light layout, streaming and in-world text textures are unchanged.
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
    description: 'Optimized — no bloom, lighter materials, throttled shadows and adaptive resolution tuned for 60 FPS.',
    maxPixelRatio: { desktop: 1, touch: 1 },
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


/**
 * Low-mode adaptive resolution: when the frame rate dips the renderer lowers
 * its internal pixel ratio (HUD/DOM text stays crisp), and recovers slowly
 * once the frame rate is healthy again. Keeps Low at 60 FPS on weaker GPUs.
 */
export const LOW_RENDER_SCALE = {
  min: 0.6,
  max: 1,
  dropBelowFps: 55,
  raiseAboveFps: 59,
  stepDown: 0.12,
  stepUp: 0.05,
  samplesToDrop: 2,
  samplesToRaise: 6
} as const
