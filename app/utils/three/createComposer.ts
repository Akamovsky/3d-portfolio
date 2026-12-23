import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { postprocessingConfig } from '~/config/three/postprocessing.config'

export interface PostProcessingRig {
  composer: EffectComposer
  bloomPass: UnrealBloomPass
  setSize: (width: number, height: number) => void
  setPixelRatio: (pixelRatio: number) => void
  /** Enable/disable bloom and cap its internal render resolution. */
  setBloomQuality: (quality: {
    enabled: boolean
    maxWidth: number
    maxHeight: number
  }) => void
  /** True while frames flow through the HDR composer (bloom on). */
  isBloomEnabled: () => boolean
  /**
   * Render one frame: the full composer chain when bloom is enabled, or a
   * direct forward render to the canvas when bloom is off (Low preset) —
   * skipping the HDR target + output pass entirely.
   */
  render: (dt: number) => void
  dispose: () => void
}

/**
 * Linear-lighting post-processing chain:
 * RenderPass keeps the scene in linear HDR (no tone mapping is applied when
 * rendering into the composer's target), UnrealBloomPass extracts everything
 * above `threshold` (physical emissive intensities like the flashlight lens),
 * and OutputPass finally applies the renderer's tone mapping + sRGB output.
 */
export function createComposer(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera
): PostProcessingRig {
  const cfg = postprocessingConfig
  // Single-sample HalfFloat target avoids costly WebGL2 MSAA blit resolves
  // every frame during post-processing passes.
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType
  }))

  composer.addPass(new RenderPass(scene, camera))

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(1, 1),
    cfg.bloom.strength,
    cfg.bloom.radius,
    cfg.bloom.threshold
  )
  composer.addPass(bloomPass)

  composer.addPass(new OutputPass())

  let viewportWidth = 1
  let viewportHeight = 1
  let pixelRatio = 1
  let bloomEnabled = postprocessingConfig.enabled
  let bloomMaxWidth = 512
  let bloomMaxHeight = 288

  function applyBloomSize() {
    if (!bloomEnabled) return
    const physW = Math.max(1, viewportWidth * pixelRatio)
    const physH = Math.max(1, viewportHeight * pixelRatio)
    // Bloom is fundamentally an optical low-frequency halo. Clamping its
    // internal resolution keeps the 12-15 downsample/blur passes cheap on
    // high-DPI/4K displays with no perceptible loss in bloom softness.
    const scale = Math.min(1, bloomMaxWidth / physW, bloomMaxHeight / physH)
    const bloomW = Math.max(1, Math.round(physW * scale))
    const bloomH = Math.max(1, Math.round(physH * scale))
    bloomPass.setSize(bloomW, bloomH)
  }

  function setSize(width: number, height: number) {
    viewportWidth = width
    viewportHeight = height
    composer.setSize(width, height)
    applyBloomSize()
  }

  function setPixelRatio(nextPixelRatio: number) {
    pixelRatio = nextPixelRatio
    composer.setPixelRatio(nextPixelRatio)
    applyBloomSize()
  }

  function setBloomQuality(quality: {
    enabled: boolean
    maxWidth: number
    maxHeight: number
  }) {
    bloomEnabled = quality.enabled && postprocessingConfig.enabled
    bloomPass.enabled = bloomEnabled
    bloomMaxWidth = quality.maxWidth
    bloomMaxHeight = quality.maxHeight
    applyBloomSize()
  }

  function render(dt: number) {
    if (bloomEnabled) {
      composer.render(dt)
    } else {
      renderer.setRenderTarget(null)
      renderer.render(scene, camera)
    }
  }

  function dispose() {
    for (const pass of composer.passes) pass.dispose?.()
    composer.dispose()
  }

  return {
    composer,
    bloomPass,
    setSize,
    setPixelRatio,
    setBloomQuality,
    isBloomEnabled: () => bloomEnabled,
    render,
    dispose
  }
}
