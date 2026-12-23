/**
 * Low-tier precompile light ladder.
 *
 * Low culls optional lights from the scene graph (visibility = false) to keep
 * per-fragment light loops small. Three.js bakes the visible light counts and
 * point-shadow presence into each material's shader program key, so every
 * combination reachable during play must be compiled and drawn once behind
 * the loading overlay; otherwise the first switch compiles shaders mid-frame.
 *
 * A variant's `pointCount` is the TOTAL visible point lights (the room lamp is
 * included when `roomLampShadow` is true). Shadow-free and room-lamp variants
 * are kept as separate entries because the room lamp's cube shadow map adds a
 * point-light shadow slot to the program key.
 */
export interface LowLightVariant {
  /** Flashlight spotlight visible. */
  spotOn: boolean
  /** Total visible point lights, including the room lamp when lit. */
  pointCount: number
  /** Shadow-casting room lamp (or its open-door twin) visible. */
  roomLampShadow: boolean
}

export const LOW_LIGHT_WARMUP_VARIANTS: readonly LowLightVariant[] = [
  // Corridor / gallery / spawn — room lamp off (no point shadows).
  { spotOn: true, pointCount: 0, roomLampShadow: false }, // spawn, flashlight on
  { spotOn: false, pointCount: 0, roomLampShadow: false }, // spawn, flashlight off
  { spotOn: true, pointCount: 1, roomLampShadow: false }, // arrow 1 + flashlight
  { spotOn: false, pointCount: 1, roomLampShadow: false }, // arrow 1 / paper held
  { spotOn: true, pointCount: 3, roomLampShadow: false }, // gallery lights + flashlight
  { spotOn: false, pointCount: 3, roomLampShadow: false }, // gallery lights, flashlight off
  { spotOn: false, pointCount: 4, roomLampShadow: false }, // window zone: gallery + glow
  { spotOn: true, pointCount: 4, roomLampShadow: false }, // gallery + glow + flashlight
  { spotOn: false, pointCount: 5, roomLampShadow: false }, // paper held in window zone
  // Archive-room lamp visible (cube shadow map = one point-light shadow).
  { spotOn: true, pointCount: 1, roomLampShadow: true }, // room lamp + doorway flashlight
  { spotOn: false, pointCount: 1, roomLampShadow: true }, // room lamp only
  { spotOn: false, pointCount: 2, roomLampShadow: true }, // room lamp + laser
  { spotOn: false, pointCount: 3, roomLampShadow: true }, // paper held inside room
  { spotOn: true, pointCount: 4, roomLampShadow: true }, // doorway open: lamp + gallery + flashlight
  { spotOn: false, pointCount: 4, roomLampShadow: true } // doorway open: lamp + gallery
]

/** Stable key for dedupe/coverage assertions. */
export function lowLightVariantKey(variant: LowLightVariant): string {
  return `${variant.spotOn ? 1 : 0}:${variant.pointCount}:${variant.roomLampShadow ? 1 : 0}`
}
