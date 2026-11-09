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
  const forwardInput = (command.forward ? 1 : 0) - (command.backward ? 1 : 0)
  const strafeInput = (command.right ? 1 : 0) - (command.left ? 1 : 0)

  let targetVX = 0
  let targetVZ = 0

  if (forwardInput !== 0 || strafeInput !== 0) {
    const speed = command.sprint ? playerConfig.sprintSpeed : playerConfig.walkSpeed
    const sin = Math.sin(yaw)
    const cos = Math.cos(yaw)
    const dirX = -sin * forwardInput + cos * strafeInput
    const dirZ = -cos * forwardInput - sin * strafeInput
    const length = Math.hypot(dirX, dirZ) || 1
    targetVX = (dirX / length) * speed
    targetVZ = (dirZ / length) * speed
  }

  const smoothing = 1 - Math.exp(-playerConfig.acceleration * dt)
  body.velocityX += (targetVX - body.velocityX) * smoothing
  body.velocityZ += (targetVZ - body.velocityZ) * smoothing

  moveWithCollision(body, body.velocityX * dt, body.velocityZ * dt, world)
}
