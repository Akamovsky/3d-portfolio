import { describe, it, expect } from 'vitest'
import { useTvState, setActiveWindow } from '~/stores/tvState'

describe('tvState', () => {
  it('tracks the window in front of the player', () => {
    const s = useTvState()
    expect(s.activeWindow.value).toBeNull()
    setActiveWindow(2)
    expect(s.activeWindow.value).toBe(2)
    setActiveWindow(null)
    expect(s.activeWindow.value).toBeNull()
  })

  it('is a singleton shared across callers', () => {
    setActiveWindow(1)
    expect(useTvState()).toBe(useTvState())
    expect(useTvState().activeWindow.value).toBe(1)
    setActiveWindow(null)
  })
})
