import { describe, it, expect, beforeEach, vi } from 'vitest'

// jsdom in this harness exposes no usable localStorage; install a minimal
// stub before the quality store evaluates its persisted preference.
vi.hoisted(() => {
  const store = new Map<string, string>()
  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, String(v))
      },
      removeItem: (k: string) => {
        store.delete(k)
      },
      clear: () => store.clear(),
      key: (i: number) => [...store.keys()][i] ?? null,
      get length() {
        return store.size
      }
    }
  })
})
import * as THREE from 'three'
import {
  AUTO_SCALE_MIN,
  QUALITY_PRESETS,
  QUALITY_STORAGE_KEY,
  canLowerAutoScale,
  detectQualityPreset,
  isQualitySetting,
  nextHigherAutoScale,
  nextLowerAutoScale,
  nextLowerQuality,
  resolveQualityPixelRatio
} from '~/config/three/quality.config'
import {
  downgradeAutoQuality,
  effectiveRenderScale,
  initializeQuality,
  lowerAutoScale,
  raiseAutoScale,
  resetQualityState,
  setQualitySetting,
  useQualityState
} from '~/stores/qualityState'
import { applyQualityPreset } from '~/utils/three/quality'
import type { ThreeSceneInstance } from '~/composables/useThreeScene'

describe('quality config + detection', () => {
  it('detects software renderers and weak touch devices as low', () => {
    expect(detectQualityPreset({ rendererName: 'Google SwiftShader', touchOnly: false })).toBe('low')
    expect(
      detectQualityPreset({ hardwareConcurrency: 4, deviceMemory: 4, touchOnly: true })
    ).toBe('low')
    expect(
      detectQualityPreset({ hardwareConcurrency: 4, deviceMemory: 8, touchOnly: true })
    ).toBe('low')
  })

  it('picks medium for typical phones and desktop fallbacks', () => {
    expect(
      detectQualityPreset({ hardwareConcurrency: 8, deviceMemory: 8, touchOnly: true })
    ).toBe('medium')
    expect(
      detectQualityPreset({ hardwareConcurrency: 4, deviceMemory: 4, touchOnly: false })
    ).toBe('medium')
    expect(
      detectQualityPreset({ rendererName: 'Intel UHD Graphics', hardwareConcurrency: 4, deviceMemory: 4, touchOnly: false })
    ).toBe('medium')
    // Integrated Intel stays Medium even on many-core laptops with plenty of
    // shared RAM (the GPU's memory bandwidth is the real bottleneck).
    expect(
      detectQualityPreset({ rendererName: 'Intel(R) Iris(R) Xe Graphics', hardwareConcurrency: 16, deviceMemory: 16, touchOnly: false })
    ).toBe('medium')
    expect(
      detectQualityPreset({ rendererName: 'Mesa softpipe', hardwareConcurrency: 16, deviceMemory: 16, touchOnly: false })
    ).toBe('low')
    expect(
      detectQualityPreset({ rendererName: 'llvmpipe (LLVM 15.0.7, 256 bits)', hardwareConcurrency: 16, deviceMemory: 16, touchOnly: false })
    ).toBe('low')
    // Integrated AMD stays Medium even on a strong CPU / large shared RAM.
    expect(
      detectQualityPreset({ rendererName: 'AMD Radeon(TM) Graphics', hardwareConcurrency: 16, deviceMemory: 16, touchOnly: false })
    ).toBe('medium')
    // Phones peak at Medium in Auto (High stays a manual choice).
    expect(
      detectQualityPreset({ rendererName: 'Apple GPU', hardwareConcurrency: 6, deviceMemory: 8, touchOnly: true })
    ).toBe('medium')
  })

  it('picks high for strong desktop GPUs / CPUs', () => {
    expect(
      detectQualityPreset({ rendererName: 'NVIDIA GeForce RTX 4070', touchOnly: false })
    ).toBe('high')
    expect(
      detectQualityPreset({ rendererName: 'Apple M2', touchOnly: false })
    ).toBe('high')
    expect(
      detectQualityPreset({ hardwareConcurrency: 12, deviceMemory: 16, touchOnly: false })
    ).toBe('high')
  })

  it('steps presets down one level at a time and stops at low', () => {
    expect(nextLowerQuality('high')).toBe('medium')
    expect(nextLowerQuality('medium')).toBe('low')
    expect(nextLowerQuality('low')).toBeNull()
  })

  it('resolves pixel ratios against each preset cap (clamped 0.5..cap)', () => {
    expect(resolveQualityPixelRatio(3, false, 'low')).toBe(0.75)
    expect(resolveQualityPixelRatio(3, true, 'low')).toBe(0.75)
    expect(resolveQualityPixelRatio(0.3, false, 'low')).toBe(0.5)
    expect(resolveQualityPixelRatio(3, false, 'medium')).toBe(1)
    expect(resolveQualityPixelRatio(3, true, 'medium')).toBe(1)
    expect(resolveQualityPixelRatio(1.5, true, 'medium')).toBe(1)
    expect(resolveQualityPixelRatio(3, false, 'high')).toBe(2)
    expect(resolveQualityPixelRatio(3, true, 'high')).toBe(2)
    expect(resolveQualityPixelRatio(Number.NaN, false, 'medium')).toBe(1)
    // Auto resolution scale multiplies the clamped base (floor 0.4).
    expect(resolveQualityPixelRatio(2, false, 'medium', 0.75)).toBe(0.75)
    expect(resolveQualityPixelRatio(2, false, 'low', 0.6)).toBeCloseTo(0.45, 5)
    expect(resolveQualityPixelRatio(2, false, 'high', 0.6)).toBeCloseTo(1.2, 5)
    expect(resolveQualityPixelRatio(0.3, false, 'low', 0.6)).toBe(0.4)
  })

  it('steps the auto resolution scale within bounds', () => {
    expect(nextLowerAutoScale(1)).toBe(0.85)
    expect(nextLowerAutoScale(0.65)).toBe(AUTO_SCALE_MIN)
    expect(nextLowerAutoScale(0.6)).toBe(AUTO_SCALE_MIN)
    expect(nextHigherAutoScale(0.6)).toBe(0.67)
    expect(nextHigherAutoScale(0.97)).toBe(1)
    expect(canLowerAutoScale(0.6)).toBe(false)
    expect(canLowerAutoScale(0.85)).toBe(true)
  })

  it('validates stored settings', () => {
    expect(isQualitySetting('auto')).toBe(true)
    expect(isQualitySetting('high')).toBe(true)
    expect(isQualitySetting('ultra')).toBe(false)
    expect(isQualitySetting(null)).toBe(false)
  })
})

describe('quality store (manual + adaptive auto)', () => {
  beforeEach(() => {
    window.localStorage.removeItem(QUALITY_STORAGE_KEY)
    resetQualityState()
  })

  it('defaults to auto and resolves to the detected base', () => {
    const s = useQualityState()
    expect(s.setting.value).toBe('auto')
    expect(initializeQuality('medium')).toBe('medium')
    expect(s.effective.value).toBe('medium')
  })

  it('manual override wins over detection and persists', () => {
    initializeQuality('high')
    setQualitySetting('low')
    const s = useQualityState()
    expect(s.effective.value).toBe('low')
    expect(window.localStorage.getItem(QUALITY_STORAGE_KEY)).toBe('low')

    resetQualityState()
    expect(useQualityState().setting.value).toBe('low')
    expect(initializeQuality('high')).toBe('low')
  })

  it('switching back to auto restores the detected base and re-arms adaptation', () => {
    const s = useQualityState()
    initializeQuality('high')
    setQualitySetting('auto')
    expect(s.effective.value).toBe('high')
    expect(downgradeAutoQuality()).toBe(true)
    expect(s.effective.value).toBe('medium')
    setQualitySetting('low')
    setQualitySetting('auto')
    expect(s.effective.value).toBe('high')
  })

  it('adaptive downgrade only applies in auto mode and steps high → medium → low', () => {
    const s = useQualityState()
    initializeQuality('high')
    expect(downgradeAutoQuality()).toBe(true)
    expect(s.effective.value).toBe('medium')
    expect(downgradeAutoQuality()).toBe(true)
    expect(s.effective.value).toBe('low')
    expect(downgradeAutoQuality()).toBe(false)

    setQualitySetting('high')
    expect(downgradeAutoQuality()).toBe(false)
    expect(s.effective.value).toBe('high')
  })

  it('auto resolution scale adapts only in auto mode and resets on manual selection', () => {
    const s = useQualityState()
    initializeQuality('high')
    expect(effectiveRenderScale()).toBe(1)
    expect(lowerAutoScale()).toBe(0.85)
    expect(s.autoScale.value).toBe(0.85)
    expect(effectiveRenderScale()).toBe(0.85)
    expect(lowerAutoScale()).toBe(0.7)
    expect(lowerAutoScale()).toBe(AUTO_SCALE_MIN)
    expect(lowerAutoScale()).toBeNull()
    expect(raiseAutoScale()).toBe(0.67)
    expect(raiseAutoScale()).toBe(0.74)

    // Stepping the tier down carries the resolution floor over (never jumps
    // the rendered pixel count back up), only the tier effects get lighter.
    expect(downgradeAutoQuality()).toBe(true)
    expect(s.effective.value).toBe('medium')
    expect(s.autoScale.value).toBe(0.74)
    expect(downgradeAutoQuality()).toBe(true)
    expect(s.effective.value).toBe('low')
    expect(s.autoScale.value).toBe(0.74)
    // Back to auto with fresh resolution on manual selection.
    setQualitySetting('auto')
    expect(s.effective.value).toBe('high')
    expect(s.autoScale.value).toBe(1)
    expect(lowerAutoScale()).toBe(0.85)

    // Manual selection pins scale at 1 and ignores auto scaling calls.
    setQualitySetting('high')
    expect(s.autoScale.value).toBe(1)
    expect(effectiveRenderScale()).toBe(1)
    expect(lowerAutoScale()).toBeNull()
    expect(raiseAutoScale()).toBeNull()
    expect(s.autoScale.value).toBe(1)
  })
})

describe('applyQualityPreset', () => {
  it('applies bloom quality and shadow sizes, flagging shadow re-creation', () => {
    const flashShadow = {
      mapSize: new THREE.Vector2(1024, 1024),
      map: null,
      needsUpdate: false
    }
    const lampShadow = {
      mapSize: new THREE.Vector2(512, 512),
      map: null,
      needsUpdate: false
    }
    const bloomCalls: unknown[] = []
    const instance = {
      post: {
        setBloomQuality: (quality: unknown) => bloomCalls.push(quality)
      },
      flashlight: { light: { shadow: flashShadow } },
      environment: { room: { roomLamp: { shadow: lampShadow } } }
    } as unknown as ThreeSceneInstance

    applyQualityPreset(instance, 'low')
    expect(bloomCalls[0]).toEqual(QUALITY_PRESETS.low.bloom)
    expect(flashShadow.mapSize.toArray()).toEqual([512, 512])
    expect(flashShadow.needsUpdate).toBe(true)
    expect(lampShadow.mapSize.toArray()).toEqual([256, 256])
    expect(lampShadow.needsUpdate).toBe(true)

    flashShadow.needsUpdate = false
    applyQualityPreset(instance, 'high')
    expect(bloomCalls[1]).toEqual(QUALITY_PRESETS.high.bloom)
    expect(flashShadow.mapSize.toArray()).toEqual([1024, 1024])
    expect(flashShadow.needsUpdate).toBe(true)
    expect(lampShadow.mapSize.toArray()).toEqual([512, 512])
    applyQualityPreset(instance, 'medium')
    expect(flashShadow.mapSize.toArray()).toEqual([768, 768])
    expect(lampShadow.mapSize.toArray()).toEqual([384, 384])
    expect(flashShadow.needsUpdate).toBe(true)
    applyQualityPreset(instance, 'high')
    // Applying the same preset again is a no-op for the shadow buffers.
    flashShadow.needsUpdate = false
    lampShadow.needsUpdate = false
    applyQualityPreset(instance, 'high')
    expect(flashShadow.needsUpdate).toBe(false)
    expect(lampShadow.needsUpdate).toBe(false)
  })
})
