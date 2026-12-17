import { shallowRef, type Ref } from 'vue'
import * as THREE from 'three'
import { createScene } from '~/utils/three/createScene'
import { createPerspectiveCamera, updateCameraAspect } from '~/utils/three/createCamera'
import { createRenderer, resizeRenderer } from '~/utils/three/createRenderer'
import { createComposer, type PostProcessingRig } from '~/utils/three/createComposer'
import {
  setRendererStatus,
  setViewport,
  setPixelRatio,
  setFps,
  setLoadingProgress
} from '~/stores/rendererState'
import { isTouchOnlyDevice, resolvePixelRatio } from '~/utils/input/touchControls'
import {
  flashlightShadowRebake,
  isInWindowZone,
  shadowRebakeNow,
  shouldActivateGallery,
  shouldPlaySwapClick,
  shouldShowPaperFirstHint
} from '~/utils/three/tickDecisions'
import { createStageEnvironment, type StageEnvironment } from '~/utils/three/objects/createStageEnvironment'
import { createLights, addLightsToScene, type SceneLights } from '~/utils/three/createLights'
import { createPlayer, type Player } from '~/utils/three/player/createPlayer'
import { createFlashlight, type FlashlightRig } from '~/utils/three/player/flashlight'
import { createLaserPointer, type LaserPointerRig } from '~/utils/three/player/createLaserPointer'
import { collectLaserTargets } from '~/utils/three/player/laserTargets'
import { setBoxHovered, openBoxReader, closeBoxReader, useBoxReader } from '~/stores/boxReader'
import { setSocialLinkHovered } from '~/stores/socialLinkState'
import { playFlashlightClick } from '~/utils/audio/sfx'
import { buildCollisionWorld } from '~/utils/three/collision'
import {
  useFlashlightState,
  setWindowZoneLock,
  isWindowZoneLock
} from '~/stores/flashlightState'
import {
  useInteractionState,
  setPaperInteractable,
  setPaperFirstHint
} from '~/stores/interactionState'
import { setLaserEquipped } from '~/stores/deviceState'
import { setActiveWindow } from '~/stores/tvState'
import { useNeonState, activateGalleryPhase } from '~/stores/neonState'
import { moveCommand } from '~/utils/input/moveInput'
import { flashlightConfig } from '~/config/three/flashlight.config'
import { environmentConfig } from '~/config/three/environment.config'
import { playerConfig } from '~/config/three/player.config'
import { isWithinInteractionRange, isAimedAtTarget } from '~/utils/three/interaction'

export interface ThreeSceneInstance {
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  renderer: THREE.WebGLRenderer
  post: PostProcessingRig
  lights: SceneLights
  environment: StageEnvironment
  player: Player
  flashlight: FlashlightRig
  laser: LaserPointerRig
  laserTargets: THREE.Object3D[]
}

export function useThreeScene() {
  const instance: Ref<ThreeSceneInstance | null> = shallowRef(null)

  // Cache reactive store singletons once in composable scope (avoids 60-144 function calls/s inside tick)
  const paperStore = useInteractionState()
  const flashlightStore = useFlashlightState()
  const neonStore = useNeonState()

  let containerEl: HTMLElement | null = null
  // Bumped on dispose so a staged async init() bails instead of
  // resurrecting a torn-down scene after its awaits.
  let initGeneration = 0
  let resizeObserver: ResizeObserver | null = null
  let animationFrameId: number | null = null
  let lastTime: number | null = null
  let elapsed = 0
  let frameCount = 0
  let lastBrightness = -1
  const shadowCamPos = new THREE.Vector3()
  const shadowCamQuat = new THREE.Quaternion()
  let shadowCamInit = false
  // FPS sampling: accumulate frames over a window instead of per-frame math.
  let fpsFrames = 0
  let fpsElapsed = 0
  let lastFpsTime: number | null = null
  // Room-lamp cube-shadow re-bake state. The bake is heavy (six depth passes),
  // but while a caster moves it must run EVERY frame — slower rates made the
  // leaf's self-shadow step/hatch across the door.
  let doorSwingPrev = false
  let cratesPrev = false
  // Paper motion for the flashlight shadow gate: the sheet keeps flying
  // after its state flips to 'onDesk', so its own moved flag (plus one
  // settle frame) must re-bake the map, not just the 'held' state.
  let paperMovedPrev = false

  // Yields to the next paint so the full-page loader can show each
  // stage before the next synchronous build chunk blocks the main thread.
  function yieldFrame(): Promise<void> {
    return new Promise((resolve) => {
      requestAnimationFrame(() => resolve())
    })
  }

  function applyCurrentPixelRatio() {
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio : 1
    const pixelRatio = resolvePixelRatio(dpr, isTouchOnlyDevice())
    setPixelRatio(pixelRatio)
    const ctx = instance.value
    if (ctx) {
      ctx.renderer.setPixelRatio(pixelRatio)
      ctx.post.setPixelRatio(pixelRatio)
    }
  }

  function handleResize() {
    if (!instance.value || !containerEl) return

    const width = containerEl.clientWidth || 1
    const height = containerEl.clientHeight || 1

    applyCurrentPixelRatio()
    resizeRenderer(instance.value.renderer, width, height)
    instance.value.post.setSize(width, height)
    updateCameraAspect(instance.value.camera, width, height)
    setViewport({ width, height })
  }

  /**
   * Room-lamp shadow re-bake driver. The cube bake is heavy (six depth passes),
   * so it only runs while a caster actually moves: every frame during a door
   * swing or crate lift (slow rates hatched the door's self-shadow), then once
   * more the frame the motion settles (exact rest pose). Idle frames bake
   * nothing.
   */
  function updateRoomShadow(doorSwinging: boolean, cratesAnimating: boolean): void {
    const ctx = instance.value
    if (!ctx) return
    // EVERY frame while a caster moves (see shadowRebakeNow). The old
    // 15 Hz throttle re-baked the cube only ~7 times per swing: the leaf's
    // self-shadow alternated between stale and fresh poses, which read as
    // hatched/striped shimmer across the door for the duration of the
    // swing. This only runs the ~0.5 s a swing or lift lasts; idle frames
    // bake nothing.
    if (shadowRebakeNow(doorSwinging, cratesAnimating, doorSwingPrev, cratesPrev)) {
      ctx.environment.room.requestShadowUpdate()
    }
    doorSwingPrev = doorSwinging
    cratesPrev = cratesAnimating
  }

  function tick(time: number) {
    const ctx = instance.value
    if (!ctx) return

    const dt = lastTime === null ? 0.016 : Math.min((time - lastTime) / 1000, 0.05)
    lastTime = time
    elapsed += dt
    frameCount++

    // Sample real frame rate twice a second. Uses the unclamped delta so a
    // genuine stall reports as a low number instead of being hidden by the
    // 0.05s simulation clamp above.
    fpsFrames++
    fpsElapsed += (time - (lastFpsTime ?? time)) / 1000
    lastFpsTime = time
    if (fpsElapsed >= 0.5) {
      setFps(fpsFrames / fpsElapsed)
      fpsFrames = 0
      fpsElapsed = 0
    }

    ctx.player.update(moveCommand, dt)
    ctx.player.syncCamera()

    // Run the paper BEFORE the flashlight shadow decision: its update reports
    // whether the mesh moved this frame. The return flight starts while the
    // state already reads 'onDesk' — gating the bake on 'held' froze the
    // sheet's shadow halfway to the desk.
    const paperMoved = ctx.environment.paper.update(
      paperStore.paper.value,
      dt,
      elapsed
    )

    const { enabled, brightness } = flashlightStore
    // Wheel brightness changes push the new multiplier straight into the rig
    if (lastBrightness !== brightness.value) {
      ctx.flashlight.setBrightness(brightness.value)
      lastBrightness = brightness.value
    }
    // Flashlight shadow map re-renders only when the camera or a shadow
    // caster moved since the last bake (idle frames reuse the map).
    const cameraMoved =
      !shadowCamInit ||
      ctx.camera.position.distanceToSquared(shadowCamPos) > 1e-6 ||
      Math.abs(ctx.camera.quaternion.dot(shadowCamQuat)) < 0.999999
    if (
      flashlightShadowRebake(
        cameraMoved,
        doorSwingPrev,
        cratesPrev,
        paperMoved,
        paperMovedPrev
      )
    ) {
      ctx.flashlight.light.shadow.needsUpdate = true
      shadowCamPos.copy(ctx.camera.position)
      shadowCamQuat.copy(ctx.camera.quaternion)
      shadowCamInit = true
    }
    paperMovedPrev = paperMoved
    ctx.flashlight.update(enabled.value ? 'on' : 'off', elapsed, dt)

    const inRange =
      isWithinInteractionRange(
        ctx.player.body.x,
        ctx.player.body.z,
        environmentConfig.paper.position.x,
        environmentConfig.paper.position.z,
        environmentConfig.paper.interactionRange
      ) &&
      // Distance alone let you pick the paper up with your back turned; the
      // configured aimToleranceDeg is now actually enforced.
      isAimedAtTarget(
        ctx.player.body.x,
        ctx.player.body.z,
        environmentConfig.paper.position.x,
        environmentConfig.paper.position.z,
        ctx.player.look.yaw,
        environmentConfig.paper.aimToleranceDeg
      )
    setPaperInteractable(inRange)
    setPaperFirstHint(
      shouldShowPaperFirstHint(
        ctx.player.body.x,
        ctx.player.body.z,
        paperStore.paperEverPicked.value
      )
    )

    // Gallery phase trigger: only after paper has been returned (arrow 1 is active/on)
    if (shouldActivateGallery(neonStore.arrow1.value, ctx.player.body.z)) {
      activateGalleryPhase()
    }

    ctx.environment.neon.update(neonStore.arrow1.value, elapsed, dt)
    ctx.environment.neon2.update(neonStore.arrow2.value, elapsed, dt)
    ctx.environment.frames.update(neonStore.fluorescent.value, elapsed, dt)
    ctx.environment.windows.update(ctx.player.body.x, elapsed, dt)
    setActiveWindow(
      ctx.environment.windows.activeIndex >= 0
        ? ctx.environment.windows.activeIndex
        : null
    )
    ctx.environment.hallDoor.update(ctx.player.body.x, ctx.player.body.z, dt)
    ctx.environment.room.update(ctx.player.body.x, dt, ctx.environment.hallDoor.sealed)
    ctx.environment.updateSections(
      ctx.player.body.x,
      paperStore.paper.value === 'onDesk'
    )
    // Shadow re-bakes for the room lamp are throttled by requestShadowRebake()
    // below (the door swing alone would request one every frame otherwise).

    // STRICT XOR swap at the room boundary: entering the room REMOVES the
    // flashlight from the scene graph and mounts the laser; exiting lowers
    // the laser first, then stages the flashlight's re-mount. The two devices
    // are never in the hand at the same time.
    const insideRoom = ctx.player.body.x < ctx.environment.room.roomEnterX
    if (shouldPlaySwapClick(insideRoom, ctx.laser.equipped)) playFlashlightClick(insideRoom)
    if (insideRoom) {
      ctx.flashlight.unmount()
      ctx.laser.setEquipped(true)
    } else {
      // Exiting: the laser lowers, and the flashlight re-mounts once the
      // pointer has settled out of view (staged by the flashlight rig).
      ctx.laser.setEquipped(false)
      ctx.flashlight.scheduleMount(ctx.camera, 1.6) // > the laser's full settle time
    }
    ctx.flashlight.setHolstered(insideRoom)
    // Reactive mirror for HUD layers (touch LIGHT button). Same value the
    // input gating reads off the rig — stamped here so the swap boundary
    // is the single writer and the two can never disagree.
    setLaserEquipped(ctx.laser.equipped)
    const aim = ctx.laser.update(dt, ctx.camera, ctx.laserTargets)
    setBoxHovered(aim?.boxIndex ?? null)
    setSocialLinkHovered(aim?.socialIndex ?? null)
    // 3D hover feedback (emissive glow + label brighten + lift). The DOM hint
    // above is a separate store path — without these two calls the crates
    // themselves never react to the beam.
    ctx.environment.roomBoxes.setHovered(aim?.boxIndex ?? null)
    const cratesAnimating = ctx.environment.roomBoxes.update(dt)
    // Same for the wall plaques above the crates (glow only, no lift/shadow).
    ctx.environment.socialSigns.setHovered(aim?.socialIndex ?? null)
    ctx.environment.socialSigns.update(dt)
    // Moving casters under the room lamp: the door leaf and/or a crate
    // mid-lift. Re-bake EVERY frame while they move (slow rates hatched the
    // leaf), plus one exact bake at settle — see updateRoomShadow.
    updateRoomShadow(ctx.environment.hallDoor.swingAnimating, cratesAnimating)

    ctx.environment.starfield.update(elapsed)

    // The flashlight is dead inside the window gallery and returns to its
    // previous state the moment the player exits — backward or forward.
    const inWindowZone = isInWindowZone(
      ctx.player.body.x,
      ctx.environment.windows.layout.zoneStartX,
      ctx.environment.windows.layout.zoneEndX
    )
    if (isWindowZoneLock() !== inWindowZone) setWindowZoneLock(inWindowZone)

    // Linear-lighting pipeline: composer renders the scene in linear space,
    // blooms emissive surfaces (flashlight lens), then tone-maps to sRGB.
    // Manual info reset (autoReset=false at creation) so renderer.info
    // accumulates every pass of this frame instead of only the last one.
    ctx.renderer.info.reset()
    ctx.post.composer.render(dt)
    animationFrameId = requestAnimationFrame(tick)
  }

  async function init(container: HTMLElement, canvas: HTMLCanvasElement) {
    const generation = ++initGeneration
    try {
      containerEl = container
      setLoadingProgress(0, 0)

      const scene = createScene()
      const camera = createPerspectiveCamera(container.clientWidth || 1, container.clientHeight || 1)
      const renderer = createRenderer(canvas)
      const post = createComposer(renderer, scene, camera)

      await yieldFrame()
      if (generation !== initGeneration) return
      setLoadingProgress(1, 20)

      const environment = createStageEnvironment(camera)
      scene.add(environment.root)

      const lights = createLights()
      addLightsToScene(scene, lights)

      await yieldFrame()
      if (generation !== initGeneration) return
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
      if (generation !== initGeneration) return
      setLoadingProgress(3, 60)

      // Laser raycast targets: EVERY solid stage mesh — crates, plaques, both
      // corridor shells, the bright room, windows/TV cart and the door — so
      // the beam always terminates on whatever the player can see, including
      // the gallery corridor seen back through the open doorway. (The old
      // list traversed only room.group + hallDoor.group, which missed the
      // hall2 floor/ceiling/window wall after streaming re-parented them —
      // the beam ran its full range with no impact dot.) Clear films / decals
      // are filtered out; the paper sheet is skipped so a held page never
      // eats the beam.
      const laserTargets = collectLaserTargets(
        environment.root,
        new Set<THREE.Object3D>([environment.paper.mesh])
      )

      instance.value = {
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

      handleResize()
      applyCurrentPixelRatio()

      await yieldFrame()
      if (generation !== initGeneration) return
      setLoadingProgress(4, 80)

      // Warm-up renders with every streamed section visible, while the
      // loading overlay is still up. Shader programs compile and section
      // textures upload HERE — not in the frame the player first opens the
      // door (measured as a ~0.5s stall at the trigger; the door fills the
      // whole screen exactly then, so BOTH views must be warmed).
      // The player rig re-poses the camera on the first tick, so none of
      // this is visible on screen.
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
      if (generation !== initGeneration) return
      setLoadingProgress(4, 90)

      // (b) inside the room — shell, crates, labels, ceiling panel
      camera.position.set(roomMidX + 2.6, 1.65, roomMidZ)
      camera.lookAt(roomMidX - 1.5, 1.1, roomMidZ)
      camera.updateMatrixWorld(true)
      post.composer.render(0)

      resizeObserver = new ResizeObserver(handleResize)
      resizeObserver.observe(container)
      // Mobile chrome collapses/expands (URL bar) and rotation swaps the
      // axes without always resizing the container; listen on the windows
      // too so the canvas never keeps a stale size/aspect after either.
      window.addEventListener('resize', handleResize)
      window.addEventListener('orientationchange', handleResize)
      window.visualViewport?.addEventListener('resize', handleResize)

      animationFrameId = requestAnimationFrame(tick)

      // Expose official Three.js diagnostics for profilers and automated test harnesses
      if (typeof window !== 'undefined') {
        ;(window as unknown as { __THREE_GAME_DIAGNOSTICS__?: unknown }).__THREE_GAME_DIAGNOSTICS__ = {
          renderer: renderer.info,
          get frame() {
            return frameCount
          },
          get player() {
            return {
              position: { x: player.body.x, y: playerConfig.eyeHeight, z: player.body.z },
              velocity: { x: player.body.velocityX, z: player.body.velocityZ }
            }
          },
          get state() {
            return {
              flashlight: useFlashlightState().enabled.value,
              brightness: useFlashlightState().brightness.value,
              paper: useInteractionState().paper.value,
              paperEverPicked: paperStore.paperEverPicked.value,
              paperFirstHint: paperStore.paperFirstHint.value,
              aboutPhotoMood: environment.paper.photoMood(),
              neon: useNeonState().neon.value
            }
          }
        }
      }

      setLoadingProgress(4, 100)
      setRendererStatus('ready')
    } catch (error) {
      if (generation !== initGeneration) return
      setRendererStatus('error', error instanceof Error ? error.message : String(error))
    }
  }

  function dispose() {
    initGeneration++
    if (animationFrameId !== null) {
      cancelAnimationFrame(animationFrameId)
      animationFrameId = null
    }

    resizeObserver?.disconnect()
    resizeObserver = null
    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', handleResize)
      window.removeEventListener('orientationchange', handleResize)
      window.visualViewport?.removeEventListener('resize', handleResize)
    }
    containerEl = null

    if (instance.value) {
      if (typeof window !== 'undefined') {
        delete (window as unknown as { __THREE_GAME_DIAGNOSTICS__?: unknown }).__THREE_GAME_DIAGNOSTICS__
      }

      const disposedTextures = new Set<THREE.Texture>()
      instance.value.scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh
        if (mesh.isMesh) {
          mesh.geometry?.dispose()
          const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
          for (const mat of materials) {
            if (!mat) continue
            const standard = mat as THREE.MeshStandardMaterial
            const maps = [standard.map, standard.bumpMap, standard.normalMap, standard.roughnessMap, standard.metalnessMap, standard.emissiveMap]
            for (const m of maps) {
              if (m && !disposedTextures.has(m)) {
                disposedTextures.add(m)
                m.dispose()
              }
            }
            mat.dispose()
          }
        }
      })
      instance.value.environment.dispose?.()
      instance.value.flashlight.dispose?.()
      instance.value.laser.dispose?.()
      instance.value.lights.dispose()
      instance.value.post.dispose()
      instance.value.renderer.dispose()
      instance.value = null
    }

    setRendererStatus('idle')
  }

  return {
    instance,
    init,
    dispose
  }
}
