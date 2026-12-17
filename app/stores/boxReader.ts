import { ref, type Ref } from 'vue'

/**
 * Laser-pointer crate reader: which crate the beam is hovering (per-frame)
 * and which one's reader panel is open (click-to-read).
 */
interface BoxReaderState {
  hovered: Ref<number | null>
  open: Ref<number | null>
}

let state: BoxReaderState | null = null

export function useBoxReader(): BoxReaderState {
  if (!state) {
    state = {
      hovered: ref<number | null>(null),
      open: ref<number | null>(null)
    }
  }
  return state
}

/** Hint visibility: the hover prompt hides while the reader panel is open. */
export function useBoxHintVisible(): { open: Ref<number | null> } {
  return useBoxReader()
}

export function setBoxHovered(index: number | null): void {
  useBoxReader().hovered.value = index
}

export function openBoxReader(index: number): void {
  useBoxReader().open.value = index
  // Release the captured cursor so links inside the panel are clickable
  // (desktop; touch has no lock to release). E/click re-locks next play.
  if (
    typeof document !== 'undefined' &&
    document.pointerLockElement &&
    typeof document.exitPointerLock === 'function'
  ) {
    document.exitPointerLock()
  }
}

export function closeBoxReader(): void {
  useBoxReader().open.value = null
}
