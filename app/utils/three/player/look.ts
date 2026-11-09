import * as THREE from 'three'
import { playerConfig } from '~/config/three/player.config'
import { clamp, degToRad } from '~/utils/three/math'
import { environmentConfig } from '~/config/three/environment.config'

export interface PlayerLook {
  yaw: number
  pitch: number
}

export function createPlayerLook(yawDeg: number): PlayerLook {
  return {
    yaw: degToRad(yawDeg),
    pitch: degToRad(environmentConfig.spawn.pitchDeg)
  }
}

export function updatePlayerLook(look: PlayerLook, dxRad: number, dyRad: number): void {
  const limit = degToRad(playerConfig.pitchLimitDeg)
  look.yaw -= dxRad
  look.pitch = clamp(look.pitch - dyRad, -limit, limit)
}

export function applyPlayerLook(look: PlayerLook, camera: THREE.PerspectiveCamera): void {
  camera.rotation.order = 'YXZ'
  camera.rotation.y = look.yaw
  camera.rotation.x = look.pitch
}

export function lookDirection(look: PlayerLook): { x: number; y: number; z: number } {
  const cosPitch = Math.cos(look.pitch)
  return {
    x: -Math.sin(look.yaw) * cosPitch,
    y: Math.sin(look.pitch),
    z: -Math.cos(look.yaw) * cosPitch
  }
}
