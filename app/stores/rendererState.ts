import { ref, type Ref } from 'vue'
import { DEFAULT_VIEWPORT } from '~/config/three'

type RendererStatus = 'idle' | 'ready' | 'error'

interface ViewportSize {
  width: number
  height: number
}

/** Loading stages shown by the full-page loader, in init() order. */
export const LOADING_STAGES = [
  'Creating the scene',
  'Building corridor & room',
  'Assembling player & devices',
  'Loading models & textures',
  'Wiring world targets',
  'Warming up shaders'
] as const

interface LoadingState {
  stage: number
  percent: number
}

interface RendererState {
  status: Ref<RendererStatus>
  errorMessage: Ref<string | null>
  viewport: Ref<ViewportSize>
  pixelRatio: Ref<number>
  fps: Ref<number>
  loading: Ref<LoadingState>
}

let state: RendererState | null = null

export function useRendererState(): RendererState {
  if (!state) {
    state = {
      status: ref<RendererStatus>('idle'),
      errorMessage: ref<string | null>(null),
      viewport: ref<ViewportSize>({ ...DEFAULT_VIEWPORT }),
      pixelRatio: ref(1),
      fps: ref(0),
      loading: ref<LoadingState>({ stage: 0, percent: 0 })
    }
  }
  return state
}

export function setRendererStatus(status: RendererStatus, message: string | null = null): void {
  const s = useRendererState()
  s.status.value = status
  s.errorMessage.value = message
}

export function setViewport(size: ViewportSize): void {
  const s = useRendererState()
  s.viewport.value = { ...size }
}

export function setPixelRatio(ratio: number): void {
  const s = useRendererState()
  s.pixelRatio.value = ratio
}

export function setLoadingProgress(stage: number, percent: number): void {
  useRendererState().loading.value = { stage, percent }
}

export function setFps(fps: number): void {
  const s = useRendererState()
  s.fps.value = Math.round(fps)
}

export function resetRendererState(): void {
  state = null
}
