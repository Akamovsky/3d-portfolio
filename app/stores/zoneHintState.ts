import { ref, type Ref } from 'vue'

/** World zones whose items get a small "what is this?" HUD label nearby. */
export type ZoneHintId = 'about' | 'skills' | 'career' | 'projects'

interface ZoneHintState {
  zone: Ref<ZoneHintId | null>
}

let state: ZoneHintState | null = null

export function useZoneHintState(): ZoneHintState {
  if (!state) {
    state = { zone: ref<ZoneHintId | null>(null) }
  }
  return state
}

/** Called every frame from the tick driver with the resolved nearby zone. */
export function setZoneHint(zone: ZoneHintId | null): void {
  const s = useZoneHintState()
  if (s.zone.value !== zone) {
    s.zone.value = zone
  }
}

export function resetZoneHintState(): void {
  state = null
}
