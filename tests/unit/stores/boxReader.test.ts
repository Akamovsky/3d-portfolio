import { describe, it, expect, beforeEach, vi } from 'vitest'
import {
  useBoxReader,
  useBoxHintVisible,
  setBoxHovered,
  openBoxReader,
  closeBoxReader
} from '~/stores/boxReader'

describe('box reader store', () => {
  beforeEach(() => {
    setBoxHovered(null)
    closeBoxReader()
  })

  it('starts with nothing hovered and nothing open', () => {
    const s = useBoxReader()
    expect(s.hovered.value).toBeNull()
    expect(s.open.value).toBeNull()
  })

  it('is a singleton shared across callers', () => {
    expect(useBoxReader()).toBe(useBoxReader())
    setBoxHovered(2)
    expect(useBoxReader().hovered.value).toBe(2)
  })

  it('setBoxHovered tracks the beam target and clears on null', () => {
    setBoxHovered(4)
    expect(useBoxReader().hovered.value).toBe(4)
    setBoxHovered(0)
    expect(useBoxReader().hovered.value).toBe(0)
    setBoxHovered(null)
    expect(useBoxReader().hovered.value).toBeNull()
  })

  it('openBoxReader opens a crate and closeBoxReader closes it', () => {
    openBoxReader(3)
    expect(useBoxReader().open.value).toBe(3)
    closeBoxReader()
    expect(useBoxReader().open.value).toBeNull()
  })

  it('opening another crate switches the panel without a close step', () => {
    openBoxReader(1)
    openBoxReader(5)
    expect(useBoxReader().open.value).toBe(5)
  })

  it('hover and open are independent: the beam keeps tracking while reading', () => {
    openBoxReader(2)
    setBoxHovered(4)
    const s = useBoxReader()
    expect(s.open.value).toBe(2)
    expect(s.hovered.value).toBe(4)
    // Closing the panel must not disturb the hover channel.
    closeBoxReader()
    expect(s.hovered.value).toBe(4)
  })

  it('useBoxHintVisible shares the same open ref (hint hides while reading)', () => {
    const hint = useBoxHintVisible()
    expect(hint.open).toBe(useBoxReader().open)
    openBoxReader(0)
    expect(hint.open.value).toBe(0)
  })

  it('opening a crate keeps pointer lock captured (in-world sheet, no DOM panel)', () => {
    const exitSpy = vi.fn()
    Object.defineProperty(document, 'pointerLockElement', {
      configurable: true,
      get: () => ({})
    })
    ;(document as unknown as { exitPointerLock: () => void }).exitPointerLock = exitSpy
    try {
      openBoxReader(1)
      expect(useBoxReader().open.value).toBe(1)
      expect(exitSpy).not.toHaveBeenCalled()
    } finally {
      Object.defineProperty(document, 'pointerLockElement', {
        configurable: true,
        get: () => null
      })
      ;(document as unknown as { exitPointerLock?: unknown }).exitPointerLock = undefined
    }
  })
})
