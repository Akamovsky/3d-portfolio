import { ref, type Ref } from 'vue'

/**
 * Which gallery window's TV the player is currently in front of (index
 * into windowItems, null when away). The tick stamps it from the
 * windows rig's activeIndex every frame; TvTip and the controls'
 * keyboard/ACT handlers read it for TV scroll/link actions. The company
 * text itself lives on the 3D TV screen — there is no DOM popup.
 */
interface TvState {
  activeWindow: Ref<number | null>
}

let state: TvState | null = null

export function useTvState(): TvState {
  if (!state) {
    state = { activeWindow: ref<number | null>(null) }
  }
  return state
}

export function setActiveWindow(index: number | null): void {
  const s = useTvState()
  if (s.activeWindow.value !== index) {
    s.activeWindow.value = index
  }
}
