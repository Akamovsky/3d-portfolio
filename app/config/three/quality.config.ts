/** Graphics quality presets + automatic device detection. */

export type QualityPresetName = 'low' | 'medium' | 'high'
export type QualitySetting = 'auto' | QualityPresetName

export interface QualityPreset {
  label: string
  description: string
  /** Upper bound on renderer pixel ratio (device DPR is also respected). */
  maxPixelRatio: { desktop: number; touch: number }
  /** Internal bloom buffer cap; low disables the bloom pass entirely. */
  bloom: { enabled: boolean; maxWidth: number; maxHeight: number }
  flashlightShadowSize: number
  roomLampShadowSize: number
}

export const QUALITY_PRESETS: Record<QualityPresetName, QualityPreset> = {
  low: {
    label: 'Low',
    description: 'Smoothest — reduced resolution, no bloom, lighter shadows.',
    maxPixelRatio: { desktop: 0.75, touch: 0.75 },
    bloom: { enabled: false, maxWidth: 256, maxHeight: 144 },
    flashlightShadowSize: 512,
    roomLampShadowSize: 256
  },
  medium: {
    label: 'Medium',
    description: 'Balanced — 1× resolution, standard bloom and shadows.',
    maxPixelRatio: { desktop: 1, touch: 1 },
    bloom: { enabled: true, maxWidth: 384, maxHeight: 216 },
    flashlightShadowSize: 1024,
    roomLampShadowSize: 512
  },
  high: {
    label: 'High',
    description: 'Sharpest — up to 2× resolution and a larger bloom buffer.',
    maxPixelRatio: { desktop: 2, touch: 2 },
    bloom: { enabled: true, maxWidth: 640, maxHeight: 360 },
    flashlightShadowSize: 1024,
    roomLampShadowSize: 512
  }
}

export const QUALITY_SETTINGS: QualitySetting[] = ['auto', 'low', 'medium', 'high']
export const DEFAULT_QUALITY_SETTING: QualitySetting = 'auto'
export const QUALITY_STORAGE_KEY = 'portfolio:quality'

export interface QualityProbe {
  /** Unmasked WebGL renderer string when available. */
  rendererName?: string
  /** navigator.deviceMemory (GB) when the browser exposes it. */
  deviceMemory?: number
  /** navigator.hardwareConcurrency when available. */
  hardwareConcurrency?: number
  touchOnly: boolean
  devicePixelRatio?: number
}

export function isQualitySetting(value: unknown): value is QualitySetting {
  return typeof value === 'string' && (QUALITY_SETTINGS as string[]).includes(value)
}

export function isQualityPresetName(value: unknown): value is QualityPresetName {
  return value === 'low' || value === 'medium' || value === 'high'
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
 * Resolve renderer pixel ratio for a preset: respects the device DPR but
 * clamps between 0.5 (never a blurry postage stamp) and the preset cap
 * (which may be below 1 for the Low preset).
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

/** Step down one preset for adaptive auto mode (null when already lowest). */
export function nextLowerQuality(preset: QualityPresetName): QualityPresetName | null {
  if (preset === 'high') return 'medium'
  if (preset === 'medium') return 'low'
  return null
}

/**
 * Heuristic initial tier: software rasterizers and low-core/low-memory
 * touch devices start Low; mid phones default Medium (High stays a manual
 * choice for touch); discrete/Apple desktop GPUs and strong desktop CPUs
 * start High. Adaptive FPS monitoring can still step Auto down further.
 */
export function detectQualityPreset(probe: QualityProbe): QualityPresetName {
  const gpu = (probe.rendererName ?? '').toLowerCase()
  if (/swiftshader|llvmpipe|softpipe|swrast|software|basic render|mesa offscreen/.test(gpu)) {
    return 'low'
  }
  const cores =
    Number.isFinite(probe.hardwareConcurrency) && (probe.hardwareConcurrency ?? 0) > 0
      ? (probe.hardwareConcurrency as number)
      : probe.touchOnly
        ? 4
        : 8
  const mem =
    Number.isFinite(probe.deviceMemory) && (probe.deviceMemory ?? 0) > 0
      ? (probe.deviceMemory as number)
      : probe.touchOnly
        ? 4
        : 8

  if (probe.touchOnly) {
    if (cores <= 4 || mem <= 3) return 'low'
    return 'medium'
  }
  // Strong discrete/Apple GPUs start High even on modest CPUs; integrated
  // Intel graphics stay Medium even on many-core laptops (their shared
  // memory bandwidth is the bottleneck, not CPU cores).
  if (/rtx|radeon rx|apple m[1-9]|geforce gtx|arc a|radeon pro/.test(gpu)) return 'high'
  if (/intel.*(uhd|iris|hd|graphics)/.test(gpu)) return 'medium'
  if (cores >= 8 && mem >= 6) return 'high'
  return 'medium'
}
