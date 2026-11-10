import type { PaperInteractionState } from '~/stores/interactionState'
import { playerConfig } from '~/config/three/player.config'

export function isWithinInteractionRange(
  px: number,
  pz: number,
  targetX: number,
  targetZ: number,
  range: number
): boolean {
  if (range <= 0) return false
  return Math.hypot(px - targetX, pz - targetZ) <= range
}

/**
 * True when the player is close enough AND actually facing the target.
 *
 * `aimToleranceDeg` was configured and tested but never read, so the paper
 * could be picked up with your back to it. This is the missing half of the
 * interaction check: distance alone is not "looking at it".
 */
export function isAimedAtTarget(
  px: number,
  pz: number,
  targetX: number,
  targetZ: number,
  yaw: number,
  toleranceDeg: number
): boolean {
  const dx = targetX - px
  const dz = targetZ - pz
  // Degenerate case: standing exactly on the target counts as aimed.
  if (dx === 0 && dz === 0) return true

  // Player forward vector for yaw (matches body.ts: dirX = -sin, dirZ = -cos).
  const forwardX = -Math.sin(yaw)
  const forwardZ = -Math.cos(yaw)

  const length = Math.hypot(dx, dz)
  const dot = (dx / length) * forwardX + (dz / length) * forwardZ
  // Clamp before acos: float error can push the dot just outside [-1, 1].
  const angleDeg = (Math.acos(Math.min(1, Math.max(-1, dot))) * 180) / Math.PI
  return angleDeg <= toleranceDeg
}

export function nextPaperStateOnInteract(
  current: PaperInteractionState,
  inRange: boolean
): PaperInteractionState {
  if (!inRange) return current
  return current === 'held' ? 'onDesk' : 'held'
}

export function interactKeyLabel(): string {
  return playerConfig.interactKey.replace(/^Key/, '')
}
