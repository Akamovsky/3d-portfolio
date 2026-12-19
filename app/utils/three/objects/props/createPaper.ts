import * as THREE from 'three'
import { environmentConfig } from '~/config/three/environment.config'
import { degToRad } from '~/utils/three/math'
import { createPaperTexture } from '../../textures/createPaperTexture'
import { createInspectionLight, type InspectionLight } from './createInspectionLight'

interface PaperPose {
  position: THREE.Vector3
  quaternion: THREE.Quaternion
}

export interface PaperObject {
  mesh: THREE.Mesh
  /**
   * Advances the pose animation and the About portrait scare loop, and
   * returns true when the mesh transform was written this frame (state
   * switch, in-flight lerp, or the final snap) — texture redraws alone do
   * NOT count as motion, so the flashlight shadow map is not re-baked for
   * every portrait flicker.
   * The tick feeds the motion flag into the flashlight shadow gate: a sheet
   * that is still flying back to the desk is a moving caster even though its
   * state already reads 'onDesk', and its shadow froze mid-flight without it.
   */
  update: (state: 'onDesk' | 'held', dt: number, time?: number) => boolean
  /** Current About portrait mood (normal / creepy) for diagnostics. */
  photoMood: () => 'normal' | 'creepy'
  inspectionLight: InspectionLight
  /** Resolves when the portrait textures are ready (or fallback). */
  ready: Promise<void>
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
  // Set once the lerp has converged; keeps idle frames from dirtying the
  // matrix (and from reporting motion the shadow gate would act on).
  let settled = false
  // Seconds since the paper rig was created — drives the portrait scare
  // loop. Callers may pass the scene clock explicitly; otherwise dt sums.
  let elapsed = 0
  const inspectionLight = createInspectionLight(cfg.inspectionLight, camera)

  function update(state: 'onDesk' | 'held', dt: number, time?: number): boolean {
    let moved = false

    elapsed = time === undefined ? elapsed + dt : time
    texture?.update(elapsed * 1000)

    if (state === 'held' && !held) {
      held = true
      // Preserve the current world pose while switching frames of reference:
      // the sheet continues from wherever it is instead of jumping.
      camera.attach(mesh)
      settled = false
      moved = true
    } else if (state === 'onDesk' && held) {
      held = false
      // Re-home to the streaming section the sheet belongs to, not the stage
      // root — otherwise hide()/show() can no longer reach it.
      root.attach(mesh)
      settled = false
      moved = true
    }

    inspectionLight.update(held)

    if (settled) return moved

    const target = held ? readingPose : deskPose
    const positionDone = mesh.position.distanceToSquared(target.position) <= 1e-10
    const rotationDone =
      Math.abs(mesh.quaternion.dot(target.quaternion)) >= 1 - 1e-10

    if (positionDone && rotationDone) {
      // Snap to the exact rest pose once the exponential approach is
      // visually done: the lerp only ever gets within ~1e-5 m, and that
      // residual offset kept the desk shadow a hair off the sheet.
      mesh.position.copy(target.position)
      mesh.quaternion.copy(target.quaternion)
      settled = true
      return true
    }

    const alpha = 1 - Math.exp(-SMOOTHING * dt)
    mesh.position.lerp(target.position, alpha)
    mesh.quaternion.slerp(target.quaternion, alpha)
    return true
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
    ready: texture?.ready ?? Promise.resolve(),
    dispose
  }
}
