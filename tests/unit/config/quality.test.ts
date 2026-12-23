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
  DEFAULT_QUALITY_SETTING,
  QUALITY_PRESETS,
  QUALITY_SETTINGS,
  QUALITY_STORAGE_KEY,
  isQualitySetting,
  resolveQualityPixelRatio
} from '~/config/three/quality.config'
import {
  initializeQuality,
  resetQualityState,
  setQualitySetting,
  useQualityState
} from '~/stores/qualityState'
import { isLowGraphics } from '~/utils/three/materialQuality'
import { resolveLowOrConfiguredShadowMapType } from '~/utils/three/math'
import { applyQualityPreset } from '~/utils/three/quality'
import { createRoom } from '~/utils/three/objects/room/createRoom'
import type { ThreeSceneInstance } from '~/composables/useThreeScene'

describe('two graphics quality modes (Low optimized / High maximum fidelity)', () => {
  it('exposes exactly Low and High, defaulting to High', () => {
    expect(DEFAULT_QUALITY_SETTING).toBe('high')
    expect(QUALITY_SETTINGS).toEqual(['low', 'high'])
    expect(Object.keys(QUALITY_PRESETS).sort()).toEqual(['high', 'low'])
    // Low: crisp up to 2x (no adaptive downscale), no bloom composer, 512/256 shadows.
    expect(QUALITY_PRESETS.low.maxPixelRatio).toEqual({ desktop: 2, touch: 2 })
    expect(QUALITY_PRESETS.low.bloom).toEqual({ enabled: false, maxWidth: 640, maxHeight: 360 })
    expect(QUALITY_PRESETS.low.flashlightShadowSize).toBe(512)
    expect(QUALITY_PRESETS.low.roomLampShadowSize).toBe(256)
    // High is strictly the full-fidelity mode: up to 3x DPR, uncapped bloom,
    // 2048 flashlight shadows, 1024 room cube shadows and every-frame updates.
    expect(QUALITY_PRESETS.high.maxPixelRatio).toEqual({ desktop: 3, touch: 3 })
    expect(QUALITY_PRESETS.high.bloom.enabled).toBe(true)
    expect(QUALITY_PRESETS.high.bloom.maxWidth).toBeGreaterThan(
      QUALITY_PRESETS.low.bloom.maxWidth
    )
    expect(QUALITY_PRESETS.low.bloom.enabled).toBe(false)
    expect(QUALITY_PRESETS.high.flashlightShadowSize).toBe(2048)
    expect(QUALITY_PRESETS.high.roomLampShadowSize).toBe(1024)
    expect(QUALITY_PRESETS.high.flashlightShadowIntervalMs).toBe(0)
    expect(QUALITY_PRESETS.high.flashlightShadowFar).toBe(40)
    // Low lightens flashlight shadow updates/range.
    expect(QUALITY_PRESETS.low.flashlightShadowIntervalMs).toBeGreaterThan(0)
    expect(QUALITY_PRESETS.low.flashlightShadowFar).toBeLessThan(
      QUALITY_PRESETS.high.flashlightShadowFar
    )
  })

  it('resolves pixel ratios against each mode cap (Low 2x, High 3x)', () => {
    // High keeps device DPR up to its 3x cap.
    expect(resolveQualityPixelRatio(1.5, true, 'high')).toBe(1.5)
    expect(resolveQualityPixelRatio(0.3, false, 'high')).toBe(0.5)
    expect(resolveQualityPixelRatio(1, false, 'high')).toBe(1)
    expect(resolveQualityPixelRatio(Number.NaN, false, 'high')).toBe(1)
    // Low is never downscaled below the cap: crisp up to 2x on phones/desktops.
    expect(resolveQualityPixelRatio(1.5, true, 'low')).toBe(1.5)
    expect(resolveQualityPixelRatio(0.3, false, 'low')).toBe(0.5)
    expect(resolveQualityPixelRatio(1, false, 'low')).toBe(1)
    expect(resolveQualityPixelRatio(Number.NaN, false, 'low')).toBe(1)
    expect(resolveQualityPixelRatio(2, false, 'low')).toBe(2)
    expect(resolveQualityPixelRatio(3, false, 'low')).toBe(2)
    expect(resolveQualityPixelRatio(3, true, 'low')).toBe(2)
    expect(resolveQualityPixelRatio(3, false, 'high')).toBe(3)
    expect(resolveQualityPixelRatio(3, true, 'high')).toBe(3)
    expect(resolveQualityPixelRatio(2, false, 'high')).toBe(2)
  })

  it('uses single-tap Basic shadows in Low and keeps configured shadows in High', () => {
    expect(resolveLowOrConfiguredShadowMapType('PCFShadowMap', false)).toBe(THREE.PCFShadowMap)
    expect(resolveLowOrConfiguredShadowMapType('PCFShadowMap', true)).toBe(
      THREE.BasicShadowMap
    )
  })

  it('validates stored settings (old Auto/Medium values are rejected)', () => {
    expect(isQualitySetting('low')).toBe(true)
    expect(isQualitySetting('high')).toBe(true)
    expect(isQualitySetting('auto')).toBe(false)
    expect(isQualitySetting('medium')).toBe(false)
    expect(isQualitySetting(null)).toBe(false)
  })
})

describe('quality store (persisted two-mode choice)', () => {
  beforeEach(() => {
    window.localStorage.removeItem(QUALITY_STORAGE_KEY)
    resetQualityState()
  })

  it('defaults to High', () => {
    const s = useQualityState()
    expect(s.setting.value).toBe('high')
    expect(s.effective.value).toBe('high')
    expect(initializeQuality()).toBe('high')
  })

  it('persists Low/High and restores on reload', () => {
    expect(setQualitySetting('low')).toBe(true)
    expect(useQualityState().setting.value).toBe('low')
    expect(window.localStorage.getItem(QUALITY_STORAGE_KEY)).toBe('low')
    expect(document.documentElement.classList.contains('quality-low')).toBe(true)
    // Selecting the same mode again is a no-op.
    expect(setQualitySetting('low')).toBe(false)
    // Invalid legacy values never persist.
    expect(setQualitySetting('auto')).toBe(false)
    expect(window.localStorage.getItem(QUALITY_STORAGE_KEY)).toBe('low')

    resetQualityState()
    expect(useQualityState().setting.value).toBe('low')
    expect(initializeQuality()).toBe('low')
    expect(setQualitySetting('high')).toBe(true)
    expect(useQualityState().effective.value).toBe('high')
  })

  it('material tier helper follows the persisted setting', () => {
    expect(isLowGraphics()).toBe(false) // default High
    setQualitySetting('low')
    expect(isLowGraphics()).toBe(true)
    setQualitySetting('high')
    expect(isLowGraphics()).toBe(false)
  })

  it('Low builds lightweight diffuse room materials; High builds original PBR', () => {
    setQualitySetting('low')
    const lowRoom = createRoom()
    const lowFloor = lowRoom.group.children.find(
      (c) => (c as THREE.Mesh).isMesh && (c as THREE.Mesh).rotation.x === -Math.PI / 2
    ) as THREE.Mesh
    expect(lowFloor.material instanceof THREE.MeshLambertMaterial).toBe(true)

    resetQualityState()
    window.localStorage.removeItem(QUALITY_STORAGE_KEY)
    const highRoom = createRoom()
    const highFloor = highRoom.group.children.find(
      (c) => (c as THREE.Mesh).isMesh && (c as THREE.Mesh).rotation.x === -Math.PI / 2
    ) as THREE.Mesh
    expect(highFloor.material instanceof THREE.MeshStandardMaterial).toBe(true)
  })
})

describe('applyQualityPreset', () => {
  it('applies bloom quality, flashlight far plane and both room-lamp shadow maps', () => {
    const flashShadow = {
      mapSize: new THREE.Vector2(1024, 1024),
      map: null,
      needsUpdate: false,
      camera: { far: 30, updateProjectionMatrix: vi.fn() }
    }
    const makeLampShadow = () => ({
      mapSize: new THREE.Vector2(512, 512),
      map: null,
      needsUpdate: false
    })
    const lampShadow = makeLampShadow()
    const openLampShadow = makeLampShadow()
    const bloomCalls: unknown[] = []
    const instance = {
      post: {
        setBloomQuality: (quality: unknown) => bloomCalls.push(quality)
      },
      flashlight: { light: { shadow: flashShadow } },
      environment: {
        room: {
          roomLamp: { shadow: lampShadow },
          roomOpenLamp: { shadow: openLampShadow }
        }
      }
    } as unknown as ThreeSceneInstance

    applyQualityPreset(instance, 'high')
    expect(bloomCalls[0]).toEqual(QUALITY_PRESETS.high.bloom)
    expect(flashShadow.camera.far).toBe(QUALITY_PRESETS.high.flashlightShadowFar)
    expect(flashShadow.camera.updateProjectionMatrix).toHaveBeenCalled()
    expect(flashShadow.mapSize.toArray()).toEqual([2048, 2048])
    expect(lampShadow.mapSize.toArray()).toEqual([1024, 1024])
    expect(openLampShadow.mapSize.toArray()).toEqual([1024, 1024])
    expect(flashShadow.needsUpdate).toBe(true)
    expect(lampShadow.needsUpdate).toBe(true)
    expect(openLampShadow.needsUpdate).toBe(true)

    applyQualityPreset(instance, 'low')
    expect(bloomCalls[1]).toEqual(QUALITY_PRESETS.low.bloom)
    expect(flashShadow.camera.far).toBe(QUALITY_PRESETS.low.flashlightShadowFar)
    expect(flashShadow.mapSize.toArray()).toEqual([512, 512])
    expect(lampShadow.mapSize.toArray()).toEqual([256, 256])
    expect(openLampShadow.mapSize.toArray()).toEqual([256, 256])
    // Applying Low again to identical shadow sizes is a shadow-buffer no-op.
    flashShadow.needsUpdate = false
    lampShadow.needsUpdate = false
    openLampShadow.needsUpdate = false
    applyQualityPreset(instance, 'low')
    expect(flashShadow.needsUpdate).toBe(false)
    expect(lampShadow.needsUpdate).toBe(false)
    expect(openLampShadow.needsUpdate).toBe(false)
  })
})
