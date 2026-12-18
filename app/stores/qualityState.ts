import { ref, type Ref } from 'vue'
import {
  AUTO_SCALE_MIN,
  DEFAULT_QUALITY_SETTING,
  QUALITY_STORAGE_KEY,
  canLowerAutoScale,
  isQualitySetting,
  nextHigherAutoScale,
  nextLowerAutoScale,
  nextLowerQuality,
  type QualityPresetName,
  type QualitySetting
} from '~/config/three/quality.config'

interface QualityState {
  /** User preference: manual preset or 'auto' (detected + adaptive). */
  setting: Ref<QualitySetting>
  /** Preset currently rendered on screen. */
  effective: Ref<QualityPresetName>
  /** Hardware-detected starting preset used while setting === 'auto'. */
  autoBase: Ref<QualityPresetName>
  /**
   * Dynamic resolution scale (Auto mode only, AUTO_SCALE_MIN..1): trims the
   * pixel ratio when FPS dips below the 40+ target without throwing away the
   * tier's visual features (bloom, shadow quality).
   */
  autoScale: Ref<number>
}

let state: QualityState | null = null

function readStoredSetting(): QualitySetting {
  if (typeof window === 'undefined') return DEFAULT_QUALITY_SETTING
  try {
    const raw = window.localStorage.getItem(QUALITY_STORAGE_KEY)
    return isQualitySetting(raw) ? raw : DEFAULT_QUALITY_SETTING
  } catch {
    return DEFAULT_QUALITY_SETTING
  }
}

function persistSetting(setting: QualitySetting): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(QUALITY_STORAGE_KEY, setting)
  } catch {
    // Private mode — the choice still applies for this session.
  }
}

export function useQualityState(): QualityState {
  if (!state) {
    state = {
      setting: ref<QualitySetting>(readStoredSetting()),
      effective: ref<QualityPresetName>('medium'),
      autoBase: ref<QualityPresetName>('medium'),
      autoScale: ref(1)
    }
  }
  return state
}

/** Effective preset for a setting given the hardware-detected auto base. */
export function effectiveQuality(
  setting: QualitySetting,
  autoBase: QualityPresetName
): QualityPresetName {
  return setting === 'auto' ? autoBase : setting
}

/** Dynamic resolution scale in effect (manual choices always render at 1). */
export function effectiveRenderScale(): number {
  const s = useQualityState()
  return s.setting.value === 'auto' ? s.autoScale.value : 1
}

/**
 * Called once the renderer exists: records the detected base tier and
 * resolves the effective preset (manual override wins, otherwise detected).
 */
export function initializeQuality(detected: QualityPresetName): QualityPresetName {
  const s = useQualityState()
  s.autoBase.value = detected
  s.effective.value = effectiveQuality(s.setting.value, detected)
  s.autoScale.value = 1
  return s.effective.value
}

/** Manual selection from Settings (or back to Auto). Persists on device. */
export function setQualitySetting(next: QualitySetting): void {
  if (!isQualitySetting(next)) return
  const s = useQualityState()
  s.setting.value = next
  s.autoScale.value = 1
  persistSetting(next)
  s.effective.value = effectiveQuality(next, s.autoBase.value)
}

/**
 * Adaptive auto mode: step the effective tier down (high → medium → low).
 * The dynamic resolution scale is carried over (not reset upward) so the
 * rendered pixel count only ever decreases while Auto is rescuing frame
 * rate; only the tier's effects (bloom buffer, shadow map sizes/rates) get
 * lighter. Manual choices are never touched.
 */
export function downgradeAutoQuality(): boolean {
  const s = useQualityState()
  if (s.setting.value !== 'auto') return false
  const lower = nextLowerQuality(s.effective.value)
  if (!lower) return false
  s.effective.value = lower
  return true
}

/** Auto mode: lower render resolution one step (null when already at floor). */
export function lowerAutoScale(): number | null {
  const s = useQualityState()
  if (s.setting.value !== 'auto') return null
  if (!canLowerAutoScale(s.autoScale.value)) return null
  s.autoScale.value = Math.max(AUTO_SCALE_MIN, nextLowerAutoScale(s.autoScale.value))
  return s.autoScale.value
}

/** Auto mode: raise render resolution one step when FPS has headroom (null if maxed). */
export function raiseAutoScale(): number | null {
  const s = useQualityState()
  if (s.setting.value !== 'auto') return null
  if (s.autoScale.value >= 1 - 0.001) return null
  s.autoScale.value = nextHigherAutoScale(s.autoScale.value)
  return s.autoScale.value
}

export function resetQualityState(): void {
  state = null
}
