import { describe, it, expect, vi } from 'vitest'
import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { createComposer } from '~/utils/three/createComposer'
import { postprocessingConfig } from '~/config/three/postprocessing.config'

// EffectComposer only reads size/pixel ratio at construction, so a stub
// renderer lets the whole chain (targets, passes) run without a WebGL context.
function stubRenderer(): THREE.WebGLRenderer & { render: ReturnType<typeof vi.fn>; setRenderTarget: ReturnType<typeof vi.fn> } {
  return {
    getPixelRatio: () => 1,
    getSize: (target: THREE.Vector2) => target.set(1280, 720),
    render: vi.fn(),
    setRenderTarget: vi.fn()
  } as unknown as THREE.WebGLRenderer & { render: ReturnType<typeof vi.fn>; setRenderTarget: ReturnType<typeof vi.fn> }
}

describe('post-processing composer (bloom pipeline)', () => {
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera()
  const renderer = stubRenderer()
  const rig = createComposer(renderer, scene, camera)

  it('builds the linear-lighting chain: render → bloom → output', () => {
    expect(rig.composer.passes).toHaveLength(3)
    expect(rig.composer.passes[0]).toBeInstanceOf(RenderPass)
    expect(rig.composer.passes[1]).toBeInstanceOf(UnrealBloomPass)
    expect(rig.composer.passes[2]).toBeInstanceOf(OutputPass)
  })

  it('binds bloom parameters from config', () => {
    expect(rig.bloomPass.strength).toBeCloseTo(postprocessingConfig.bloom.strength)
    expect(rig.bloomPass.radius).toBeCloseTo(postprocessingConfig.bloom.radius)
    expect(rig.bloomPass.threshold).toBeCloseTo(postprocessingConfig.bloom.threshold)
  })

  it('keeps the render target in HDR half-float so bloom works on linear values', () => {
    expect(rig.composer.renderTarget1.texture.type).toBe(THREE.HalfFloatType)
  })

  it('propagates resizes to every pass', () => {
    const spy = vi.spyOn(rig.bloomPass, 'setSize')
    rig.setSize(320, 240)
    expect(spy).toHaveBeenCalledWith(320, 240)
    spy.mockRestore()
  })

  it('supports quality bloom resolution caps and disabling the pass', () => {
    const spy = vi.spyOn(rig.bloomPass, 'setSize')
    rig.setSize(1280, 720)
    expect(spy).toHaveBeenLastCalledWith(512, 288)

    rig.setBloomQuality({ enabled: true, maxWidth: 384, maxHeight: 216 })
    expect(spy).toHaveBeenLastCalledWith(384, 216)
    expect(rig.bloomPass.enabled).toBe(true)

    rig.setBloomQuality({ enabled: false, maxWidth: 384, maxHeight: 216 })
    expect(rig.bloomPass.enabled).toBe(false)

    rig.setBloomQuality({ enabled: true, maxWidth: 640, maxHeight: 360 })
    expect(rig.bloomPass.enabled).toBe(true)
    expect(spy).toHaveBeenLastCalledWith(640, 360)
    spy.mockRestore()
  })

  it('bypasses the composer with a direct render when bloom is disabled (Low)', () => {
    rig.setBloomQuality({ enabled: false, maxWidth: 256, maxHeight: 144 })
    rig.render(0.016)
    expect(renderer.setRenderTarget).toHaveBeenCalledWith(null)
    expect(renderer.render).toHaveBeenCalledWith(scene, camera)
    renderer.render.mockClear()
    rig.setBloomQuality({ enabled: true, maxWidth: 384, maxHeight: 216 })
  })

  it('disposes all passes and the composer itself', () => {
    const spy = vi.spyOn(rig.composer.passes[0] as RenderPass, 'dispose')
    rig.dispose()
    expect(spy).toHaveBeenCalled()
    spy.mockRestore()
  })

  it('is a real EffectComposer (drop-in for the render loop)', () => {
    expect(rig.composer).toBeInstanceOf(EffectComposer)
    expect(postprocessingConfig.enabled).toBe(true)
  })
})
