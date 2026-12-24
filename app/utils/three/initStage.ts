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
import { environmentConfig } from '~/config/three/environment.config'
import {
  resolveQualityPixelRatio,
  type QualityPresetName
} from '~/config/three/quality.config'
import { initializeQuality } from '~/stores/qualityState'
import { applyQualityPreset } from '~/utils/three/quality'
import {
  LOW_LIGHT_WARMUP_VARIANTS,
  type LowLightVariant
} from '~/utils/three/lowLightLadder'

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
  quality: QualityPresetName
): void {
  const width = container.clientWidth || 1
  const height = container.clientHeight || 1
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio : 1
  const pixelRatio = resolveQualityPixelRatio(dpr, isTouchOnlyDevice(), quality)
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

  // Two persisted modes (Low optimized / High original). Resolve the tier
  // before creating the renderer and scene materials so renderer shadow type,
  // lighting and materials are all built from one consistent setting.
  const effectiveQuality = initializeQuality()

  const scene = createScene()
  const camera = createPerspectiveCamera(container.clientWidth || 1, container.clientHeight || 1)
  const renderer = createRenderer(canvas)
  const post = createComposer(renderer, scene, camera)

  await yieldFrame()
  if (isCancelled()) return null
  setLoadingProgress(1, 15)

  // Make sure the bundled Vazirmatn faces are decoded before the in-world
  // canvas textures are painted (paper sheet, TV chapters, title decals,
  // posters, crate labels and social plaques may carry Persian copy).
  if (typeof document !== 'undefined' && document.fonts?.load) {
    try {
      await Promise.race([
        Promise.all([
          document.fonts.load('400 32px Vazirmatn'),
          document.fonts.load('500 30px Vazirmatn'),
          document.fonts.load('600 36px Vazirmatn'),
          document.fonts.load('700 82px Vazirmatn')
        ]),
        new Promise<void>((resolve) => setTimeout(resolve, 900))
      ])
    } catch {
      // Fall back to system fonts on the sign canvas if font loading fails.
    }
    if (isCancelled()) return null
  }

  const environment = createStageEnvironment(camera)
  scene.add(environment.root)

  const lights = createLights()
  addLightsToScene(scene, lights)

  await yieldFrame()
  if (isCancelled()) return null
  setLoadingProgress(2, 32)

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

  // Keep the full-page loader up until every async asset is really in the
  // scene graph / decoded: the desk GLB, flashlight + laser pointer models,
  // About portrait images and the wall/floor/ceiling textures. Previously
  // initializeStage raced ahead and models popped in a few frames late.
  setLoadingProgress(3, 48)
  await environment.ready
  await flashlight.ready
  await laser.ready
  if (isCancelled()) return null
  setLoadingProgress(4, 62)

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
  // Upload crate labels + the hidden dossier-page textures behind the loader
  // so the first crate opening never stalls on a multi-megabyte texture upload.
  environment.roomBoxes.warmup(renderer)

  await yieldFrame()
  if (isCancelled()) return null
  setLoadingProgress(5, 78)

  // Warm-up (hidden behind the loading overlay): precompile every material
  // program against the FINAL light set (including the always-present
  // flashlight spotlight) and warm the shadow-depth programs by rendering a
  // few representative views with all streamed sections visible. Without
  // this, the first doorway approach compiled the room's crate/plaque/sign
  // programs + depth variants on the spot — a huge multi-hundred-ms stall on
  // every device right when the automatic door opened.
  for (const section of Object.values(environment.sections)) section.show()

  // Optional light groups are culled when dark (their intensity would be 0
  // anyway) so the per-fragment light loop only runs for lights that are
  // actually contributing. Toggling visibility changes NUM_POINT_LIGHTS, so
  // precompile every light-count variant the gameplay path can reach while
  // the loader is up — later switches reuse the cached programs with no
  // compile stall.
  const arrow1Lights = environment.neon.segmentLights
  const galleryLights = [
    ...environment.neon2.segmentLights,
    ...environment.frames.fluorescent.segmentLights
  ]
  const roomLights = [environment.room.roomLamp]
  const laserLights = laser.beamGroup.children.filter(
    (c): c is THREE.PointLight => (c as THREE.Light).isLight
  )
  function setOptionalLights(
    arrow1: boolean,
    gallery: boolean,
    room: boolean,
    laserOn: boolean
  ): void {
    for (const l of arrow1Lights) l.visible = arrow1
    for (const l of galleryLights) l.visible = gallery
    for (const l of roomLights) l.visible = room
    for (const l of laserLights) l.visible = laserOn
  }
  const lightVariants: Array<[boolean, boolean, boolean, boolean]> = [
    [false, false, false, false], // spawn: optional lights dark, laser away
    [true, false, false, false], // arrow 1 active
    [false, true, false, false], // gallery phase (arrow 2 + fluorescent)
    [false, false, true, false], // paper skipped → lit room, flashlight in hand
    [false, true, true, false], // normal door/room approach (gallery lights + lamp)
    [false, true, true, true], // inside the room with the laser equipped
    [false, false, true, true] // paper skipped → inside the room with the laser
  ]

  // Low mode uses a larger, explicit visibility ladder (spot × point count ×
  // room-lamp shadow presence) because it culls optional lights individually:
  // inspection light off the desk, window glow outside the gallery, laser
  // after unequip, corridor lights inside the room, etc.
  const lowGraphics = effectiveQuality === 'low'
  const inspectionLight = environment.paper.inspectionLight.light
  const glowLight = environment.windows.glowLight
  const openLamp = environment.room.roomOpenLamp
  const lowFillers: THREE.Light[] = [
    inspectionLight,
    ...arrow1Lights,
    ...environment.neon2.segmentLights,
    ...environment.frames.fluorescent.segmentLights,
    glowLight,
    ...laserLights
  ]
  function applyLowLightVariant(variant: LowLightVariant): void {
    for (const l of lowFillers) l.visible = false
    for (const l of roomLights) l.visible = false
    openLamp.visible = false
    flashlight.light.visible = variant.spotOn
    let remaining = variant.pointCount
    if (variant.roomLampShadow) {
      roomLights[0]!.visible = true
      remaining -= 1
    }
    for (let i = 0; i < remaining; i++) {
      lowFillers[i]!.visible = true
    }
  }

  const spawn = environmentConfig.spawn
  const b = environment.room.bounds
  const roomMidX = (b.xWest + b.xEast) / 2
  const roomMidZ = (b.zMin + b.zMax) / 2
  const layout = environment.windows.layout
  const hallZ = layout.northWallFaceZ + environmentConfig.room.width / 2
  const firstWindowX = layout.windowCentersX[0] ?? layout.zoneStartX
  const lastWindowX =
    layout.windowCentersX[layout.windowCentersX.length - 1] ?? layout.westEndX + 1
  const poses: Array<() => void> = [
    // (a) gameplay spawn — desk/paper/Draco model + corridor start
    () => {
      camera.position.set(spawn.position.x, 1.65, spawn.position.z)
      camera.rotation.order = 'YXZ'
      camera.rotation.set(
        (spawn.pitchDeg * Math.PI) / 180,
        (spawn.yawDeg * Math.PI) / 180,
        0
      )
    },
    // (b) doorway approach — door leaf, jambs, casing, doorway wall, room reveal
    () => {
      camera.position.set(b.xEast + 2.2, 1.65, roomMidZ)
      camera.lookAt(b.xEast - 1, 1.3, roomMidZ)
    },
    // (c) inside the room — shell, crates, labels, social plaques, ceiling panel
    () => {
      camera.position.set(roomMidX + 2.6, 1.65, roomMidZ)
      camera.lookAt(roomMidX - 1.5, 1.1, roomMidZ)
    },
    // (d) window gallery — frames, glass, title decals, cart/TV, string lights
    () => {
      camera.position.set(firstWindowX + 1.4, 1.65, hallZ)
      camera.lookAt(lastWindowX, 1.45, hallZ)
    }
  ]

  // Warm-up draws run at a tiny internal resolution (CSS size untouched):
  // they exist only to create GPU programs/pipelines for every light variant
  // and material, so rasterizing full-res frames behind the loader would just
  // multiply load time. Sizes are restored before gameplay begins.
  renderer.setPixelRatio(1)
  renderer.setSize(64, 36, false)
  post.setPixelRatio(1)
  post.setSize(64, 36)
  // Every light-count variant is compiled AND drawn through the active output
  // path (composer HDR target when bloom is on in High, direct canvas in Low)
  // for all four poses. This creates both shader programs and GPU pipeline
  // objects on first use behind the loader — a later doorway light-config
  // switch never pays a compile/pipeline hitch.
  if (lowGraphics) {
    for (let vi = 0; vi < LOW_LIGHT_WARMUP_VARIANTS.length; vi++) {
      applyLowLightVariant(LOW_LIGHT_WARMUP_VARIANTS[vi]!)
      renderer.setRenderTarget(null)
      renderer.compile(scene, camera)
      for (const pose of poses) {
        pose()
        camera.updateMatrixWorld(true)
        // First Low variant has the spotlight visible: bake its depth map.
        flashlight.light.shadow.needsUpdate = vi === 0
        post.render(0)
      }
      await yieldFrame()
      if (isCancelled()) return null
    }
  } else {
    for (let vi = 0; vi < lightVariants.length; vi++) {
      const [arrow1, gallery, room, laserOn] = lightVariants[vi]!
      setOptionalLights(arrow1, gallery, room, laserOn)
      // Populate the program cache for EVERY material (even off-camera ones)
      // under this light variant, against the composer HDR target.
      renderer.setRenderTarget(post.composer.renderTarget1)
      renderer.compile(scene, camera)
      renderer.setRenderTarget(null)
      for (const pose of poses) {
        pose()
        camera.updateMatrixWorld(true)
        // Flashlight depth programs/pipelines are light-count independent:
        // bake them across the four views on the first variant only.
        flashlight.light.shadow.needsUpdate = vi === 0
        post.render(0)
      }
      await yieldFrame()
      if (isCancelled()) return null
    }
  }

  // Pre-bake the room lamp's OPEN-door cube shadow map: temporarily place the
  // sliding leaves open and render with roomOpenLamp active. The closed-door
  // map was already baked by the lit-room variants above (leaves closed).
  // Low's open-lamp key (no spotlight, one point light with shadow) matches
  // the precompiled (spotOn:false, pointCount:1, roomLampShadow:true) variant.
  environment.hallDoor.setPreviewOpen(1)
  if (lowGraphics) {
    applyLowLightVariant({ spotOn: false, pointCount: 0, roomLampShadow: false })
  } else {
    setOptionalLights(false, false, false, false)
  }
  openLamp.intensity = 34
  openLamp.visible = true
  openLamp.shadow.needsUpdate = true
  for (const pose of [poses[1]!, poses[2]!]) {
    pose()
    camera.updateMatrixWorld(true)
    post.render(0)
  }
  openLamp.intensity = 0
  openLamp.visible = false
  environment.hallDoor.setPreviewOpen(0)
  if (lowGraphics) {
    applyLowLightVariant({ spotOn: false, pointCount: 0, roomLampShadow: false })
  } else {
    setOptionalLights(false, false, false, false)
  }

  // Restore the real canvas size / pixel ratio / camera aspect after the tiny
  // warm-up draws.
  applySceneSize(instance, container, effectiveQuality)

  setLoadingProgress(5, 100)
  return instance
}
