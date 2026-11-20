import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import {
  clampPixelRatio,
  computeAspect,
  toVector3,
  resolveToneMapping,
  resolveShadowMapType,
  clamp,
  degToRad
} from '~/utils/three/math'
import type { ToneMappingName, ShadowMapName } from '~/config/three/types'

describe('three math utils', () => {
  it('clamps pixel ratio between 1 and max', () => {
    expect(clampPixelRatio(0.5, 2)).toBe(1)
    expect(clampPixelRatio(1.5, 2)).toBe(1.5)
    expect(clampPixelRatio(4, 2)).toBe(2)
  })

  it('computes aspect ratio and guards invalid sizes', () => {
    expect(computeAspect(1920, 1080)).toBeCloseTo(1.7777, 3)
    expect(computeAspect(0, 600)).toBe(1)
    expect(computeAspect(800, 0)).toBe(1)
    expect(computeAspect(-10, 600)).toBe(1)
  })
})

describe('vector / angle helpers', () => {
  it('toVector3 copies config components into a THREE.Vector3', () => {
    const v = toVector3({ x: 1, y: -2.5, z: 3 })
    expect(v).toBeInstanceOf(THREE.Vector3)
    expect(v.x).toBe(1)
    expect(v.y).toBe(-2.5)
    expect(v.z).toBe(3)
  })

  it('clamp bounds values on both sides', () => {
    expect(clamp(-5, 0, 1)).toBe(0)
    expect(clamp(0.5, 0, 1)).toBe(0.5)
    expect(clamp(5, 0, 1)).toBe(1)
  })

  it('degToRad converts the common angles exactly', () => {
    expect(degToRad(0)).toBe(0)
    expect(degToRad(90)).toBeCloseTo(Math.PI / 2, 10)
    expect(degToRad(180)).toBeCloseTo(Math.PI, 10)
    expect(degToRad(-45)).toBeCloseTo(-Math.PI / 4, 10)
  })
})

describe('renderer enum resolvers (config names -> THREE constants)', () => {
  it('resolves every supported tone mapping name', () => {
    const cases: [ToneMappingName, THREE.ToneMapping][] = [
      ['NoToneMapping', THREE.NoToneMapping],
      ['LinearToneMapping', THREE.LinearToneMapping],
      ['ReinhardToneMapping', THREE.ReinhardToneMapping],
      ['CineonToneMapping', THREE.CineonToneMapping],
      ['ACESFilmicToneMapping', THREE.ACESFilmicToneMapping],
      ['AgXToneMapping', THREE.AgXToneMapping],
      ['NeutralToneMapping', THREE.NeutralToneMapping]
    ]
    for (const [name, constant] of cases) {
      expect(resolveToneMapping(name)).toBe(constant)
    }
  })

  it('resolves every supported shadow map name', () => {
    const cases: [ShadowMapName, THREE.ShadowMapType][] = [
      ['BasicShadowMap', THREE.BasicShadowMap],
      ['PCFShadowMap', THREE.PCFShadowMap],
      ['PCFSoftShadowMap', THREE.PCFSoftShadowMap],
      ['VSMShadowMap', THREE.VSMShadowMap]
    ]
    for (const [name, constant] of cases) {
      expect(resolveShadowMapType(name)).toBe(constant)
    }
  })
})
