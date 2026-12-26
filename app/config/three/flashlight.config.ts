import type { FlashlightConfig } from './types'

export const flashlightConfig: FlashlightConfig = {
  color: 0xffd9a3, // vintage incandescent beam
  // Slightly brighter beam (was 7 cd): lifts the dark corridor pools without
  // washing out the paper/desk highlights.
  intensity: 8.5,
  distance: 30,
  // 33° (was 27°): the narrow cone left only a small pool around the desk,
  // so the desk's cast shadow read as a cramped patch instead of a
  // desk-sized silhouette. A slightly wider beam gives the shadow room.
  angleDeg: 33,
  penumbra: 0.65,
  decay: 2,
  lens: { color: 0xffe3b3, emissiveIntensity: 6.5 },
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
    mapSize: 1024,
    // Tight contact: the old normalBias (1mm) pushed small-caster shadows
    // (paper on the desk, desk feet) into detached mini-blobs — the
    // "shadow is too small and doesn't fit" report. A small depth bias keeps
    // the silhouette tight to its caster.
    bias: -0.0002,
    normalBias: 0.0004,
    near: 0.15,
    far: 22
  }
}
