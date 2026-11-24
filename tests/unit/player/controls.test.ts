import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { usePlayerControls } from '~/composables/usePlayerControls'
import { useFlashlightState, resetFlashlightState } from '~/stores/flashlightState'
import type { ThreeSceneInstance } from '~/composables/useThreeScene'

/**
 * Regression for the archive-room click bug: with the LASER equipped, an
 * empty-space click (or F) fell through to toggleFlashlight(), flipping the
 * holstered flashlight and playing its on/off switch sound inside the room.
 * The device toggle must be dead while the laser is in hand.
 */
describe('flashlight toggle gating while the laser is equipped', () => {
  let locked: Element | null = null
  let wrapper: VueWrapper | null = null

  function mountControls(laserEquipped: boolean): HTMLCanvasElement {
    const canvas = document.createElement('canvas')
    document.body.appendChild(canvas)
    // jsdom has no pointer lock: stub the request (the document getter is
    // driven by `locked` below so the handler treats the canvas as locked).
    ;(canvas as unknown as { requestPointerLock: () => void }).requestPointerLock = () => {}
    const target = ref<HTMLElement | null>(canvas)
    const instance = ref<ThreeSceneInstance | null>({
      laser: { equipped: laserEquipped }
    } as unknown as ThreeSceneInstance)
    const Comp = defineComponent({
      setup() {
        usePlayerControls(target, instance)
        return () => h('div')
      }
    })
    wrapper = mount(Comp)
    locked = canvas
    return canvas
  }

  const click = (el: Element) =>
    el.dispatchEvent(
      new MouseEvent('pointerdown', { button: 0, bubbles: true, cancelable: true })
    )
  const pressF = () =>
    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyF', bubbles: true }))

  beforeEach(() => {
    resetFlashlightState()
    Object.defineProperty(document, 'pointerLockElement', {
      configurable: true,
      get: () => locked
    })
  })

  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
    locked = null
    document.body.innerHTML = ''
  })

  it('empty-space click with the laser equipped leaves the flashlight and its sound untouched', () => {
    const canvas = mountControls(true)
    const { enabled } = useFlashlightState()
    expect(enabled.value).toBe(true)
    click(canvas)
    expect(enabled.value).toBe(true)
  })

  it('empty-space click with the flashlight in hand still toggles it', () => {
    const canvas = mountControls(false)
    const { enabled } = useFlashlightState()
    expect(enabled.value).toBe(true)
    click(canvas)
    expect(enabled.value).toBe(false)
  })

  it('F is dead while the laser is equipped, live otherwise', () => {
    mountControls(true)
    const { enabled } = useFlashlightState()
    pressF()
    expect(enabled.value).toBe(true)
    wrapper?.unmount()
    wrapper = null
    mountControls(false)
    pressF()
    expect(enabled.value).toBe(false)
  })
})