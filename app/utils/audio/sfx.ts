/**
 * Public audio facade. The engine is split by concern:
 * - context.ts    shared AudioContext, master gain, noise buffer, mute, unlock
 * - footsteps.ts  sampled CC0 wood steps + procedural fallback
 * - devices.ts    flashlight switch click
 * - neon.ts       neon flicker / ignition
 * - door.ts       sensor door roller shutter
 * - ambience.ts   room-lamp electrical crackle
 */
export {
  getAudioContext,
  isMuted,
  setMuted,
  toggleMuted,
  initAudio,
  resumeAudio
} from './context'
export { setFootstepSamples, playFootstep } from './footsteps'
export { playFlashlightClick } from './devices'
export { playNeonFlicker, playNeonIgnition } from './neon'
export { playRollerShutter } from './door'
export { playElectricalCrackle } from './ambience'
