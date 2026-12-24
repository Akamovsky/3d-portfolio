import * as THREE from 'three'
import type { ThreeSceneInstance } from '~/composables/useThreeScene'
import {
  flashlightShadowRebake,
  isInWindowZone,
  shouldActivateGallery,
  shouldCullCorridorLights,
  shouldPlaySwapClick,
  shouldShowPaperFirstHint,
  resolveZoneHint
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
import { setActiveWindow, useTvState } from '~/stores/tvState'
import { setZoneHint, type ZoneHintId } from '~/stores/zoneHintState'
import { useNeonState, activateGalleryPhase } from '~/stores/neonState'
import { setBoxHovered, useBoxReader } from '~/stores/boxReader'
import { setSocialLinkHovered, useSocialLinkState } from '~/stores/socialLinkState'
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
 * state + active-window store mirror, archive crate hover + in-world open
 * state, galley/room streaming and lamp shadow re-bakes, starfield animation.
 * The composable owns only the rAF loop, timing/FPS sampling and rendering.
 */
export function createTickDriver(): TickDriver {
  const paperStore = useInteractionState()
  const flashlightStore = useFlashlightState()
  const neonStore = useNeonState()
  const qualityStore = useQualityState()
  const tvState = useTvState()
  const boxReader = useBoxReader()
  const socialState = useSocialLinkState()

  let lastBrightness = -1
  let zoneProbeX = Number.NaN
  let zoneProbeZ = Number.NaN
  let zoneInteraction: ZoneHintId | null = null
  let zoneResult: ZoneHintId | null = null
  let zoneOccludedPrev = false
  const shadowCamPos = new THREE.Vector3()
  const shadowCamQuat = new THREE.Quaternion()
  let shadowCamInit = false
  // Flashlight depth-map throttle (ms): the preset may space re-bakes while
  // moving (High re-bakes every frame).
  let flashShadowCooldownMs = 0
  // Room-lamp cube-shadow re-bake state: settle-only (one exact bake when the
  // door/crate finishes moving) — six depth passes, never per frame.
  let doorSwingPrev = false
  let cratesPrev = false
  // Paper motion for the flashlight shadow gate: the sheet keeps flying
  // after its state flips to 'onDesk', so its own moved flag (plus one
  // settle frame) must re-bake the map, not just the 'held' state.
  let paperMovedPrev = false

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
    const insideRoom = ctx.player.body.x < ctx.environment.room.roomEnterX
    // No shadow pass while the beam is off, zone-locked in the gallery, or
    // holstered for the laser inside the archive room — the spotlight stays
    // in the shader light list (constant count) but its depth map is not
    // re-rendered for zero-intensity frames.
    const flashlightBeamActive = enabled.value && !insideRoom
    flashShadowCooldownMs = Math.max(0, flashShadowCooldownMs - dt * 1000)
    if (
      flashlightBeamActive &&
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
    ctx.environment.room.update(
      ctx.player.body.x,
      dt,
      ctx.environment.hallDoor.sealed,
      ctx.environment.hallDoor.openTarget
    )
    ctx.environment.updateSections(ctx.player.body.x, paperStore.paper.value === 'onDesk')
    // Cull the corridor's neon/fluorescent lights while both corridor sections
    // are streamed out (sealed inside the archive room). In Low they are also
    // culled the moment the player is inside the room even if the door is
    // still open, dropping those point lights from the room's fragment loop.
    // Every visibility combination is precompiled in the loader light ladder.
    const corridorVisible =
      ctx.environment.sections.hall1Vista.shown || ctx.environment.sections.hall2.shown
    const lowGraphics = qualityStore.effective.value === 'low'
    if (shouldCullCorridorLights(corridorVisible, insideRoom, lowGraphics)) {
      for (const l of ctx.environment.neon.segmentLights) l.visible = false
      for (const l of ctx.environment.neon2.segmentLights) l.visible = false
      for (const l of ctx.environment.frames.fluorescent.segmentLights) l.visible = false
    }

    // STRICT XOR swap at the room boundary: entering the room REMOVES the
    // flashlight from the scene graph and mounts the laser; exiting lowers
    // the laser first, then stages the flashlight's re-mount. The two devices
    // are never in the hand at the same time.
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
    const aim = ctx.laser.update(
      dt,
      ctx.camera,
      ctx.laserTargets,
      boxReader.open.value !== null
    )
    setBoxHovered(aim?.boxIndex ?? null)
    setSocialLinkHovered(aim?.socialIndex ?? null)
    // 3D hover/open feedback: hover = label glow + lift; open = crate slides
    // forward, lid leans aside and the project sheet rises from inside. The
    // DOM hints mirror the same store — without these calls the crates never
    // react to the beam / selection.
    ctx.environment.roomBoxes.setHovered(aim?.boxIndex ?? null)
    ctx.environment.roomBoxes.setOpen(boxReader.open.value)
    const cratesAnimating = ctx.environment.roomBoxes.update(dt)
    // Same for the wall plaques above the crates (glow only, no lift/shadow).
    ctx.environment.socialSigns.setHovered(aim?.socialIndex ?? null)
    ctx.environment.socialSigns.update(dt)
    // Nearby-item label: interaction state wins over position so items aimable
    // from afar (e.g. a crate with the laser from the doorway) still explain
    // themselves; otherwise expand the proximity zones generously.
    const interactionZone: ZoneHintId | null =
      paperStore.paper.value === 'held' || paperStore.interactable.value
        ? 'about'
        : tvState.activeWindow.value !== null
          ? 'career'
          : boxReader.hovered.value !== null ||
              boxReader.open.value !== null ||
              socialState.hovered.value !== null
            ? 'projects'
            : null
    // Recompute only when the player moved enough to cross a zone edge or the
    // interaction state changed (avoids per-frame allocations while idle).
    // The proximity label hides while a crate is open so nothing competes
    // with the in-world sheet the visitor is reading.
    const zoneOccluded = boxReader.open.value !== null
    const px = ctx.player.body.x
    const pz = ctx.player.body.z
    if (
      interactionZone !== zoneInteraction ||
      zoneOccluded !== zoneOccludedPrev ||
      Math.abs(px - zoneProbeX) > 0.01 ||
      Math.abs(pz - zoneProbeZ) > 0.01
    ) {
      zoneProbeX = px
      zoneProbeZ = pz
      zoneInteraction = interactionZone
      zoneOccludedPrev = zoneOccluded
      zoneResult = resolveZoneHint(
        {
          playerX: px,
          playerZ: pz,
          paperX: environmentConfig.paper.position.x,
          paperZ: environmentConfig.paper.position.z,
          roomXWest: ctx.environment.room.bounds.xWest,
          roomXEast: ctx.environment.room.bounds.xEast,
          windowZoneStartX: ctx.environment.windows.layout.zoneStartX,
          windowZoneEndX: ctx.environment.windows.layout.zoneEndX
        },
        interactionZone
      )
      setZoneHint(zoneOccluded ? null : zoneResult)
    }
    // Track moving casters for the flashlight shadow-settle gate (the room
    // lamp's cube shadow maps are pre-baked for both door states at load).
    doorSwingPrev = ctx.environment.hallDoor.swingAnimating
    cratesPrev = cratesAnimating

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
