import { ref, type Ref } from 'vue'
import {
  DEFAULT_QUALITY_SETTING,
  QUALITY_STORAGE_KEY,
  isQualitySetting,
  nextLowerQuality,
  type QualityPresetName,
  type QualitySetting
} from '~/config/three/quality.config'

interface QualityState {
  /** User preference: manual preset or 'auto' (detected + adaptive tier). */
  setting: Ref<QualitySetting>
  /** Preset currently rendered on screen. */
  effective: Ref<QualityPresetName>
  /** Hardware-detected starting preset used while setting === 'auto'. */
  autoBase: Ref<QualityPresetName>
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
      effective: ref<QualityPresetName>('high'),
      autoBase: ref<QualityPresetName>('medium')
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

/**
 * Called once the renderer exists: records the detected base tier and
 * resolves the effective preset (manual/HIGH override wins, otherwise detected).
 */
export function initializeQuality(detected: QualityPresetName): QualityPresetName {
  const s = useQualityState()
  s.autoBase.value = detected
  s.effective.value = effectiveQuality(s.setting.value, detected)
  return s.effective.value
}

/** Manual selection from Settings (or back to Auto). Persists on device. */
export function setQualitySetting(next: QualitySetting): void {
  if (!isQualitySetting(next)) return
  const s = useQualityState()
  s.setting.value = next
  persistSetting(next)
  s.effective.value = effectiveQuality(next, s.autoBase.value)
}

/**
 * Adaptive Auto mode: step the effective tier down (high → medium → low)
 * when FPS stays below target. Manual choices are never touched.
 */
export function downgradeAutoQuality(): boolean {
  const s = useQualityState()
  if (s.setting.value !== 'auto') return false
  const lower = nextLowerQuality(s.effective.value)
  if (!lower) return false
  s.effective.value = lower
  return true
}

export function resetQualityState(): void {
  state = null
}
