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
    // 1024² (was 512²): the corridor's contact shadows — the desk, the door,
    // the paper's edge — were too coarse to read at 512² on the dark floor.
    // This pass covers only the flashlight's 54° cone with ~30 casters, so
    // the extra texels are cheap next to the room lamp's cube map.
    mapSize: 1024,
    bias: 0,
    normalBias: 0.001,
    near: 0.15,
    far: 40
  }
}
