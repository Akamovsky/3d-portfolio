import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue'

export interface FullscreenControl {
  /** True while the document is in fullscreen (synced with Esc / F11). */
  isFullscreen: Ref<boolean>
  /** Enter fullscreen; silently stays windowed when unavailable/rejected. */
  enterFullscreen: () => Promise<void>
  /** Toggle in/out of fullscreen. */
  toggleFullscreen: () => Promise<void>
}

/**
 * Shared Fullscreen API wrapper used by the desktop fullscreen button and
 * the touch fullscreen button. Listens to `fullscreenchange` so the icon
 * and aria state follow the real browser state (Esc, F11, gesture exits),
 * and swallows the rejected promises browsers return when activation is
 * missing or the API is unsupported (iPhone Safari).
 */
export function useFullscreen(): FullscreenControl {
  const isFullscreen = ref(false)

  function onChange(): void {
    isFullscreen.value =
      typeof document !== 'undefined' && document.fullscreenElement !== null
  }

  async function enterFullscreen(): Promise<void> {
    try {
      if (document.fullscreenElement) return
      if (typeof document.documentElement.requestFullscreen !== 'function') return
      await document.documentElement.requestFullscreen()
    } catch {
      // Rejected (no transient activation — e.g. rotating without a recent
      // tap) or unsupported: stay windowed and let the button try next tap.
    }
  }

  async function toggleFullscreen(): Promise<void> {
    try {
      if (document.fullscreenElement) {
        if (typeof document.exitFullscreen === 'function') await document.exitFullscreen()
      } else {
        await enterFullscreen()
      }
    } catch {
      // Stay windowed.
    }
  }

  onMounted(() => {
    onChange()
    document.addEventListener('fullscreenchange', onChange)
  })

  onBeforeUnmount(() => {
    document.removeEventListener('fullscreenchange', onChange)
  })

  return { isFullscreen, enterFullscreen, toggleFullscreen }
}
