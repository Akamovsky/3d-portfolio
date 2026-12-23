import * as THREE from 'three'
import { useQualityState } from '~/stores/qualityState'

/**
 * Material/texture fidelity tier resolved at scene construction time.
 * The two quality modes build different material definitions (Low: diffuse
 * Lambert/Phong + lighter shadow updates; High: original full PBR/Physical
 * materials and full-resolution decorative textures). Switching quality in
 * Settings persists the choice and reloads the scene, so every constructor
 * reads a single consistent tier.
 */
export function isLowGraphics(): boolean {
  return useQualityState().setting.value === 'low'
}

/** High tier uses maximum detail filtering; Low keeps the optimized value. */
export function graphicsAnisotropy(lowValue: number, highValue = 16): number {
  return isLowGraphics() ? lowValue : highValue
}

/**
 * Convert a PBR Standard/Physical material into an equivalent diffuse
 * Lambert one for the Low tier (keeps color/emissive and their textures,
 * drops all PBR lobe/roughness/metalness cost). Used for loaded GLB models.
 */
export function downgradeStandardToLambert(
  source: THREE.MeshStandardMaterial
): THREE.MeshLambertMaterial {
  return new THREE.MeshLambertMaterial({
    name: source.name,
    color: source.color.clone(),
    map: source.map,
    emissive: source.emissive.clone(),
    emissiveMap: source.emissiveMap,
    emissiveIntensity: source.emissiveIntensity,
    transparent: source.transparent,
    opacity: source.opacity,
    alphaTest: source.alphaTest,
    side: source.side,
    vertexColors: source.vertexColors,
    depthWrite: source.depthWrite,
    depthTest: source.depthTest
  })
}

/**
 * In-place Low-tier material downgrade for a loaded model hierarchy.
 * Shared materials keep a single converted instance; converted materials are
 * pushed to `collected` so the owning rig can dispose them later.
 */
export function downgradeObjectMaterialsToLambert(
  root: THREE.Object3D,
  collected?: THREE.Material[]
): void {
  const cache = new Map<THREE.Material, THREE.Material>()
  const convert = (material: THREE.Material): THREE.Material => {
    const cached = cache.get(material)
    if (cached) return cached
    let next: THREE.Material = material
    if ((material as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
      next = downgradeStandardToLambert(material as THREE.MeshStandardMaterial)
      material.dispose()
      collected?.push(next)
    }
    cache.set(material, next)
    return next
  }
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh
    if (!mesh.isMesh) return
    mesh.material = Array.isArray(mesh.material)
      ? mesh.material.map(convert)
      : convert(mesh.material)
  })
}
