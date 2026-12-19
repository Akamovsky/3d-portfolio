import { ref, type Ref } from 'vue'
import {
  DEFAULT_QUALITY_SETTING,
  QUALITY_STORAGE_KEY,
  isQualitySetting,
  type QualityPresetName
} from '~/config/three/quality.config'

interface QualityState {
  /** Persisted Settings choice: 'low' or 'high'. */
  setting: Ref<QualityPresetName>
  /** Preset currently rendered on screen. */
  effective: Ref<QualityPresetName>
}

let state: QualityState | null = null

function readStoredSetting(): QualityPresetName {
  if (typeof window === 'undefined') return DEFAULT_QUALITY_SETTING
  try {
    const raw = window.localStorage.getItem(QUALITY_STORAGE_KEY)
    return isQualitySetting(raw) ? raw : DEFAULT_QUALITY_SETTING
  } catch {
    return DEFAULT_QUALITY_SETTING
  }
}

function persistSetting(setting: QualityPresetName): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(QUALITY_STORAGE_KEY, setting)
  } catch {
    // Private mode — the choice still applies for this session.
  }
}

export function useQualityState(): QualityState {
  if (!state) {
    const initial = readStoredSetting()
    state = {
      setting: ref<QualityPresetName>(initial),
      effective: ref<QualityPresetName>(initial)
    }
  }
  return state
}

/** Called once the renderer exists: sync the effective preset to the setting. */
export function initializeQuality(): QualityPresetName {
  const s = useQualityState()
  s.effective.value = s.setting.value
  return s.effective.value
}

/** Persists the quality mode (the caller reloads so materials rebuild cleanly). */
export function setQualitySetting(next: QualitySettingInput): boolean {
  if (!isQualitySetting(next)) return false
  const s = useQualityState()
  if (s.setting.value === next) return false
  s.setting.value = next
  s.effective.value = next
  persistSetting(next)
  return true
}

type QualitySettingInput = QualityPresetName | string | null | undefined

export function resetQualityState(): void {
  state = null
}
