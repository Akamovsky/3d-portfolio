import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue'
import { isPortraitViewport, isTouchOnlyDevice } from '~/utils/input/touchControls'

export interface TouchMode {
  /** Coarse pointer + no hover: phones/tablets that need touch controls. */
  touchOnly: Ref<boolean>
  /** Viewport is portrait (touch devices must rotate to landscape). */
  portrait: Ref<boolean>
}

/**
 * Reactive touch/landscape detection shared by the touch layer and the
 * HUD hints (which swap "Press E / LEFT CLICK" wording on touch).
 * Updates on mount, resize, orientation change and the orientation
 * media query, so rotating the device flips the gate live.
 */
export function useTouchMode(): TouchMode {
  const touchOnly = ref(false)
  const portrait = ref(false)
  let portraitQuery: MediaQueryList | null = null

  function update(): void {
    if (typeof window === 'undefined') return
    touchOnly.value = isTouchOnlyDevice()
    portrait.value = isPortraitViewport(window.innerWidth, window.innerHeight)
  }

  function onQueryChange(): void {
    update()
  }

  onMounted(() => {
    update()
    window.addEventListener('resize', update)
    window.addEventListener('orientationchange', update)
    portraitQuery = window.matchMedia?.('(orientation: portrait)') ?? null
    // addEventListener is the modern API; addListener is the fallback for
    // the oldest mobile Safari still in the wild.
    if (portraitQuery) {
      if (typeof portraitQuery.addEventListener === 'function') {
        portraitQuery.addEventListener('change', onQueryChange)
      } else {
        portraitQuery.addListener(onQueryChange)
      }
    }
  })

  onBeforeUnmount(() => {
    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', update)
      window.removeEventListener('orientationchange', update)
    }
    if (portraitQuery) {
      if (typeof portraitQuery.removeEventListener === 'function') {
        portraitQuery.removeEventListener('change', onQueryChange)
      } else {
        portraitQuery.removeListener(onQueryChange)
      }
      portraitQuery = null
    }
  })

  return { touchOnly, portrait }
}
