import * as THREE from 'three'
import { rendererConfig } from '~/config/three/renderer.config'
import {
  resolveLowOrConfiguredShadowMapType,
  resolveToneMapping
} from './math'
import { isLowGraphics } from './materialQuality'

// -----------------------------------------------------------------------------
// Global HDR reflection compression (one-time shader-chunk patch).
//
// Root cause it fixes: the flashlight is a physically-decaying spotlight
// (intensity 100 cd, decay 2). At point-blank range the irradiance alone
// reaches ~10,000 nits, and the desk's baked metallicRoughness map produces
// sharp GGX lobes that spike specular reflection well past 65,504 nits at
// grazing angles — the hard maximum of the composer's HalfFloat HDR target.
// Values beyond that become Inf, which the bloom mip chain then turns into
// NaN (Inf - Inf). This causes BOTH reported symptoms:
//   1. The reflected light becomes extremely intense (blinding white blob).
//   2. Drastic FPS drops that scale with the number of reflections, because
//      Inf/NaN values hit GPU slow paths while flowing through the 12-pass
//      bloom chain.
//
// IMPORTANT — why soft compression instead of a hard clamp:
// A hard `min(x, ceiling)` flattens background AND ink to the SAME value at
// close range (contrast 1:1), which made the paper text completely invisible.
// The ratio-preserving Reinhard-style curve below bounds the output to the
// ceiling asymptotically while keeping dark/light contrast intact:
//   x / (1 + x / C)  ->  ~x for small x,  ->  C for huge x.
// True emissive sources (flashlight lens ~6, neon tubes) are added AFTER this
// patch via totalEmissiveRadiance and keep blooming exactly as designed.
// -----------------------------------------------------------------------------
const REFLECTION_CEILING = 2.4

function installReflectionCompression(): void {
  const clampHeader = '// HDR reflection compression (bloom-safe, ratio-preserving)'
  if (THREE.ShaderChunk.lights_fragment_end.includes(clampHeader)) return

  THREE.ShaderChunk.lights_fragment_end += `
	${clampHeader}
	reflectedLight.directDiffuse = reflectedLight.directDiffuse / ( 1.0 + reflectedLight.directDiffuse / vec3( ${REFLECTION_CEILING.toFixed(1)} ) );
	reflectedLight.directSpecular = reflectedLight.directSpecular / ( 1.0 + reflectedLight.directSpecular / vec3( ${REFLECTION_CEILING.toFixed(1)} ) );
`
}

installReflectionCompression()

export function createRenderer(canvas: HTMLCanvasElement): THREE.WebGLRenderer {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: rendererConfig.antialias,
    alpha: rendererConfig.alpha,
    powerPreference: 'high-performance'
  })

  // Initial pixel ratio is a safe default; initStage applies the effective
  // quality preset (and the quality system updates it at runtime).
  renderer.setPixelRatio(1)
  renderer.setSize(canvas.clientWidth || 1, canvas.clientHeight || 1)
  // The composer renders several passes per frame; with autoReset on,
  // renderer.info would only ever describe the final pass. The tick
  // resets it manually once per frame (see useThreeScene.tick).
  renderer.info.autoReset = false

  renderer.shadowMap.enabled = rendererConfig.shadowsEnabled
  renderer.shadowMap.type = resolveLowOrConfiguredShadowMapType(
    rendererConfig.shadowMapType,
    isLowGraphics()
  )

  renderer.toneMapping = resolveToneMapping(rendererConfig.toneMapping)
  renderer.toneMappingExposure = rendererConfig.toneMappingExposure

  return renderer
}

export function resizeRenderer(renderer: THREE.WebGLRenderer, width: number, height: number): void {
  renderer.setSize(width, height)
}
