import type { SceneConfig } from './types'
import { THREE_COLORS } from './constants'

export const sceneConfig: SceneConfig = {
  backgroundColor: THREE_COLORS.background,
  fog: {
    enabled: true,
    color: THREE_COLORS.fog,
    near: 12,
    far: 55
  }
}
