import { ref, type Ref } from 'vue'
import { flashlightConfig } from '~/config/three/flashlight.config'
import { playFlashlightClick } from '~/utils/audio/sfx'

interface FlashlightState {
  enabled: Ref<boolean>
  brightness: Ref<number>
}

let state: FlashlightState | null = null
let suspendedValue: boolean | null = null
let zoneLocked = false
let zoneSavedState: boolean | null = null

export function useFlashlightState(): FlashlightState {
  if (!state) {
    state = {
      enabled: ref(flashlightConfig.startsOn),
      brightness: ref(flashlightConfig.brightness.start)
    }
  }
  return state
}

export function toggleFlashlight(): void {
  if (zoneLocked) return
  const s = useFlashlightState()
  s.enabled.value = !s.enabled.value
  playFlashlightClick(s.enabled.value)
}

export function setFlashlightEnabled(enabled: boolean): void {
  if (zoneLocked) return
  const s = useFlashlightState()
  if (s.enabled.value !== enabled) {
    s.enabled.value = enabled
    playFlashlightClick(enabled)
  }
}

/** Absolute brightness for the touch slider (clamped to the wheel bounds). */
export function setFlashlightBrightness(value: number): number {
  const { brightness } = useFlashlightState()
  const { min, max } = flashlightConfig.brightness
  const safe = Number.isFinite(value) ? value : brightness.value
  const next = Math.round(Math.min(max, Math.max(min, safe)) * 100) / 100
  brightness.value = next
  return next
}

export function adjustFlashlightBrightness(direction: 1 | -1): number {
  const { brightness } = useFlashlightState()
  const { min, max, step } = flashlightConfig.brightness
  const next = Math.min(max, Math.max(min, brightness.value + direction * step))
  brightness.value = Math.round(next * 100) / 100
  return brightness.value
}

export function suspendFlashlightForInspection(): void {
  const s = useFlashlightState()
  if (suspendedValue !== null) return
  suspendedValue = s.enabled.value
  s.enabled.value = false
}

export function restoreFlashlightAfterInspection(): void {
  if (suspendedValue === null) return
  useFlashlightState().enabled.value = zoneLocked ? false : suspendedValue
  suspendedValue = null
}

/**
 * Window-gallery zone lock. While the player is inside the window zone the
 * flashlight is dead and every toggle path is barred; on exiting — backward
 * or forward — the light returns to whatever state the player had before.
 */
export function setWindowZoneLock(active: boolean): void {
  if (active === zoneLocked) return
  zoneLocked = active
  const s = useFlashlightState()
  if (active) {
    zoneSavedState = s.enabled.value
    suspendedValue = null
    if (s.enabled.value) playFlashlightClick(false)
    s.enabled.value = false
  } else {
    const restored = zoneSavedState ?? false
    zoneSavedState = null
    if (s.enabled.value !== restored) playFlashlightClick(restored)
    s.enabled.value = restored
  }
}

export function isWindowZoneLock(): boolean {
  return zoneLocked
}

export function resetFlashlightState(): void {
  state = null
  suspendedValue = null
  zoneLocked = false
  zoneSavedState = null
}
