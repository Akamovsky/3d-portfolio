import * as THREE from 'three'
import { graphicsAnisotropy } from '~/utils/three/materialQuality'
import { isTestEnv } from '~/utils/three/math'
import { publicPath } from '~/utils/publicPath'

// Global texture cache — one GPU upload per source image, ever.
const textureLoader = new THREE.TextureLoader()
const textureCache = new Map<string, THREE.Texture>()
const pendingTextures = new Set<Promise<void>>()

export function getCachedTexture(path: string): THREE.Texture | null {
  if (typeof document === 'undefined') return null
  const resolved = publicPath(path)
  let texture = textureCache.get(resolved)
  if (!texture) {
    if (isTestEnv) {
      // jsdom never fires Image onload/onerror for TextureLoader; don't leave
      // an unresolved readiness promise in unit tests.
      texture = textureLoader.load(resolved)
    } else {
      let settle: () => void = () => {}
      const pending = new Promise<void>((resolve) => {
        settle = () => {
          pendingTextures.delete(pending)
          resolve()
        }
      })
      pendingTextures.add(pending)
      texture = textureLoader.load(
        resolved,
        () => settle(),
        undefined,
        () => settle()
      )
    }
    texture.colorSpace = THREE.SRGBColorSpace
    texture.wrapS = THREE.RepeatWrapping
    texture.wrapT = THREE.RepeatWrapping
    texture.anisotropy = graphicsAnisotropy(1)
    textureCache.set(resolved, texture)
  }
  return texture
}

/** Resolves once every cached wall/floor/ceiling image requested so far settled. */
export function waitForCachedTextures(): Promise<void> {
  return Promise.all([...pendingTextures]).then(() => undefined)
}

/**
 * Drops the shared texture cache.
 *
 * `useThreeScene.dispose()` disposes every texture it finds in the scene graph,
 * but the cache kept holding those same (now disposed) references. On remount —
 * HMR in development, or any route change — `getCachedTexture` handed back a
 * disposed texture and the walls rendered black. Clearing on teardown forces a
 * fresh upload next time.
 */
export function clearTextureCache(): void {
  textureCache.clear()
}

/**
 * Bakes tiling factors directly into a geometry's UVs (uv * rep + offset).
 * Every mesh then shares ONE texture and ONE material — a handful of GPU
 * texture uploads for the whole room instead of one clone per mesh.
 */
export function bakeUVs(
  geo: THREE.BufferGeometry,
  repU: number,
  repV: number,
  offU = 0,
  offV = 0
): void {
  const uv = geo.attributes.uv as THREE.BufferAttribute
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * repU + offU, uv.getY(i) * repV + offV)
  }
  uv.needsUpdate = true
}
