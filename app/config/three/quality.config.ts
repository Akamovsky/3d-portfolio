/**
 * Graphics quality presets + automatic device detection.
 *
 * Default is High (full-resolution crisp rendering, bloom on, all lights).
 * Lower tiers trade bloom/shadow detail only: pixel ratio / render resolution
 * is identical (native device DPR up to 2×) in every preset so in-world text
 * and fonts stay crisp and legible in Low/Medium too, and scene lights are
 * never reduced.
 */

export type QualityPresetName = 'low' | 'medium' | 'high'
export type QualitySetting = 'auto' | QualityPresetName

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
  /** Bright-room ceiling lamp shadow map edge (px, cube = 6 faces). */
  roomLampShadowSize: number
}

export const QUALITY_PRESETS: Record<QualityPresetName, QualityPreset> = {
  low: {
    label: 'Low',
    description: 'Lightest — no bloom, smaller shadow maps, full crisp resolution.',
    maxPixelRatio: { desktop: 2, touch: 2 },
    bloom: { enabled: false, maxWidth: 256, maxHeight: 144 },
    flashlightShadowSize: 512,
    flashlightShadowIntervalMs: 66,
    roomLampShadowSize: 256
  },
  medium: {
    label: 'Medium',
    description: 'Balanced — full crisp resolution, standard bloom and shadows.',
    maxPixelRatio: { desktop: 2, touch: 2 },
    bloom: { enabled: true, maxWidth: 384, maxHeight: 216 },
    flashlightShadowSize: 768,
    flashlightShadowIntervalMs: 33,
    roomLampShadowSize: 384
  },
  high: {
    label: 'High',
    description: 'Default — full-resolution up to 2×, largest bloom and shadows.',
    maxPixelRatio: { desktop: 2, touch: 2 },
    bloom: { enabled: true, maxWidth: 640, maxHeight: 360 },
    flashlightShadowSize: 1024,
    flashlightShadowIntervalMs: 0,
    roomLampShadowSize: 512
  }
}

export const QUALITY_SETTINGS: QualitySetting[] = ['auto', 'low', 'medium', 'high']
/** Crisp High is the default; Auto is opt-in for weak hardware. */
export const DEFAULT_QUALITY_SETTING: QualitySetting = 'high'
/** Versioned so older builds' saved 'auto' choice never overrides the new default. */
export const QUALITY_STORAGE_KEY = 'portfolio:quality:v2'

/** Auto mode aims for this frame rate, stepping detail tiers only if needed. */
export const AUTO_FPS_TARGET = 40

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
 * Resolve renderer pixel ratio for a preset: respects the device DPR and
 * clamps between 0.5 and the preset cap. No dynamic sub-native scaling is
 * applied — crisp text/HUD is a hard requirement.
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
 * Heuristic starting tier for Auto mode:
 * - software rasterizers → Low
 * - weak touch devices (≤4 cores / ≤3 GB) → Low; typical phones → Medium
 * - strong desktop GPUs (RTX/GTX/RX/Arc/Apple M) → High
 * - integrated Intel/AMD graphics → Medium even on many-core laptops
 * - unknown desktop with 8+ cores & 6+ GB → High, else Medium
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
  if (/rtx|geforce gtx|radeon rx|apple m[1-9]|arc a|radeon pro/.test(gpu)) return 'high'
  if (/intel.*(uhd|iris|hd|graphics)|radeon.*(graphics|vega \d)/.test(gpu)) return 'medium'
  if (cores >= 8 && mem >= 6) return 'high'
  return 'medium'
}
