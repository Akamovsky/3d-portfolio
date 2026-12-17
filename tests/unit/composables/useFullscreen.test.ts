import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { useFullscreen, type FullscreenControl } from '~/composables/useFullscreen'

/**
 * Shared Fullscreen API wrapper behind both the desktop fullscreen button
 * and the touch fullscreen button: requests/exits, follows the real browser
 * state via `fullscreenchange` (Esc/F11), stays inert when the API rejects
 * or is missing, and cleans up its listener.
 */
describe('useFullscreen (desktop + touch fullscreen state)', () => {
  let fsElement: Element | null = null
  let requestSpy: ReturnType<typeof vi.fn>
  let exitSpy: ReturnType<typeof vi.fn>
  let control: FullscreenControl | null = null
  let wrapper: VueWrapper | null = null
  let origRequest: PropertyDescriptor | undefined
  let origExit: PropertyDescriptor | undefined

  beforeEach(() => {
    fsElement = null
    control = null
    wrapper = null
    Object.defineProperty(document, 'fullscreenElement', {
      configurable: true,
      get: () => fsElement
    })
    requestSpy = vi.fn(async () => {
      fsElement = document.documentElement
      document.dispatchEvent(new Event('fullscreenchange'))
    })
    exitSpy = vi.fn(async () => {
      fsElement = null
      document.dispatchEvent(new Event('fullscreenchange'))
    })
    origRequest = Object.getOwnPropertyDescriptor(document.documentElement, 'requestFullscreen')
    origExit = Object.getOwnPropertyDescriptor(document, 'exitFullscreen')
    Object.defineProperty(document.documentElement, 'requestFullscreen', {
      configurable: true,
      writable: true,
      value: requestSpy
    })
    Object.defineProperty(document, 'exitFullscreen', {
      configurable: true,
      writable: true,
      value: exitSpy
    })
  })

  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
    control = null
    fsElement = null
    if (origRequest) {
      Object.defineProperty(document.documentElement, 'requestFullscreen', origRequest)
    } else {
      delete (document.documentElement as unknown as { requestFullscreen?: unknown })
        .requestFullscreen
    }
    if (origExit) {
      Object.defineProperty(document, 'exitFullscreen', origExit)
    } else {
      delete (document as unknown as { exitFullscreen?: unknown }).exitFullscreen
    }
  })

  function mountControl(): FullscreenControl {
    const Comp = defineComponent({
      setup() {
        control = useFullscreen()
        return () => h('div')
      }
    })
    wrapper = mount(Comp)
    return control as unknown as FullscreenControl
  }

  it('toggles in and out of fullscreen and tracks the browser state', async () => {
    const fs = mountControl()
    expect(fs.isFullscreen.value).toBe(false)

    await fs.toggleFullscreen()
    expect(requestSpy).toHaveBeenCalledTimes(1)
    expect(fs.isFullscreen.value).toBe(true)

    await fs.toggleFullscreen()
    expect(exitSpy).toHaveBeenCalledTimes(1)
    expect(fs.isFullscreen.value).toBe(false)
  })

  it('follows external fullscreenchange events (Esc / F11)', () => {
    const fs = mountControl()
    fsElement = document.documentElement
    document.dispatchEvent(new Event('fullscreenchange'))
    expect(fs.isFullscreen.value).toBe(true)

    fsElement = null
    document.dispatchEvent(new Event('fullscreenchange'))
    expect(fs.isFullscreen.value).toBe(false)
  })

  it('stays windowed without throwing when the API is missing or rejects', async () => {
    Object.defineProperty(document.documentElement, 'requestFullscreen', {
      configurable: true,
      writable: true,
      value: undefined
    })
    const missing = mountControl()
    await expect(missing.toggleFullscreen()).resolves.toBeUndefined()
    expect(missing.isFullscreen.value).toBe(false)
    wrapper?.unmount()
    wrapper = null

    Object.defineProperty(document.documentElement, 'requestFullscreen', {
      configurable: true,
      writable: true,
      value: vi.fn(async () => {
        throw new Error('no transient activation')
      })
    })
    const rejected = mountControl()
    await expect(rejected.toggleFullscreen()).resolves.toBeUndefined()
    expect(rejected.isFullscreen.value).toBe(false)
  })

  it('removes its fullscreenchange listener on unmount', () => {
    const fs = mountControl()
    wrapper?.unmount()
    wrapper = null
    fsElement = document.documentElement
    document.dispatchEvent(new Event('fullscreenchange'))
    expect(fs.isFullscreen.value).toBe(false)
  })
})
