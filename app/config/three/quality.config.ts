/**
 * Graphics quality presets, automatic device detection and adaptive tuning.
 *
 * The whole render pipeline is tiered here so every device lands at a
 * playable frame rate without changing the art direction:
 * - render resolution (pixel ratio cap + dynamic auto scale)
 * - post-processing (full bloom buffer sizes; Low bypasses the composer)
 * - flashlight spotlight shadow map resolution + re-bake rate
 * - bright-room lamp cube shadow map resolution + re-bake rate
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
  /**
   * Minimum interval (ms) between flashlight shadow re-bakes while the
   * camera/caster moves. 0 = every frame. Throttling shadows is visually
   * near-invisible when moving (sub-frame lag) and saves a full depth pass.
   */
  flashlightShadowIntervalMs: number
  /** Bright-room ceiling lamp shadow map edge (px, cube = 6 faces). */
  roomLampShadowSize: number
  /**
   * Minimum interval (ms) between room-lamp cube-shadow re-bakes while the
   * door swings / a crate lifts. A cube shadow is six depth passes, so this
   * is the single biggest cost at the automatic door.
   */
  roomShadowIntervalMs: number
}

export const QUALITY_PRESETS: Record<QualityPresetName, QualityPreset> = {
  low: {
    label: 'Low',
    description: 'Smoothest — reduced resolution, no bloom, lighter shadows.',
    maxPixelRatio: { desktop: 0.75, touch: 0.75 },
    bloom: { enabled: false, maxWidth: 256, maxHeight: 144 },
    flashlightShadowSize: 512,
    flashlightShadowIntervalMs: 66,
    roomLampShadowSize: 256,
    roomShadowIntervalMs: 140
  },
  medium: {
    label: 'Medium',
    description: 'Balanced — 1× resolution, standard bloom and shadows.',
    maxPixelRatio: { desktop: 1, touch: 1 },
    bloom: { enabled: true, maxWidth: 384, maxHeight: 216 },
    flashlightShadowSize: 768,
    flashlightShadowIntervalMs: 33,
    roomLampShadowSize: 384,
    roomShadowIntervalMs: 70
  },
  high: {
    label: 'High',
    description: 'Sharpest — up to 2× resolution and a larger bloom buffer.',
    maxPixelRatio: { desktop: 2, touch: 2 },
    bloom: { enabled: true, maxWidth: 640, maxHeight: 360 },
    flashlightShadowSize: 1024,
    flashlightShadowIntervalMs: 0,
    roomLampShadowSize: 512,
    roomShadowIntervalMs: 40
  }
}

export const QUALITY_SETTINGS: QualitySetting[] = ['auto', 'low', 'medium', 'high']
export const DEFAULT_QUALITY_SETTING: QualitySetting = 'auto'
export const QUALITY_STORAGE_KEY = 'portfolio:quality'

/** Auto mode aims for this frame rate (with safety hysteresis below). */
export const AUTO_FPS_TARGET = 40
/** Auto mode only scales resolution back up when there is real headroom. */
export const AUTO_FPS_HEADROOM = 56
export const AUTO_SCALE_MIN = 0.6
export const AUTO_SCALE_STEP_DOWN = 0.15
export const AUTO_SCALE_STEP_UP = 0.07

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
 * Resolve renderer pixel ratio for a preset: respects the device DPR, clamps
 * between 0.5 (never a blurry postage stamp) and the preset cap, then applies
 * the dynamic auto scale (Auto mode only, 0.6..1 — low floor 0.4 so even a
 * low-tier weak phone can keep 40+ FPS).
 */
export function resolveQualityPixelRatio(
  devicePixelRatio: number,
  touchOnly: boolean,
  preset: QualityPresetName,
  scale = 1
): number {
  const dpr =
    Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1
  const cap = qualityPixelRatioCap(preset, touchOnly)
  const base = Math.min(Math.max(dpr, 0.5), cap)
  const clampedScale = Number.isFinite(scale) ? Math.min(Math.max(scale, 0), 1) : 1
  return Math.max(0.4, base * clampedScale)
}

/** Step down one preset for adaptive auto mode (null when already lowest). */
export function nextLowerQuality(preset: QualityPresetName): QualityPresetName | null {
  if (preset === 'high') return 'medium'
  if (preset === 'medium') return 'low'
  return null
}

/** Auto-mode dynamic resolution step down (clamped to AUTO_SCALE_MIN). */
export function nextLowerAutoScale(scale: number): number {
  const current = Number.isFinite(scale) ? scale : 1
  const next = Math.max(AUTO_SCALE_MIN, current - AUTO_SCALE_STEP_DOWN)
  return Math.round(next * 100) / 100
}

/** Auto-mode dynamic resolution step up (clamped to 1). */
export function nextHigherAutoScale(scale: number): number {
  const current = Number.isFinite(scale) ? scale : 1
  const next = Math.min(1, current + AUTO_SCALE_STEP_UP)
  return Math.round(next * 100) / 100
}

/** Is dynamic resolution allowed to go lower at this scale? */
export function canLowerAutoScale(scale: number): boolean {
  return scale > AUTO_SCALE_MIN + 0.001
}

/**
 * Heuristic starting tier (Auto then keeps tuning at runtime):
 * - software rasterizers → Low
 * - weak touch devices (≤4 cores / ≤3 GB) → Low; typical phones → Medium
 * - strong desktop GPUs (RTX/GTX/RX/Arc/Apple M) → High
 * - integrated Intel/AMD graphics → Medium even on many-core laptops
 * - unknown desktop with 8+ cores & 6+ GB → High, else Medium
 * Adaptive resolution + tier stepping then locks each machine to 40+ FPS.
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
