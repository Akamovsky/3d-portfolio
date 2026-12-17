import { describe, it, expect, beforeEach, vi } from 'vitest'

// This jsdom setup exposes no usable localStorage; install a minimal stub
// BEFORE the sfx module evaluates (it reads the saved preference at import).
vi.hoisted(() => {
  const store = new Map<string, string>()
  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, String(v))
      },
      removeItem: (k: string) => {
        store.delete(k)
      },
      clear: () => store.clear(),
      key: (i: number) => [...store.keys()][i] ?? null,
      get length() {
        return store.size
      }
    }
  })
})

import {
  isMuted,
  setMuted,
  toggleMuted,
  playFootstep,
  playElectricalCrackle,
  playRollerShutter,
  playFlashlightClick,
  playNeonFlicker,
  playNeonIgnition,
  playDoorOpen,
  playDoorClose,
  resumeAudio,
  initAudio
} from '~/utils/audio/sfx'

const MUTE_KEY = 'portfolio:muted'

/**
 * Mute preference logic — the testable half of the procedural SFX engine.
 * jsdom has no AudioContext, which also exercises the engine's no-op guards
 * (every play function must survive without audio hardware).
 */
describe('sfx mute preference', () => {
  beforeEach(() => {
    window.localStorage.clear()
    setMuted(false)
  })

  it('starts unmuted with empty storage', () => {
    expect(isMuted()).toBe(false)
  })

  it('setMuted persists the choice to localStorage', () => {
    setMuted(true)
    expect(isMuted()).toBe(true)
    expect(window.localStorage.getItem(MUTE_KEY)).toBe('1')
    setMuted(false)
    expect(isMuted()).toBe(false)
    expect(window.localStorage.getItem(MUTE_KEY)).toBe('0')
  })

  it('toggleMuted flips and returns the new state', () => {
    expect(toggleMuted()).toBe(true)
    expect(isMuted()).toBe(true)
    expect(toggleMuted()).toBe(false)
    expect(isMuted()).toBe(false)
  })

  it('restores a saved mute preference on module load', async () => {
    window.localStorage.setItem(MUTE_KEY, '1')
    vi.resetModules()
    const fresh = await import('~/utils/audio/sfx')
    expect(fresh.isMuted()).toBe(true)
    // Leave the re-imported module unmuted so nothing leaks into other tests.
    fresh.setMuted(false)
  })

  it('every sound is a safe no-op without an AudioContext', () => {
    expect(() => {
      playFootstep(true)
      playFootstep(false)
      playElectricalCrackle()
      playRollerShutter(true)
      playRollerShutter(false)
      playFlashlightClick(true)
      playFlashlightClick(false)
      playNeonFlicker()
      playNeonIgnition()
      playDoorOpen()
      playDoorClose()
      resumeAudio()
      initAudio()
    }).not.toThrow()
  })
})
