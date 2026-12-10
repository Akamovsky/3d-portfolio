import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick } from 'vue'
import { useTouchMode } from '~/composables/useTouchMode'

/**
 * The reactive half of touch detection: the landscape gate and the HUD
 * wording both read these refs, so a resize/rotate must flip them live.
 */
describe('useTouchMode', () => {
  let wrapper: VueWrapper | null = null

  function stubDevice(opts: { touch: boolean; width: number; height: number }) {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: opts.width })
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: opts.height })
    const portraitQuery = opts.height > opts.width
    window.matchMedia = vi.fn((query: string) => ({
      matches: query.includes('orientation: portrait')
        ? portraitQuery
        : opts.touch,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(() => true)
    })) as unknown as typeof window.matchMedia
  }

  function mountMode(): VueWrapper {
    const Comp = defineComponent({
      setup() {
        const { touchOnly, portrait } = useTouchMode()
        return () => h('div', `${touchOnly.value}/${portrait.value}`)
      }
    })
    return mount(Comp)
  }

  beforeEach(() => {
    wrapper = null
  })

  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
    vi.restoreAllMocks()
  })

  it('reports touch + landscape on a sideways phone', async () => {
    stubDevice({ touch: true, width: 844, height: 390 })
    wrapper = mountMode()
    await nextTick()
    expect(wrapper.text()).toBe('true/false')
  })

  it('flips portrait live on resize (the rotate gate)', async () => {
    stubDevice({ touch: true, width: 844, height: 390 })
    wrapper = mountMode()
    await nextTick()
    expect(wrapper.text()).toBe('true/false')

    stubDevice({ touch: true, width: 390, height: 844 })
    window.dispatchEvent(new Event('resize'))
    await nextTick()
    expect(wrapper.text()).toBe('true/true')
  })

  it('never reports touch-only on a desktop pointer setup', async () => {
    stubDevice({ touch: false, width: 1280, height: 720 })
    wrapper = mountMode()
    await nextTick()
    expect(wrapper.text()).toBe('false/false')
  })
})
