import { playerConfig } from '~/config/three/player.config'

export interface CollisionBox {
  minX: number
  minZ: number
  maxX: number
  maxZ: number
  /** Streaming section this box belongs to (omitted = always-active core). */
  section?: string
}

export interface CollisionWorld {
  boxes: CollisionBox[]
}

export function buildCollisionWorld(boxes: CollisionBox[]): CollisionWorld {
  return { boxes }
}

export function collidesAt(x: number, z: number, world: CollisionWorld, radius = playerConfig.playerRadius): boolean {
  for (const box of world.boxes) {
    if (
      x > box.minX - radius &&
      x < box.maxX + radius &&
      z > box.minZ - radius &&
      z < box.maxZ + radius
    ) {
      return true
    }
  }
  return false
}

export function moveWithCollision(
  position: { x: number; z: number },
  deltaX: number,
  deltaZ: number,
  world: CollisionWorld,
  radius = playerConfig.playerRadius
): void {
  const nextX = position.x + deltaX
  if (!collidesAt(nextX, position.z, world, radius)) {
    position.x = nextX
  }

  const nextZ = position.z + deltaZ
  if (!collidesAt(position.x, nextZ, world, radius)) {
    position.z = nextZ
  }
}
