import type { LightingConfig } from './types'
import { THREE_COLORS } from './constants'

export const lightingConfig: LightingConfig = {
  ambient: {
    color: THREE_COLORS.ambient,
    intensity: 0.03
  }
}
