import * as THREE from 'three'
import { playerConfig } from '~/config/three/player.config'
import { cameraConfig } from '~/config/three/camera.config'
import { environmentConfig } from '~/config/three/environment.config'
import { createPlayerLook, applyPlayerLook, type PlayerLook } from './look'
import { createPlayerBody, updatePlayerBody, type PlayerBody } from './body'
import type { CollisionWorld } from '~/utils/three/collision'
import type { MoveCommand } from '~/utils/input/moveInput'
import { playFootstep } from '~/utils/audio/sfx'

export interface Player {
  look: PlayerLook
  body: PlayerBody
  update: (command: MoveCommand, dt: number) => void
  syncCamera: () => void
}

export function createPlayer(camera: THREE.PerspectiveCamera, world: CollisionWorld): Player {
  const look = createPlayerLook(environmentConfig.spawn.yawDeg)
  const body = createPlayerBody(environmentConfig.spawn.position.x, environmentConfig.spawn.position.z)

  let bobPhase = 0
  let bobX = 0
  let bobY = 0
  let bobRoll = 0
  let lastStepIndex = 0
  let fovKick = 0

  function update(command: MoveCommand, dt: number) {
    updatePlayerBody(body, command, look.yaw, dt, world)

    const speed = Math.hypot(body.velocityX, body.velocityZ)
    const isMoving = speed > 0.15

    const cfg = playerConfig.bobbing
    const freq = cfg?.frequency ?? 5.8
    const vertAmp = cfg?.verticalAmplitude ?? 0.058
    const horizAmp = cfg?.horizontalAmplitude ?? 0.028

    // Cadence scales with real speed but caps at a natural sprint stride;
    // amplitude grows from walk to full sprint for a weightier run.
    const speedRatio = speed / playerConfig.walkSpeed
    const cadence = Math.min(speedRatio, playerConfig.sprintCadenceFactor)
    const sprintSpan = playerConfig.sprintSpeed / playerConfig.walkSpeed - 1
    const ampBoost =
      1 +
      (playerConfig.sprintAmplitudeBoost - 1) *
        Math.min(Math.max(speedRatio - 1, 0) / sprintSpan, 1)

    if (isMoving) {
      bobPhase += dt * freq * cadence

      // Trigger footstep exactly once per step at the lowest point of the sine wave (every π phase increment)
      const stepIndex = Math.floor(bobPhase / Math.PI)
      if (stepIndex !== lastStepIndex) {
        lastStepIndex = stepIndex
        // Walk ~1.0, sprint ~1.3: footsteps get louder/brighter with speed.
        const intensity = Math.min(1.3, Math.max(0.75, 0.75 + speedRatio * 0.25))
        playFootstep(stepIndex % 2 === 0, intensity)
      }

      // Vertical bob: reaches lowest point (-vertAmp) exactly at bobPhase = k * π (when foot plants),
      // and crests at highest point (+vertAmp) at bobPhase = (k + 0.5) * π (mid-stride vault).
      const targetBobY = -Math.cos(bobPhase * 2) * vertAmp * ampBoost
      const targetBobX = Math.sin(bobPhase) * horizAmp * ampBoost
      const targetBobRoll = Math.sin(bobPhase) * 0.007 * ampBoost

      bobY = THREE.MathUtils.damp(bobY, targetBobY, 22, dt)
      bobX = THREE.MathUtils.damp(bobX, targetBobX, 22, dt)
      bobRoll = THREE.MathUtils.damp(bobRoll, targetBobRoll, 22, dt)
    } else {
      bobY = THREE.MathUtils.damp(bobY, 0, 8, dt)
      bobX = THREE.MathUtils.damp(bobX, 0, 8, dt)
      bobRoll = THREE.MathUtils.damp(bobRoll, 0, 8, dt)
    }

    // Sprint FOV kick: subtle vertical FOV widen while actually sprinting forward
    const kickTarget = command.sprint && isMoving ? 1 : 0
    fovKick = THREE.MathUtils.damp(fovKick, kickTarget, 6, dt)
  }

  function syncCamera() {
    const cosYaw = Math.cos(look.yaw)
    const sinYaw = Math.sin(look.yaw)
    // Lateral bob offset oriented along player's local right vector
    const swayX = cosYaw * bobX
    const swayZ = -sinYaw * bobX

    camera.position.set(body.x + swayX, playerConfig.eyeHeight + bobY, body.z + swayZ)
    applyPlayerLook(look, camera)
    camera.rotation.z = bobRoll

    const targetFov = cameraConfig.fov + playerConfig.sprintFovKick * fovKick
    if (camera.fov !== targetFov) {
      camera.fov = targetFov
      camera.updateProjectionMatrix()
    }
  }

  syncCamera()
  return { look, body, update, syncCamera }
}
