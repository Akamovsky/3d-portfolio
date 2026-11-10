import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'
import { environmentConfig } from '~/config/three/environment.config'
import type { CollisionBox } from '~/utils/three/collision'

export interface DeskBuild {
  group: THREE.Group
  collisionBoxes: CollisionBox[]
  /** True once the GLB has been added (or the fallback proxy is in place). */
  readonly loaded: boolean
  /** Cancels the in-flight load so a late callback can't touch a dead scene. */
  dispose: () => void
}

/**
 * Shared DRACOLoader — the Sketchfab GLB carries KHR_draco_mesh_compression,
 * which GLTFLoader refuses to parse without a decoder instance. The WASM
 * decoder is served locally from /draco/ (copied from three's own libs), so
 * no CDN request is involved. One instance is reused across all loads.
 */
let dracoLoader: DRACOLoader | null = null
function getDracoLoader(): DRACOLoader {
  if (!dracoLoader) {
    dracoLoader = new DRACOLoader()
    dracoLoader.setDecoderPath('/draco/')
  }
  return dracoLoader
}

/**
 * 3D Wooden Desk
 * Loads the Sketchfab GLB wooden table model (wood_table.glb), scaled to standard
 * executive desk proportions (1.80m wide x 0.95m deep x 0.78m high) with darkened
 * antique wood PBR material that harmoniously blends with the room.
 */
export function createDesk(): DeskBuild {
  const cfg = environmentConfig.desk
  const group = new THREE.Group()
  group.position.set(cfg.position.x, 0, cfg.position.z)

  // 1. In test environments (Vitest/Node), provide a synchronous proxy mesh for spatial grounding tests
  const isTest = typeof process !== 'undefined' && (process.env?.VITEST || process.env?.NODE_ENV === 'test')

  if (isTest) {
    const testMat = new THREE.MeshStandardMaterial({ color: 0x3d3126 })
    const testMesh = new THREE.Mesh(
      new THREE.BoxGeometry(cfg.width, cfg.height, cfg.depth),
      testMat
    )
    testMesh.position.y = cfg.height / 2
    testMesh.castShadow = true
    testMesh.receiveShadow = true
    group.add(testMesh)
  }

  // Guards against the GLB resolving after the scene has been torn down. Without
  // this, unmounting mid-load added the model into a disposed scene graph
  // (leak + "context lost" errors).
  let disposed = false
  let loaded = false

  // 2. In browser environments, load the Sketchfab GLB table model
  if (typeof window !== 'undefined' && typeof document !== 'undefined' && !isTest) {
    const loader = new GLTFLoader()
    loader.setDRACOLoader(getDracoLoader())
    loader.load(
      '/models/wood_table.glb',
      (gltf) => {
        if (disposed) return
        loaded = true
        const model = gltf.scene

        // Raw model bounds: width ~1.22m, height ~0.775m, depth ~0.81m
        const bbox = new THREE.Box3().setFromObject(model)
        const rawW = bbox.max.x - bbox.min.x || 1.2194
        const rawH = bbox.max.y - bbox.min.y || 0.7745
        const rawD = bbox.max.z - bbox.min.z || 0.8128

        // Scale to standard substantial desk dimensions (1.80m x 0.78m x 0.95m)
        const scaleX = cfg.width / rawW
        const scaleY = cfg.height / rawH
        const scaleZ = cfg.depth / rawD

        model.scale.set(scaleX, scaleY, scaleZ)

        // Center on X and Z, align bottom of legs flush to the floor at Y = 0
        const centerX = (bbox.min.x + bbox.max.x) / 2
        const centerZ = (bbox.min.z + bbox.max.z) / 2
        model.position.set(-centerX * scaleX, -bbox.min.y * scaleY, -centerZ * scaleZ)

        // Configure shadows & darken wood material slightly to blend with dark room aesthetic
        model.traverse((child) => {
          const mesh = child as THREE.Mesh
          if (mesh.isMesh) {
            // Shadow derived directly from the actual table geometry itself: the cast
            // silhouette (tabletop, apron, stretcher, slender legs) matches the model exactly.
            mesh.castShadow = true
            mesh.receiveShadow = true
            if (mesh.material) {
              const mat = mesh.material as THREE.MeshStandardMaterial
              mat.color.setRGB(0.82, 0.78, 0.74)
              mat.roughness = 0.88
              mat.metalness = 0.02
              // The GLB declares doubleSided, but this is a closed solid desk —
              // backfaces are never visible. FrontSide halves both the fragment
              // work and the shadow-pass geometry for the scene's heaviest mesh
              // (36.5k triangles), which is what made walking up to it cost ~20fps.
              mat.side = THREE.FrontSide
              mat.needsUpdate = true
            }
          }
        })

        group.add(model)
        model.updateMatrixWorld(true)
      },
      undefined,
      (err) => {
        if (disposed) return
        // Keep the room usable: fall back to the same box proxy the tests use,
        // so a missing or corrupt GLB degrades to a plain desk instead of an
        // invisible one.
        console.warn('Failed to load wood_table.glb, using fallback desk:', err)
        loaded = true
        const fallbackMat = new THREE.MeshStandardMaterial({
          color: cfg.woodColor,
          roughness: 0.88
        })
        const fallback = new THREE.Mesh(
          new THREE.BoxGeometry(cfg.width, cfg.height, cfg.depth),
          fallbackMat
        )
        fallback.position.y = cfg.height / 2
        fallback.castShadow = true
        fallback.receiveShadow = true
        group.add(fallback)
      }
    )
  }

  const collisionBoxes: CollisionBox[] = [
    {
      minX: cfg.position.x - cfg.width / 2,
      maxX: cfg.position.x + cfg.width / 2,
      minZ: cfg.position.z - cfg.depth / 2,
      maxZ: cfg.position.z + cfg.depth / 2
    }
  ]

  return {
    group,
    collisionBoxes,
    get loaded() {
      return loaded
    },
    dispose() {
      disposed = true
    }
  }
}
