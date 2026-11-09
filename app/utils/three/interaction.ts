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
