import * as THREE from 'three'
import { environmentConfig } from '~/config/three/environment.config'
import { degToRad } from '~/utils/three/math'
import { createPaperTexture } from './createPaperTexture'
import { createInspectionLight, type InspectionLight } from './createInspectionLight'

interface PaperPose {
  position: THREE.Vector3
  quaternion: THREE.Quaternion
}

export interface PaperObject {
  mesh: THREE.Mesh
  update: (state: 'onDesk' | 'held', dt: number, time?: number) => void
  /** Current About portrait mood (normal / creepy) for diagnostics. */
  photoMood: () => 'normal' | 'creepy'
  inspectionLight: InspectionLight
  dispose: () => void
}

const SMOOTHING = 12

function poseFrom(position: THREE.Vector3, euler: THREE.Euler): PaperPose {
  return { position, quaternion: new THREE.Quaternion().setFromEuler(euler) }
}

export function createPaper(root: THREE.Object3D, camera: THREE.Camera): PaperObject {
  const cfg = environmentConfig.paper

  const geometry = new THREE.PlaneGeometry(cfg.width, cfg.depth)
  // Clean white paper (color 0xffffff + white canvas stock). Highlight/contrast
  // handling is done globally by the ratio-preserving HDR reflection
  // compression installed in createRenderer.ts, which bounds the paper's
  // brightness below the bloom threshold while keeping the ink-to-paper
  // contrast intact at every light distance, so the text stays readable
  // on the desk before the player picks it up.
  const material = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide
  })
  const texture = createPaperTexture()
  if (texture) material.map = texture.texture
  const mesh = new THREE.Mesh(geometry, material)
  mesh.castShadow = true
  // The sheet does NOT receive shadows: it lies 2 mm above the desk — thinner
  // than one texel of the flashlight's shadow map — so it self-shadowed and
  // hatched acne stripes across the page. Nothing else can shadow it.
  mesh.receiveShadow = false

  const deskPose = poseFrom(
    new THREE.Vector3(cfg.position.x, cfg.position.y, cfg.position.z),
    new THREE.Euler(-Math.PI / 2, 0, degToRad(cfg.rotationDeg))
  )
  const readingPose = poseFrom(
    new THREE.Vector3(cfg.readingPose.position.x, cfg.readingPose.position.y, cfg.readingPose.position.z),
    new THREE.Euler(0, 0, degToRad(cfg.readingPose.tiltDegZ))
  )

  mesh.position.copy(deskPose.position)
  mesh.quaternion.copy(deskPose.quaternion)
  root.add(mesh)

  let held = false
  // Seconds since the paper rig was created — drives the portrait scare
  // loop. Callers may pass the scene clock explicitly; otherwise dt sums.
  let elapsed = 0
  const inspectionLight = createInspectionLight(cfg.inspectionLight, camera)

  function update(state: 'onDesk' | 'held', dt: number, time?: number): void {
    elapsed = time === undefined ? elapsed + dt : time
    texture?.update(elapsed * 1000)
    if (state === 'held' && !held) {
      held = true
      camera.attach(mesh)
    } else if (state === 'onDesk' && held) {
      held = false
      root.attach(mesh)
    }

    inspectionLight.update(held)

    const target = held ? readingPose : deskPose

    // Skip transform writes once the smoothed pose has converged: a no-op
    // lerp would still dirty matrixWorld and force an update every frame.
    if (
      mesh.position.distanceToSquared(target.position) > 1e-10 ||
      Math.abs(mesh.quaternion.dot(target.quaternion)) < 1 - 1e-10
    ) {
      const alpha = 1 - Math.exp(-SMOOTHING * dt)
      mesh.position.lerp(target.position, alpha)
      mesh.quaternion.slerp(target.quaternion, alpha)
    }
  }

  function dispose() {
    inspectionLight.dispose()
    texture?.dispose()
    geometry.dispose()
    material.dispose()
  }

  return {
    mesh,
    update,
    photoMood: () => texture?.getMood() ?? 'normal',
    inspectionLight,
    dispose
  }
}
