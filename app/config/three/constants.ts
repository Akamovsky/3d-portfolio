export const THREE_COLORS = {
  background: 0x0b0d12,
  fog: 0x0b0d12,
  // Vintage incandescent tint — pure-white ambient read clinical against
  // the warm-yellow practicals.
  ambient: 0xffe2c0,
  directional: 0xffe2c0,
  hemisphereSky: 0xbfd4ff,
  hemisphereGround: 0x2b2417
} as const

export const RENDER = {
  // Render at 1x device pixels; the composer's multisampled (MSAA) target
  // below restores edge quality for a fraction of the DPR fill-rate cost.
  maxPixelRatio: 1,
  toneMappingExposure: 1
} as const

export const DEFAULT_VIEWPORT = {
  width: 1,
  height: 1
} as const
