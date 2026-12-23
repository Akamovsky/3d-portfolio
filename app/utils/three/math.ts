import * as THREE from 'three'
import type { Vector3Config, ToneMappingName, ShadowMapName } from '~/config/three/types'

/** True only under Vitest (unit tests swap GLB loads for proxy meshes).
 *  Replaces `process.env` checks — this browser bundle has no @types/node,
 *  and Vite provides MODE statically in every environment that runs it. */
export const isTestEnv = import.meta.env.MODE === 'test'

export function toVector3(v: Vector3Config): THREE.Vector3 {
  return new THREE.Vector3(v.x, v.y, v.z)
}

const TONE_MAPPING_MAP: Record<ToneMappingName, THREE.ToneMapping> = {
  NoToneMapping: THREE.NoToneMapping,
  LinearToneMapping: THREE.LinearToneMapping,
  ReinhardToneMapping: THREE.ReinhardToneMapping,
  CineonToneMapping: THREE.CineonToneMapping,
  ACESFilmicToneMapping: THREE.ACESFilmicToneMapping,
  AgXToneMapping: THREE.AgXToneMapping,
  NeutralToneMapping: THREE.NeutralToneMapping
}

const SHADOW_MAP_MAP: Record<ShadowMapName, THREE.ShadowMapType> = {
  BasicShadowMap: THREE.BasicShadowMap,
  PCFShadowMap: THREE.PCFShadowMap,
  PCFSoftShadowMap: THREE.PCFSoftShadowMap,
  VSMShadowMap: THREE.VSMShadowMap
}

export function resolveToneMapping(name: ToneMappingName): THREE.ToneMapping {
  return TONE_MAPPING_MAP[name]
}

export function resolveShadowMapType(name: ShadowMapName): THREE.ShadowMapType {
  return SHADOW_MAP_MAP[name]
}

/** Low mode uses single-tap Basic shadows; High keeps the configured type. */
export function resolveLowOrConfiguredShadowMapType(
  configured: ShadowMapName,
  lowGraphics: boolean
): THREE.ShadowMapType {
  return lowGraphics ? THREE.BasicShadowMap : resolveShadowMapType(configured)
}

export function clampPixelRatio(ratio: number, max: number): number {
  return Math.min(Math.max(ratio, 1), max)
}

export function computeAspect(width: number, height: number): number {
  if (width <= 0 || height <= 0) return 1
  return width / height
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

export function degToRad(degrees: number): number {
  return (degrees * Math.PI) / 180
}
