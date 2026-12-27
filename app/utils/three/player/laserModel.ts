import * as THREE from 'three'
import { publicPath } from '~/utils/publicPath'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { isTestEnv } from '~/utils/three/math'
import {
  downgradeObjectMaterialsToLambert,
  isLowGraphics
} from '~/utils/three/materialQuality'

/** Handheld pointer length the GLB normalizes to. */
export const DEVICE_LENGTH = 0.17

/**
 * Measured from the GLB's decoded vertex data (meshopt + quantized), in
 * gltf.scene WORLD space — the FULL node hierarchy, including the Sketchfab
 * wrapper's −90° X rotation and 1.633× scale. Measuring these in the mesh
 * node's local space left the beam 40.5° off the barrel: node-local ≠ world.
 * The barrel is NOT axis-aligned (~27° off the model's X axis), nozzle at the
 * −X end; the +X end is the flat tail cap with the button.
 * BARREL_AXIS_TO_TAIL points toward the TAIL; nozzle dir = its negation.
 */
const BARREL_AXIS_TO_TAIL = new THREE.Vector3(0.8901, -0.1178, -0.4403).normalize()
/** Center of the nozzle aperture rim (21-vertex planar fit), world space. */
const NOZZLE_APERTURE = new THREE.Vector3(-1.528, 0.5375, 0.7442)

/**
 * Loads the user-supplied laser pointer GLB (meshopt-compressed) into `group`
 * and places `tipAnchor` at the measured nozzle aperture. Orientation maps the
 * measured barrel axis onto the beam axis (-z), nozzle first, keeping the
 * model's +Y side (label/clip) up. In tests a slim cylinder stands in for the
 * GLB; env-map-less scene clamps metalness so the body never reads black.
 */
export function setupLaserDeviceModel(options: {
  group: THREE.Group
  tipAnchor: THREE.Object3D
  bodyMaterial: THREE.Material
  geometries: THREE.BufferGeometry[]
  materials?: THREE.Material[]
}): Promise<void> {
  const { group, tipAnchor, bodyMaterial, geometries, materials } = options
  const low = isLowGraphics()
  const isTest = isTestEnv

  if (!isTest && typeof window !== 'undefined' && typeof document !== 'undefined') {
    return new Promise<void>((resolve) => {
    const loader = new GLTFLoader()
    // MeshoptDecoder is exported as a ready-made singleton (not a class).
    loader.setMeshoptDecoder(MeshoptDecoder)
    loader.load(
      publicPath('/models/laser_pointer.glb'),
      (gltf) => {
        const model = gltf.scene
        const bbox = new THREE.Box3().setFromObject(model)
        const size = new THREE.Vector3()
        bbox.getSize(size)
        const rawLength = Math.max(size.x, size.y, size.z) || 1
        const scale = DEVICE_LENGTH / rawLength
        model.scale.setScalar(scale)
        const center = new THREE.Vector3()
        bbox.getCenter(center)
        model.position.set(-center.x * scale, -center.y * scale, -center.z * scale)

        // Orient the MEASURED barrel axis onto the beam (-z), nozzle first,
        // keeping the model's +Y side (label/clip) facing up. Rows of R:
        // [-right, up, -nozzleDir] — a proper rotation (det +1).
        const nozzleDir = BARREL_AXIS_TO_TAIL.clone().negate()
        const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), nozzleDir).normalize()
        const up = new THREE.Vector3().crossVectors(nozzleDir, right).normalize()
        const rot = new THREE.Matrix4().set(
          -right.x, -right.y, -right.z, 0,
          up.x, up.y, up.z, 0,
          -nozzleDir.x, -nozzleDir.y, -nozzleDir.z, 0,
          0, 0, 0, 1
        )
        const oriented = new THREE.Group()
        oriented.quaternion.setFromRotationMatrix(rot)
        oriented.add(model)
        group.add(oriented)
        // Beam origin = the actual nozzle aperture, not a bbox guess.
        tipAnchor.position
          .copy(NOZZLE_APERTURE)
          .sub(center)
          .multiplyScalar(scale)
          .applyQuaternion(oriented.quaternion)

        // Low: swap the loaded PBR materials for diffuse Lambert ones so the
        // viewmodel does not pay PBR per-fragment cost.
        if (low) downgradeObjectMaterialsToLambert(model, materials)

        // This scene has no environment map: clamp metalness so the body
        // never reads near-black.
        oriented.traverse((obj) => {
          const mesh = obj as THREE.Mesh
          if (!mesh.isMesh) return
          mesh.castShadow = false
          mesh.receiveShadow = false
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
          for (const mat of mats as THREE.MeshStandardMaterial[]) {
            if (!mat.isMeshStandardMaterial) continue
            mat.metalness = Math.min(mat.metalness, 0.25)
            mat.envMapIntensity = 0
          }
        })
        resolve()
      },
      undefined,
      (err) => {
        console.warn('Failed to load laser_pointer.glb:', err)
        resolve()
      }
    )
    })
  }
  if (isTest) {
    const bodyGeo = new THREE.CylinderGeometry(0.012, 0.014, 0.15, 12).rotateX(Math.PI / 2)
    geometries.push(bodyGeo)
    const bodyMesh = new THREE.Mesh(bodyGeo, bodyMaterial)
    bodyMesh.castShadow = false
    group.add(bodyMesh)
  }
  return Promise.resolve()
}
