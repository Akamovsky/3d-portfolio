import type { PostProcessingConfig } from './types'

export const postprocessingConfig: PostProcessingConfig = {
  enabled: true,
  bloom: {
    // Threshold sits safely above illuminated surfaces (desk, paper, walls)
    // so specular and diffuse reflections never bloom into blinding glare.
    // Only actual emissive light sources (flashlight lens ~6, neon tube ~3.2-5) bloom.
    strength: 0.85,
    radius: 0.35,
    threshold: 2.8
  }
}
