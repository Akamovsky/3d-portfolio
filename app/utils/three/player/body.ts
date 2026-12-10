import { playerConfig } from '~/config/three/player.config'
import { moveWithCollision, type CollisionWorld } from '~/utils/three/collision'
import type { MoveCommand } from '~/utils/input/moveInput'

export interface PlayerBody {
  x: number
  z: number
  velocityX: number
  velocityZ: number
}

export function createPlayerBody(x: number, z: number): PlayerBody {
  return { x, z, velocityX: 0, velocityZ: 0 }
}

export function updatePlayerBody(
  body: PlayerBody,
  command: MoveCommand,
  yaw: number,
  dt: number,
  world: CollisionWorld
): void {
  // Boolean keys (desktop) and analog axes (touch joystick) SUM, then clamp:
  // a hybrid device can hold W with one hand and tilt the stick with the
  // other, and neither input may push the wish direction past full tilt.
  // `?? 0` keeps older partial command literals (tests) working.
  const clampAxis = (value: number): number =>
    Math.max(-1, Math.min(1, Number.isFinite(value) ? value : 0))
  const forwardInput = clampAxis(
    (command.forward ? 1 : 0) - (command.backward ? 1 : 0) + (command.axisY ?? 0)
  )
  const strafeInput = clampAxis(
    (command.right ? 1 : 0) - (command.left ? 1 : 0) + (command.axisX ?? 0)
  )

  let targetVX = 0
  let targetVZ = 0

  if (forwardInput !== 0 || strafeInput !== 0) {
    const speed = command.sprint ? playerConfig.sprintSpeed : playerConfig.walkSpeed
    const sin = Math.sin(yaw)
    const cos = Math.cos(yaw)
    const dirX = -sin * forwardInput + cos * strafeInput
    const dirZ = -cos * forwardInput - sin * strafeInput
    const length = Math.hypot(dirX, dirZ) || 1
    // Analog magnitude scales speed: a half-tilted stick walks at half
    // pace. The boolean-only paths are unaffected — a single key has
    // length 1, and a key diagonal clamps back to full speed.
    const magnitude = Math.min(length, 1)
    targetVX = (dirX / length) * speed * magnitude
    targetVZ = (dirZ / length) * speed * magnitude
  }

  const smoothing = 1 - Math.exp(-playerConfig.acceleration * dt)
  body.velocityX += (targetVX - body.velocityX) * smoothing
  body.velocityZ += (targetVZ - body.velocityZ) * smoothing

  moveWithCollision(body, body.velocityX * dt, body.velocityZ * dt, world)
}
