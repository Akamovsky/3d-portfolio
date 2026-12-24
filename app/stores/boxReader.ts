import { ref, type Ref } from 'vue'

/**
 * Laser-pointer archive crate state: which crate the beam is hovering
 * (per-frame) and which crate is currently open in the world (click-to-open:
 * the crate slides forward, its lid leans aside and the project sheet is
 * revealed inside — no DOM overlay).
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

/** Hint visibility: the hover prompt hides while a crate is open. */
export function useBoxHintVisible(): { open: Ref<number | null> } {
  return useBoxReader()
}

export function setBoxHovered(index: number | null): void {
  useBoxReader().hovered.value = index
}

export function openBoxReader(index: number): void {
  // Pointer lock stays captured: the project sheet lives in the 3D world and
  // its link is opened with Enter (desktop) or the touch link pill, so there
  // is no DOM panel to free the cursor for.
  useBoxReader().open.value = index
}

export function closeBoxReader(): void {
  useBoxReader().open.value = null
}
