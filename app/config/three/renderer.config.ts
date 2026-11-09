import type { RendererConfig } from './types'
import { RENDER } from './constants'

export const rendererConfig: RendererConfig = {
  // Canvas MSAA is dead weight: all rendering flows through the composer's
  // own HDR target, so the default framebuffer never draws.
  antialias: false,
  alpha: false,
  maxPixelRatio: RENDER.maxPixelRatio,
  shadowsEnabled: true,
  shadowMapType: 'PCFSoftShadowMap',
  toneMapping: 'ACESFilmicToneMapping',
  toneMappingExposure: RENDER.toneMappingExposure
}
