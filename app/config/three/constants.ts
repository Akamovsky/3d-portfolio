export const THREE_COLORS = {
  // Pure black sky/void: matches the starfield's black backdrop and removes
  // the blue-grey haze that showed as an opaque layer at corridor ends/sky.
  background: 0x000000,
  fog: 0x000000,
  // Vintage incandescent tint — pure-white ambient read clinical against
  // the warm-yellow practicals.
  ambient: 0xffe2c0,
  directional: 0xffe2c0,
  hemisphereSky: 0xbfd4ff,
  hemisphereGround: 0x2b2417
} as const

export const RENDER = {
  // Desktop renders at 1x device pixels; touch devices override this cap
  // with playerConfig.touch.maxPixelRatio (2) via resolvePixelRatio() —
  // a 1x framebuffer upscaled onto a DPR 2–3 phone panel is unreadable.
  maxPixelRatio: 1,
  toneMappingExposure: 1
} as const

export const DEFAULT_VIEWPORT = {
  width: 1,
  height: 1
} as const
