import * as THREE from 'three'
import type { ThreeSceneInstance } from '~/composables/useThreeScene'
import { createScene } from '~/utils/three/createScene'
import { createPerspectiveCamera, updateCameraAspect } from '~/utils/three/createCamera'
import { createRenderer, resizeRenderer } from '~/utils/three/createRenderer'
import { createComposer } from '~/utils/three/createComposer'
import { setLoadingProgress, setPixelRatio, setViewport } from '~/stores/rendererState'
import { isTouchOnlyDevice } from '~/utils/input/touchControls'
import { createStageEnvironment } from '~/utils/three/objects/stage/createStageEnvironment'
import { createLights, addLightsToScene } from '~/utils/three/createLights'
import { createPlayer } from '~/utils/three/player/createPlayer'
import { createFlashlight } from '~/utils/three/player/flashlight'
import { createLaserPointer } from '~/utils/three/player/createLaserPointer'
import { collectLaserTargets } from '~/utils/three/player/laserTargets'
import { buildCollisionWorld } from '~/utils/three/collision'
import { flashlightConfig } from '~/config/three/flashlight.config'
import {
  detectQualityPreset,
  resolveQualityPixelRatio,
  type QualityPresetName
} from '~/config/three/quality.config'
import { initializeQuality } from '~/stores/qualityState'
import { applyQualityPreset } from '~/utils/three/quality'

/** Yields to the next paint so the full-page loader shows each init stage. */
function yieldFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => resolve())
  })
}

/** Effective render size + pixel ratio for the current container/device/preset. */
export function applySceneSize(
  instance: ThreeSceneInstance,
  container: HTMLElement,
  quality: QualityPresetName,
  scale = 1
): void {
  const width = container.clientWidth || 1
  const height = container.clientHeight || 1
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio : 1
  const pixelRatio = resolveQualityPixelRatio(dpr, isTouchOnlyDevice(), quality, scale)
  setPixelRatio(pixelRatio)
  setViewport({ width, height })
  instance.renderer.setPixelRatio(pixelRatio)
  instance.post.setPixelRatio(pixelRatio)
  resizeRenderer(instance.renderer, width, height)
  instance.post.setSize(width, height)
  updateCameraAspect(instance.camera, width, height)
}

/**
 * Staged async bootstrap of the 3D scene: renderer/composer → stage shell →
 * player & devices → raycast targets → warm-up renders (shader compile +
 * texture upload behind the loader). Returns null if `isCancelled()` flips
 * during one of the yields (component disposed mid-init).
 */
export async function initializeStage(
  container: HTMLElement,
  canvas: HTMLCanvasElement,
  isCancelled: () => boolean
): Promise<ThreeSceneInstance | null> {
  setLoadingProgress(0, 0)

  const scene = createScene()
  const camera = createPerspectiveCamera(container.clientWidth || 1, container.clientHeight || 1)
  const renderer = createRenderer(canvas)
  const post = createComposer(renderer, scene, camera)

  // Detect a starting graphics tier from the actual GPU/device hints; the
  // persisted Settings choice (manual preset or Auto) decides what renders.
  let rendererName = ''
  try {
    const gl = renderer.getContext()
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info')
    if (debugInfo) rendererName = String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL))
  } catch {
    // Context info unavailable — heuristics below fall back to device class.
  }
  const nav = typeof navigator !== 'undefined' ? navigator : undefined
  const detectedQuality = detectQualityPreset({
    rendererName,
    touchOnly: isTouchOnlyDevice(),
    deviceMemory: (nav as (Navigator & { deviceMemory?: number }) | undefined)?.deviceMemory,
    hardwareConcurrency: nav?.hardwareConcurrency,
    devicePixelRatio: typeof window !== 'undefined' ? window.devicePixelRatio : 1
  })
  const effectiveQuality = initializeQuality(detectedQuality)

  await yieldFrame()
  if (isCancelled()) return null
  setLoadingProgress(1, 20)

  const environment = createStageEnvironment(camera)
  scene.add(environment.root)

  const lights = createLights()
  addLightsToScene(scene, lights)

  await yieldFrame()
  if (isCancelled()) return null
  setLoadingProgress(2, 40)

  const player = createPlayer(camera, buildCollisionWorld(environment.collisionBoxes))
  scene.add(camera)

  const flashlight = createFlashlight()
  camera.add(flashlight.lightGroup) // spotlight: mounted once, never streamed
  flashlight.mount(camera) // device meshes: mounted via the rig (unmount works)
  flashlight.group.position.set(
    flashlightConfig.handOffset.x,
    flashlightConfig.handOffset.y,
    flashlightConfig.handOffset.z
  )

  const laser = createLaserPointer()
  laser.mount(camera)
  scene.add(laser.beamGroup) // beam + dot live in world space
  laser.group.position.set(
    flashlightConfig.handOffset.x - 0.06,
    flashlightConfig.handOffset.y - 0.36,
    flashlightConfig.handOffset.z + 0.04
  )

  await yieldFrame()
  if (isCancelled()) return null
  setLoadingProgress(3, 60)

  // Laser raycast targets: EVERY solid stage mesh — crates, plaques, both
  // corridor shells, the bright room, windows/TV cart and the door — so the
  // beam always terminates on whatever the player can see, including the
  // gallery corridor seen back through the open doorway. (The old list
  // traversed only room.group + hallDoor.group, which missed the hall2
  // floor/ceiling/window wall after streaming re-parented them — the beam
  // ran its full range with no impact dot.) Clear films / decals are filtered
  // out; the paper sheet is skipped so a held page never eats the beam.
  const laserTargets = collectLaserTargets(
    environment.root,
    new Set<THREE.Object3D>([environment.paper.mesh])
  )

  const instance: ThreeSceneInstance = {
    scene,
    camera,
    renderer,
    post,
    lights,
    environment,
    player,
    flashlight,
    laser,
    laserTargets
  }

  applySceneSize(instance, container, effectiveQuality)
  applyQualityPreset(instance, effectiveQuality)

  await yieldFrame()
  if (isCancelled()) return null
  setLoadingProgress(4, 80)

  // Warm-up renders with every streamed section visible, while the loading
  // overlay is still up. Shader programs compile and section textures upload
  // HERE — not in the frame the player first opens the door (measured as a
  // ~0.5s stall at the trigger; the door fills the whole screen exactly then,
  // so BOTH views must be warmed). The player rig re-poses the camera on the
  // first tick, so none of this is visible on screen.
  for (const section of Object.values(environment.sections)) section.show()
  const b = environment.room.bounds
  const roomMidX = (b.xWest + b.xEast) / 2
  const roomMidZ = (b.zMin + b.zMax) / 2
  // (a) doorway approach — door leaf, jambs, casing, doorway wall
  camera.position.set(b.xEast + 2.2, 1.65, roomMidZ)
  camera.lookAt(b.xEast - 1, 1.3, roomMidZ)
  camera.updateMatrixWorld(true)
  post.composer.render(0)

  await yieldFrame()
  if (isCancelled()) return null
  setLoadingProgress(4, 90)

  // (b) inside the room — shell, crates, labels, ceiling panel
  camera.position.set(roomMidX + 2.6, 1.65, roomMidZ)
  camera.lookAt(roomMidX - 1.5, 1.1, roomMidZ)
  camera.updateMatrixWorld(true)
  post.composer.render(0)

  setLoadingProgress(4, 100)
  return instance
}
