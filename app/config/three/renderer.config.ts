import type { RendererConfig } from './types'
import { RENDER } from './constants'

export const rendererConfig: RendererConfig = {
  // Canvas MSAA is dead weight: all rendering flows through the composer's
  // own HDR target, so the default framebuffer never draws.
  antialias: false,
  alpha: false,
  maxPixelRatio: RENDER.maxPixelRatio,
  shadowsEnabled: true,
  // PCFSoftShadowMap was deprecated in three 0.185 and silently falls back to
  // PCFShadowMap, so asking for it only produced a console warning every load.
  // Declare the type that actually renders.
  shadowMapType: 'PCFShadowMap',
  toneMapping: 'ACESFilmicToneMapping',
  toneMappingExposure: RENDER.toneMappingExposure
}
