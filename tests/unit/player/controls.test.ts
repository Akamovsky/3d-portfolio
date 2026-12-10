import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { usePlayerControls, type PlayerControlActions } from '~/composables/usePlayerControls'
import { useFlashlightState, resetFlashlightState } from '~/stores/flashlightState'
import {
  resetInteractionState,
  setPaperInteractable,
  useInteractionState
} from '~/stores/interactionState'
import { closeBoxReader, setBoxHovered, useBoxReader } from '~/stores/boxReader'
import { setSocialLinkHovered } from '~/stores/socialLinkState'
import { enabledSocialLinks } from '~/config/content/socialLinks.config'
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
  let actions: PlayerControlActions | null = null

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
        actions = usePlayerControls(target, instance)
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

  // Touch path: the ACT/LIGHT/brightness buttons call the returned actions
  // with NO pointer lock held. These pin that they replay the same gated
  // semantics as click/F/wheel, not a parallel implementation.

  it('touch contextAction toggles the flashlight with no pointer lock', () => {
    mountControls(false)
    locked = null
    const { enabled } = useFlashlightState()
    actions!.contextAction()
    expect(enabled.value).toBe(false)
    actions!.contextAction()
    expect(enabled.value).toBe(true)
  })

  it('touch deviceToggle and empty contextAction are dead while the laser is equipped', () => {
    mountControls(true)
    locked = null
    const { enabled } = useFlashlightState()
    actions!.deviceToggleAction()
    expect(enabled.value).toBe(true)
    actions!.contextAction()
    expect(enabled.value).toBe(true)
  })

  it('touch brightnessAction steps only with the flashlight in hand', () => {
    mountControls(false)
    locked = null
    const { brightness } = useFlashlightState()
    actions!.brightnessAction(1)
    expect(brightness.value).toBeCloseTo(1.15, 5)
    actions!.brightnessAction(-1)
    expect(brightness.value).toBe(1)
    wrapper?.unmount()
    wrapper = null
    mountControls(true)
    locked = null
    actions!.brightnessAction(1)
    expect(brightness.value).toBe(1)
  })

  it('touch contextAction picks up and puts back the paper', () => {
    resetInteractionState()
    closeBoxReader()
    mountControls(false)
    locked = null
    setPaperInteractable(true)
    const { paper } = useInteractionState()
    actions!.contextAction()
    expect(paper.value).toBe('held')
    actions!.contextAction()
    expect(paper.value).toBe('onDesk')
  })

  it('touch contextAction opens and closes the crate reader from hover', () => {
    resetInteractionState()
    closeBoxReader()
    setBoxHovered(null)
    mountControls(true)
    locked = null
    setBoxHovered(2)
    actions!.contextAction()
    expect(useBoxReader().open.value).toBe(2)
    actions!.contextAction()
    expect(useBoxReader().open.value).toBe(null)
  })

  it('touch contextAction opens the hovered social link in a new tab', () => {
    resetInteractionState()
    closeBoxReader()
    setBoxHovered(null)
    mountControls(true)
    locked = null
    const openSpy = vi.fn()
    const originalOpen = window.open
    window.open = openSpy as unknown as typeof window.open
    try {
      setSocialLinkHovered(0)
      actions!.contextAction()
      expect(openSpy).toHaveBeenCalledTimes(1)
      expect(openSpy).toHaveBeenCalledWith(
        enabledSocialLinks()[0]!.url,
        '_blank',
        expect.stringContaining('noopener')
      )
    } finally {
      window.open = originalOpen
      setSocialLinkHovered(null)
    }
  })
})