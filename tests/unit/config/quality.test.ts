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
import { applyQualityPreset } from '~/utils/three/quality'
import { createRoom } from '~/utils/three/objects/room/createRoom'
import type { ThreeSceneInstance } from '~/composables/useThreeScene'

describe('two graphics quality modes (Low optimized / High original)', () => {
  it('exposes exactly Low and High, defaulting to High', () => {
    expect(DEFAULT_QUALITY_SETTING).toBe('high')
    expect(QUALITY_SETTINGS).toEqual(['low', 'high'])
    expect(Object.keys(QUALITY_PRESETS).sort()).toEqual(['high', 'low'])
    // Both modes keep crisp native 2× pixel ratio and bloom on.
    for (const preset of Object.values(QUALITY_PRESETS)) {
      expect(preset.maxPixelRatio.desktop).toBe(2)
      expect(preset.maxPixelRatio.touch).toBe(2)
      expect(preset.bloom.enabled).toBe(true)
      expect(preset.roomLampShadowSize).toBe(512)
      expect(preset.flashlightShadowSize).toBe(1024)
    }
    // Low lightens flashlight shadow updates/range; High keeps every-frame full range.
    expect(QUALITY_PRESETS.low.flashlightShadowIntervalMs).toBeGreaterThan(0)
    expect(QUALITY_PRESETS.low.flashlightShadowFar).toBeLessThan(
      QUALITY_PRESETS.high.flashlightShadowFar
    )
    expect(QUALITY_PRESETS.high.flashlightShadowIntervalMs).toBe(0)
  })

  it('resolves pixel ratios identically across modes (clamped 0.5..2)', () => {
    for (const preset of ['low', 'high'] as const) {
      expect(resolveQualityPixelRatio(3, false, preset)).toBe(2)
      expect(resolveQualityPixelRatio(3, true, preset)).toBe(2)
      expect(resolveQualityPixelRatio(1.5, true, preset)).toBe(1.5)
      expect(resolveQualityPixelRatio(0.3, false, preset)).toBe(0.5)
      expect(resolveQualityPixelRatio(1, false, preset)).toBe(1)
      expect(resolveQualityPixelRatio(Number.NaN, false, preset)).toBe(1)
    }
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
      camera: { far: 40, updateProjectionMatrix: vi.fn() }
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

    applyQualityPreset(instance, 'low')
    expect(bloomCalls[0]).toEqual(QUALITY_PRESETS.low.bloom)
    expect(flashShadow.camera.far).toBe(QUALITY_PRESETS.low.flashlightShadowFar)
    expect(flashShadow.camera.updateProjectionMatrix).toHaveBeenCalled()

    applyQualityPreset(instance, 'high')
    expect(flashShadow.camera.far).toBe(QUALITY_PRESETS.high.flashlightShadowFar)
    expect(bloomCalls[1]).toEqual(QUALITY_PRESETS.high.bloom)
    expect(lampShadow.mapSize.toArray()).toEqual([512, 512])
    expect(openLampShadow.mapSize.toArray()).toEqual([512, 512])
    // Applying High again to identical shadow sizes is a shadow-buffer no-op.
    flashShadow.needsUpdate = false
    lampShadow.needsUpdate = false
    openLampShadow.needsUpdate = false
    applyQualityPreset(instance, 'high')
    expect(flashShadow.needsUpdate).toBe(false)
    expect(lampShadow.needsUpdate).toBe(false)
    expect(openLampShadow.needsUpdate).toBe(false)
  })
})
