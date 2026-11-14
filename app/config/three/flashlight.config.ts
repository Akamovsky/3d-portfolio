import type { FlashlightConfig } from './types'

export const flashlightConfig: FlashlightConfig = {
  color: 0xffd9a3, // vintage incandescent beam
  intensity: 7,
  distance: 30,
  angleDeg: 27,
  penumbra: 0.65,
  decay: 2,
  lens: { color: 0xffe3b3, emissiveIntensity: 6 },
  brightness: {
    start: 1,
    min: 0.35,
    max: 2,
    step: 0.15
  },
  transition: { speed: 14 },
  castShadow: true,
  startsOn: true,
  targetDistance: 10,
  handOffset: { x: 0.24, y: -0.2, z: -0.45 },
  shadow: {
    // 512²: re-rendered every frame (the light follows the player's view).
    // PCF filtering keeps the edges clean; 1024²/2048² quadrupled the shadow
    // depth-pass fill-rate for no visible gain at this scene scale.
    mapSize: 512,
    bias: 0,
    normalBias: 0.001,
    near: 0.15,
    far: 40
  }
}
