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
import { closeBoxReader, openBoxReader, setBoxHovered, useBoxReader } from '~/stores/boxReader'
import { setSocialLinkHovered } from '~/stores/socialLinkState'
import { setActiveWindow } from '~/stores/tvState'
import { useLocaleState } from '~/stores/localeState'
import { getProjects } from '~~/content/localized'
import { enabledSocialLinks } from '~~/content/social'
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

  it('touch empty contextAction is dead while the laser is equipped', () => {
    mountControls(true)
    locked = null
    const { enabled } = useFlashlightState()
    actions!.contextAction()
    expect(enabled.value).toBe(true)
  })

  // Brightness stays a desktop wheel feature (no touch button by design —
  // the touch screen keeps only joystick / RUN / ACT / fullscreen).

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

  it('touch contextAction opens and closes the crate from hover', () => {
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

  it('E opens a hovered crate and closes it on the next press', () => {
    resetInteractionState()
    closeBoxReader()
    setBoxHovered(null)
    const canvas = mountControls(true)
    locked = canvas
    setBoxHovered(4)
    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', bubbles: true }))
    expect(useBoxReader().open.value).toBe(4)
    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', bubbles: true }))
    expect(useBoxReader().open.value).toBe(null)
  })

  it('Enter opens the open crate project link; touch openBoxLink does the same', () => {
    resetInteractionState()
    closeBoxReader()
    setBoxHovered(null)
    mountControls(true)
    locked = null
    const openSpy = vi.fn()
    const originalOpen = window.open
    window.open = openSpy as unknown as typeof window.open
    try {
      const project = getProjects(useLocaleState().locale.value)[0]
      expect(project?.link).toBeTruthy()
      openBoxReader(0)
      document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', bubbles: true }))
      expect(openSpy).toHaveBeenCalledTimes(1)
      expect(openSpy).toHaveBeenCalledWith(
        project!.link,
        '_blank',
        expect.stringContaining('noopener')
      )
      actions!.openBoxLink()
      expect(openSpy).toHaveBeenCalledTimes(2)
      closeBoxReader()
      // No crate open: the link action is inert, and Enter falls through to
      // the TV link check (also inactive here) without opening anything.
      actions!.openBoxLink()
      document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', bubbles: true }))
      expect(openSpy).toHaveBeenCalledTimes(2)
    } finally {
      window.open = originalOpen
      closeBoxReader()
    }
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
      // GitHub is the live plaque; Telegram/LinkedIn carry no URL yet.
      const githubIndex = enabledSocialLinks().findIndex((l) => l.id === 'github')
      expect(githubIndex).toBeGreaterThanOrEqual(0)
      setSocialLinkHovered(githubIndex)
      actions!.contextAction()
      expect(openSpy).toHaveBeenCalledTimes(1)
      expect(openSpy).toHaveBeenCalledWith(
        enabledSocialLinks()[githubIndex]!.url,
        '_blank',
        expect.stringContaining('noopener')
      )
    } finally {
      window.open = originalOpen
      setSocialLinkHovered(null)
    }
  })

  it('touch contextAction on a no-data social plaque is inert (no tab, no light toggle)', () => {
    resetInteractionState()
    closeBoxReader()
    setBoxHovered(null)
    // Flashlight in hand: a fall-through to toggleFlashlight() would turn it off.
    mountControls(false)
    locked = null
    const openSpy = vi.fn()
    const originalOpen = window.open
    window.open = openSpy as unknown as typeof window.open
    const { enabled } = useFlashlightState()
    expect(enabled.value).toBe(true)
    try {
      for (const id of ['telegram', 'linkedin']) {
        const index = enabledSocialLinks().findIndex((l) => l.id === id)
        expect(index).toBeGreaterThanOrEqual(0)
        setSocialLinkHovered(index)
        actions!.contextAction()
        expect(openSpy).not.toHaveBeenCalled()
        expect(enabled.value).toBe(true)
      }
    } finally {
      window.open = originalOpen
      setSocialLinkHovered(null)
    }
  })

  it('pointerdown on UI chrome inside the container neither locks nor activates', () => {
    const container = document.createElement('div')
    const canvas = document.createElement('canvas')
    const button = document.createElement('button')
    container.append(canvas, button)
    document.body.appendChild(container)
    const lockSpy = vi.fn()
    ;(container as unknown as { requestPointerLock: () => void }).requestPointerLock = lockSpy
    const target = ref<HTMLElement | null>(container)
    const instance = ref<ThreeSceneInstance | null>({
      laser: { equipped: false }
    } as unknown as ThreeSceneInstance)
    const Comp = defineComponent({
      setup() {
        usePlayerControls(target, instance)
        return () => h('div')
      }
    })
    wrapper = mount(Comp)
    locked = null
    const { enabled } = useFlashlightState()
    button.dispatchEvent(
      new MouseEvent('pointerdown', { button: 0, bubbles: true, cancelable: true })
    )
    expect(lockSpy).not.toHaveBeenCalled()
    expect(enabled.value).toBe(true)
    canvas.dispatchEvent(
      new MouseEvent('pointerdown', { button: 0, bubbles: true, cancelable: true })
    )
    expect(lockSpy).toHaveBeenCalledTimes(1)
  })

  it('arrow keys scroll the TV, Enter opens its link, vertical touch drag scrolls instead of looking', () => {
    const scrollSpy = vi.fn()
    const openSpy = vi.fn()
    const originalOpen = window.open
    window.open = openSpy as unknown as typeof window.open
    const container = document.createElement('div')
    document.body.appendChild(container)
    const target = ref<HTMLElement | null>(container)
    const instance = ref<ThreeSceneInstance | null>({
      laser: { equipped: false },
      player: { look: { yaw: 0, pitch: 0 } },
      environment: {
        windows: {
          scrollActiveTvText: scrollSpy,
          activeTvLink: () => 'https://example.com/copperleaf'
        }
      }
    } as unknown as ThreeSceneInstance)
    const Comp = defineComponent({
      setup() {
        actions = usePlayerControls(target, instance)
        return () => h('div')
      }
    })
    wrapper = mount(Comp)
    setActiveWindow(0)
    try {
      document.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowDown' }))
      expect(scrollSpy).toHaveBeenCalledWith(1)
      document.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowUp' }))
      expect(scrollSpy).toHaveBeenCalledWith(-1)
      document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter' }))
      expect(openSpy).toHaveBeenCalledWith(
        'https://example.com/copperleaf',
        '_blank',
        expect.stringContaining('noopener')
      )
      scrollSpy.mockClear()
      actions!.lookBy(0, -60)
      expect(scrollSpy).toHaveBeenCalledWith(1)
      const look = (
        instance.value as unknown as { player: { look: { yaw: number } } }
      ).player.look
      expect(look.yaw).toBe(0)
      actions!.lookBy(30, 0)
      expect(look.yaw).not.toBe(0)
    } finally {
      setActiveWindow(null)
      window.open = originalOpen
    }
  })
})