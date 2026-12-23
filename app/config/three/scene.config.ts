import type { SceneConfig } from './types'
import { THREE_COLORS } from './constants'

export const sceneConfig: SceneConfig = {
  backgroundColor: THREE_COLORS.background,
  fog: {
    // No distance fog: the old blue-grey fog (#0b0d12) tinted far corridor
    // walls into an opaque layer and showed through the window sky. The dark
    // interiors read better with pure-black falloff instead.
    enabled: false,
    color: THREE_COLORS.fog,
    near: 12,
    far: 55
  }
}
