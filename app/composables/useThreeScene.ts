import { shallowRef, type Ref } from 'vue'
import type * as THREE from 'three'
import { setRendererStatus, setFps } from '~/stores/rendererState'
import { createTickDriver } from '~/utils/three/createTickDriver'
import { initializeStage, applySceneSize } from '~/utils/three/initStage'
import type { PostProcessingRig } from '~/utils/three/createComposer'
import type { StageEnvironment } from '~/utils/three/objects/stage/createStageEnvironment'
import type { SceneLights } from '~/utils/three/createLights'
import type { Player } from '~/utils/three/player/createPlayer'
import type { FlashlightRig } from '~/utils/three/player/flashlight'
import type { LaserPointerRig } from '~/utils/three/player/createLaserPointer'
import {
  useInteractionState
} from '~/stores/interactionState'
import { useFlashlightState } from '~/stores/flashlightState'
import { useNeonState } from '~/stores/neonState'
import { playerConfig } from '~/config/three/player.config'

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

/**
 * Scene lifecycle + render loop. Bootstrap lives in `utils/three/initStage.ts`
 * (staged async init + warm-up renders), per-frame gameplay in
 * `utils/three/createTickDriver.ts`; this composable only owns the rAF loop,
 * timing/FPS sampling, resize wiring, diagnostics and disposal.
 */
export function useThreeScene() {
  const instance: Ref<ThreeSceneInstance | null> = shallowRef(null)
  const paperStore = useInteractionState()

  let containerEl: HTMLElement | null = null
  // Bumped on dispose so a staged async init() bails instead of
  // resurrecting a torn-down scene after its awaits.
  let initGeneration = 0
  let resizeObserver: ResizeObserver | null = null
  let animationFrameId: number | null = null
  let lastTime: number | null = null
  let elapsed = 0
  let frameCount = 0
  // FPS sampling: accumulate frames over a window instead of per-frame math.
  let fpsFrames = 0
  let fpsElapsed = 0
  let lastFpsTime: number | null = null
  const driver = createTickDriver()

  function handleResize(): void {
    if (!instance.value || !containerEl) return
    applySceneSize(instance.value, containerEl)
  }

  function tick(time: number): void {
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

    driver.tick(ctx, dt, elapsed)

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
      const created = await initializeStage(
        container,
        canvas,
        () => generation !== initGeneration
      )
      if (!created || generation !== initGeneration) return
      instance.value = created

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
          renderer: created.renderer.info,
          get frame() {
            return frameCount
          },
          get player() {
            return {
              position: {
                x: created.player.body.x,
                y: playerConfig.eyeHeight,
                z: created.player.body.z
              },
              velocity: {
                x: created.player.body.velocityX,
                z: created.player.body.velocityZ
              }
            }
          },
          get state() {
            return {
              flashlight: useFlashlightState().enabled.value,
              brightness: useFlashlightState().brightness.value,
              paper: useInteractionState().paper.value,
              paperEverPicked: paperStore.paperEverPicked.value,
              paperFirstHint: paperStore.paperFirstHint.value,
              aboutPhotoMood: created.environment.paper.photoMood(),
              neon: useNeonState().neon.value
            }
          }
        }
      }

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
            const maps = [
              standard.map,
              standard.bumpMap,
              standard.normalMap,
              standard.roughnessMap,
              standard.metalnessMap,
              standard.emissiveMap
            ]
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
