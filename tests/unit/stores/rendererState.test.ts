import { describe, it, expect, beforeEach } from 'vitest'
import {
  useRendererState,
  setRendererStatus,
  setViewport,
  setPixelRatio,
  setFps,
  resetRendererState
} from '~/stores/rendererState'

describe('rendererState', () => {
  beforeEach(() => {
    resetRendererState()
  })

  it('initializes with default values', () => {
    const state = useRendererState()
    expect(state.status.value).toBe('idle')
    expect(state.errorMessage.value).toBeNull()
    expect(state.viewport.value).toEqual({ width: 1, height: 1 })
    expect(state.pixelRatio.value).toBe(1)
    expect(state.fps.value).toBe(0)
  })

  it('returns the same instance (singleton)', () => {
    const a = useRendererState()
    const b = useRendererState()
    expect(a).toBe(b)
  })

  it('sets status with optional error message', () => {
    setRendererStatus('error', 'boom')
    const state = useRendererState()
    expect(state.status.value).toBe('error')
    expect(state.errorMessage.value).toBe('boom')

    setRendererStatus('ready')
    expect(state.status.value).toBe('ready')
    expect(state.errorMessage.value).toBeNull()
  })

  it('sets viewport as a copy', () => {
    setViewport({ width: 800, height: 600 })
    const state = useRendererState()
    expect(state.viewport.value).toEqual({ width: 800, height: 600 })
  })

  it('sets pixel ratio and rounds fps', () => {
    setPixelRatio(2)
    setFps(59.8)
    const state = useRendererState()
    expect(state.pixelRatio.value).toBe(2)
    expect(state.fps.value).toBe(60)
  })
})
