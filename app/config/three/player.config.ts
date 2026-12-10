import type { PlayerConfig } from './types'

export const playerConfig: PlayerConfig = {
  eyeHeight: 1.65,
  walkSpeed: 1.4,
  sprintSpeed: 5.2,
  acceleration: 12,
  lookSensitivity: 0.0021,
  pitchLimitDeg: 85,
  playerRadius: 0.35,
  interactKey: 'KeyE',
  bobbing: {
    frequency: 5.8,
    verticalAmplitude: 0.058,
    horizontalAmplitude: 0.028
  },
  sprintFovKick: 3.5,
  sprintCadenceFactor: 1.8,
  sprintAmplitudeBoost: 1.5,
  touch: {
    // A ~750 px drag turns the view 180° — fast enough to aim around a
    // crate without endless swiping, slow enough to land the laser dot.
    lookSensitivity: 0.0042,
    deadzone: 0.12,
    sprintThreshold: 0.92
  }
}
