import { describe, it, expect, beforeEach } from 'vitest'
import {
  useRendererState,
  setRendererStatus,
  setViewport,
  setPixelRatio,
  setFps,
  setLoadingProgress,
  LOADING_STAGES,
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

  it('tracks staged loading progress for the full-page loader', () => {
    const state = useRendererState()
    expect(state.loading.value).toEqual({ stage: 0, percent: 0 })
    expect(LOADING_STAGES.length).toBeGreaterThanOrEqual(4)
    setLoadingProgress(2, 45)
    expect(state.loading.value).toEqual({ stage: 2, percent: 45 })
    setLoadingProgress(LOADING_STAGES.length - 1, 100)
    expect(state.loading.value.percent).toBe(100)
  })

  it('sets pixel ratio and rounds fps', () => {
    setPixelRatio(2)
    setFps(59.8)
    const state = useRendererState()
    expect(state.pixelRatio.value).toBe(2)
    expect(state.fps.value).toBe(60)
  })
})
