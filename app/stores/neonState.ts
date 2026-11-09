import { ref, type Ref } from 'vue'
import { playNeonIgnition } from '~/utils/audio/sfx'

export type NeonState = 'off' | 'activating' | 'on'

interface NeonStore {
  neon: Ref<NeonState>
  arrow1: Ref<NeonState>
  arrow2: Ref<NeonState>
  fluorescent: Ref<NeonState>
}

let state: NeonStore | null = null

export function useNeonState(): NeonStore {
  if (!state) {
    state = {
      neon: ref<NeonState>('off'),
      arrow1: ref<NeonState>('off'), // Arrow 1 is strictly OFF by default
      arrow2: ref<NeonState>('off'),
      fluorescent: ref<NeonState>('off')
    }
  }
  return state
}

/**
 * Stage 1: Called when the player picks up the paper and returns it to the desk.
 * Turns ON the first arrow indicator to guide the player down the hallway.
 */
export function activateArrow1(): void {
  const s = useNeonState()
  if (s.arrow1.value === 'off' && s.fluorescent.value === 'off') {
    s.arrow1.value = 'activating'
    playNeonIgnition()
  }
}

/**
 * Called when Arrow 1 finishes its activation flicker: locks it into steady ON.
 */
export function setArrow1On(): void {
  const s = useNeonState()
  if (s.arrow1.value === 'activating') {
    s.arrow1.value = 'on'
  }
}

/**
 * Stage 2 (Gallery Phase):
 * Triggered ONLY after the player passes the first arrow toward the second stage:
 * - First arrow turns OFF
 * - Second arrow (at entrance to the new hallway) turns ON
 * - Overhead fluorescent light turns ON
 */
export function activateGalleryPhase(): void {
  const s = useNeonState()
  if (s.fluorescent.value === 'off') {
    s.arrow1.value = 'off'
    s.arrow2.value = 'activating'
    s.fluorescent.value = 'activating'
    s.neon.value = 'activating'
    playNeonIgnition()
  }
}

export function setArrow2On(): void {
  const s = useNeonState()
  if (s.arrow2.value === 'activating') {
    s.arrow2.value = 'on'
  }
}

export function setFluorescentOn(): void {
  const s = useNeonState()
  if (s.fluorescent.value === 'activating') {
    s.fluorescent.value = 'on'
  }
}

export function activateNeon(): void {
  const s = useNeonState()
  if (s.arrow1.value === 'off' && s.fluorescent.value === 'off') {
    activateArrow1()
  } else if (s.fluorescent.value === 'off') {
    activateGalleryPhase()
  }
}

export function setNeonState(next: NeonState): void {
  const s = useNeonState()
  s.neon.value = next
  s.arrow2.value = next
  s.fluorescent.value = next
  if (next === 'on' || next === 'activating') {
    s.arrow1.value = 'off'
  }
}

export function resetNeonState(): void {
  state = null
}
