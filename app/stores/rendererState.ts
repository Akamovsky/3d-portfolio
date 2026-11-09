import { ref, type Ref } from 'vue'
import { DEFAULT_VIEWPORT } from '~/config/three'

export type RendererStatus = 'idle' | 'ready' | 'error'

export interface ViewportSize {
  width: number
  height: number
}

interface RendererState {
  status: Ref<RendererStatus>
  errorMessage: Ref<string | null>
  viewport: Ref<ViewportSize>
  pixelRatio: Ref<number>
  fps: Ref<number>
}

let state: RendererState | null = null

export function useRendererState(): RendererState {
  if (!state) {
    state = {
      status: ref<RendererStatus>('idle'),
      errorMessage: ref<string | null>(null),
      viewport: ref<ViewportSize>({ ...DEFAULT_VIEWPORT }),
      pixelRatio: ref(1),
      fps: ref(0)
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

export function setFps(fps: number): void {
  const s = useRendererState()
  s.fps.value = Math.round(fps)
}

export function resetRendererState(): void {
  state = null
}
