import type { StageEnvironmentConfig } from './types'

export const environmentConfig: StageEnvironmentConfig = {
  room: {
    width: 4,
    depth: 18.6667,
    height: 3.2,
    wallThickness: 0.2,
    floorColor: 0xffffff,
    wallColor: 0x171310,
    ceilingColor: 0x0d0b09
  },
  desk: {
    width: 1.8,
    depth: 0.95,
    height: 0.78,
    topThickness: 0.08,
    legSize: 0.09,
    // Back near the first wall (spawn wall) with a ~2.3m gap behind it —
    // room for the player character to walk and stand behind the desk.
    position: { x: 0, z: 6.6 },
    woodColor: 0x3d3126
  },
  paper: {
    width: 0.28,
    depth: 0.38,
    position: { x: 0.0, y: 0.782, z: 6.58 },
    rotationDeg: 4,
    interactionRange: 2.2,
    aimToleranceDeg: 14,
    readingPose: {
      position: { x: 0, y: -0.02, z: -0.62 },
      tiltDegZ: 0
    },
    inspectionLight: {
      color: 0xffdfb0, // warm incandescent reading light
      intensity: 0.65,
      distance: 2.0,
      decay: 2,
      offset: { x: 0, y: 0.32, z: -0.22 }
    }
  },
  spawn: {
    // The character starts behind the desk — inside the gap between the desk
    // and the first wall — facing down the corridor over the desktop.
    position: { x: 0, z: 8.2 },
    yawDeg: 5,
    pitchDeg: -23
  },
  neon: {
    // First arrow: body centered within a wallpaper block on the main
    // corridor's right wall (block grid runs along z from the north wall's
    // inner face — block 8 spans z ∈ [-1.037, 0]).
    position: { x: 1.982, y: 1.6, z: 3.6 },
    color: 0xff3b30,
    glowColor: 0xff1414,
    offColor: 0x8d9297,
    glowLight: {
      // Very faint, subtle red illumination (not overly bright or intense)
      intensity: 3.6,
      distance: 5
    }
  },
  neon2: {
    // Second arrow: snapped flush against hall2's north wall (inner face at
    // z = -depth/2, tube proud by its 18mm radius) and body centered within
    // the east-most wallpaper block of its own wall segment — well clear of
    // the picture wall and far away from the window row at the far end.
    position: { x: -2.8, y: 1.6, z: -9.3153 },
    color: 0xff3b30,
    glowColor: 0xff1414,
    offColor: 0x8d9297,
    glowLight: {
      intensity: 3.6,
      distance: 5
    }
  }
}
