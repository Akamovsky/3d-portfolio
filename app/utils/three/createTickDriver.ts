import * as THREE from 'three'
import type { ThreeSceneInstance } from '~/composables/useThreeScene'
import {
  flashlightShadowRebake,
  isInWindowZone,
  shadowRebakeNow,
  shouldActivateGallery,
  shouldPlaySwapClick,
  shouldShowPaperFirstHint
} from '~/utils/three/tickDecisions'
import {
  setWindowZoneLock,
  isWindowZoneLock,
  useFlashlightState
} from '~/stores/flashlightState'
import {
  useInteractionState,
  setPaperInteractable,
  setPaperFirstHint
} from '~/stores/interactionState'
import { setLaserEquipped } from '~/stores/deviceState'
import { setActiveWindow } from '~/stores/tvState'
import { useNeonState, activateGalleryPhase } from '~/stores/neonState'
import { setBoxHovered } from '~/stores/boxReader'
import { setSocialLinkHovered } from '~/stores/socialLinkState'
import { playFlashlightClick } from '~/utils/audio/sfx'
import { moveCommand } from '~/utils/input/moveInput'
import { environmentConfig } from '~/config/three/environment.config'
import { QUALITY_PRESETS } from '~/config/three/quality.config'
import { useQualityState } from '~/stores/qualityState'
import { isWithinInteractionRange, isAimedAtTarget } from '~/utils/three/interaction'

export interface TickDriver {
  /** Advances one simulation frame (everything before the composer render). */
  tick: (ctx: ThreeSceneInstance, dt: number, elapsed: number) => void
}

/**
 * Per-frame gameplay/simulation systems extracted from useThreeScene.tick:
 * paper pickup/shadow gate, flashlight & laser device swap, window TV/channel
 * state + active-window store mirror, archive crate hover + reader aim,
 * galley/room streaming and lamp shadow re-bakes, starfield animation.
 * The composable owns only the rAF loop, timing/FPS sampling and rendering.
 */
export function createTickDriver(): TickDriver {
  const paperStore = useInteractionState()
  const flashlightStore = useFlashlightState()
  const neonStore = useNeonState()
  const qualityStore = useQualityState()

  let lastBrightness = -1
  const shadowCamPos = new THREE.Vector3()
  const shadowCamQuat = new THREE.Quaternion()
  let shadowCamInit = false
  // Shadow re-bake throttles (ms) — the preset decides how often the
  // flashlight depth map and the room lamp's 6-face cube map may rebuild.
  let flashShadowCooldownMs = 0
  let roomShadowCooldownMs = 0
  // Room-lamp cube-shadow re-bake state. A cube bake is six depth passes of
  // the whole room, so while a caster moves it is throttled to the preset's
  // roomShadowIntervalMs (7–15 Hz) with one exact bake on the settle frame.
  // This removes the automatic-door frame drop while keeping the moving
  // leaf/crate shadow visually continuous.
  let doorSwingPrev = false
  let cratesPrev = false
  // Paper motion for the flashlight shadow gate: the sheet keeps flying
  // after its state flips to 'onDesk', so its own moved flag (plus one
  // settle frame) must re-bake the map, not just the 'held' state.
  let paperMovedPrev = false

  /**
   * Room-lamp shadow re-bake driver. Re-bakes every frame while a caster
   * actually moves (door leaf swing or crate lift) plus one settle frame;
   * idle frames bake nothing.
   */
  function updateRoomShadow(
    ctx: ThreeSceneInstance,
    doorSwinging: boolean,
    cratesAnimating: boolean,
    dt: number,
    intervalMs: number
  ): void {
    roomShadowCooldownMs = Math.max(0, roomShadowCooldownMs - dt * 1000)
    if (shadowRebakeNow(doorSwinging, cratesAnimating, doorSwingPrev, cratesPrev)) {
      const settling = !doorSwinging && !cratesAnimating
      if (settling || roomShadowCooldownMs <= 0) {
        ctx.environment.room.requestShadowUpdate()
        roomShadowCooldownMs = intervalMs
      }
    }
    doorSwingPrev = doorSwinging
    cratesPrev = cratesAnimating
  }

  function tick(ctx: ThreeSceneInstance, dt: number, elapsed: number): void {
    ctx.player.update(moveCommand, dt)
    ctx.player.syncCamera()

    // Run the paper BEFORE the flashlight shadow decision: its update reports
    // whether the mesh moved this frame. The return flight starts while the
    // state already reads 'onDesk' — gating the bake on 'held' froze the
    // sheet's shadow halfway to the desk.
    const paperMoved = ctx.environment.paper.update(paperStore.paper.value, dt, elapsed)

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
    const preset = QUALITY_PRESETS[qualityStore.effective.value]
    flashShadowCooldownMs = Math.max(0, flashShadowCooldownMs - dt * 1000)
    if (
      flashlightShadowRebake(cameraMoved, doorSwingPrev, cratesPrev, paperMoved, paperMovedPrev) &&
      flashShadowCooldownMs <= 0
    ) {
      ctx.flashlight.light.shadow.needsUpdate = true
      shadowCamPos.copy(ctx.camera.position)
      shadowCamQuat.copy(ctx.camera.quaternion)
      shadowCamInit = true
      flashShadowCooldownMs = preset.flashlightShadowIntervalMs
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
      ctx.environment.windows.activeIndex >= 0 ? ctx.environment.windows.activeIndex : null
    )
    ctx.environment.hallDoor.update(ctx.player.body.x, ctx.player.body.z, dt)
    ctx.environment.room.update(ctx.player.body.x, dt, ctx.environment.hallDoor.sealed)
    ctx.environment.updateSections(ctx.player.body.x, paperStore.paper.value === 'onDesk')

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
    // mid-lift. Re-bake EVERY frame while they move, plus one exact bake at
    // settle — see updateRoomShadow.
    updateRoomShadow(
      ctx,
      ctx.environment.hallDoor.swingAnimating,
      cratesAnimating,
      dt,
      preset.roomShadowIntervalMs
    )

    ctx.environment.starfield.update(elapsed)

    // The flashlight is dead inside the window gallery and returns to its
    // previous state the moment the player exits — backward or forward.
    const inWindowZone = isInWindowZone(
      ctx.player.body.x,
      ctx.environment.windows.layout.zoneStartX,
      ctx.environment.windows.layout.zoneEndX
    )
    if (isWindowZoneLock() !== inWindowZone) setWindowZoneLock(inWindowZone)
  }

  return { tick }
}
