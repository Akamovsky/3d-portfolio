/** Roller-shutter motor hum + slat rattle for the sensor door. */
import { getAudioContext, getMasterGain, getNoiseBuffer } from './context'

/** Roller-shutter motor hum + slat rattle for the sensor door. */
export function playRollerShutter(opening: boolean): void {
  const ctx = getAudioContext()
  const masterGain = getMasterGain()
  const noiseBuffer = getNoiseBuffer()
  if (!ctx || !masterGain || !noiseBuffer) return
  const now = ctx.currentTime
  const duration = opening ? 0.85 : 0.65

  const osc = ctx.createOscillator()
  const oscGain = ctx.createGain()
  const oscFilter = ctx.createBiquadFilter()
  osc.type = 'sawtooth'
  osc.frequency.setValueAtTime(opening ? 44 : 52, now)
  osc.frequency.exponentialRampToValueAtTime(opening ? 58 : 40, now + duration)
  oscFilter.type = 'lowpass'
  oscFilter.frequency.setValueAtTime(220, now)
  oscGain.gain.setValueAtTime(0.0001, now)
  oscGain.gain.linearRampToValueAtTime(0.07, now + 0.06)
  oscGain.gain.exponentialRampToValueAtTime(0.0001, now + duration)
  osc.connect(oscFilter)
  oscFilter.connect(oscGain)
  oscGain.connect(masterGain)
  osc.start(now)
  osc.stop(now + duration + 0.05)

  const noise = ctx.createBufferSource()
  noise.buffer = noiseBuffer
  noise.loop = true
  const noiseFilter = ctx.createBiquadFilter()
  noiseFilter.type = 'bandpass'
  noiseFilter.frequency.setValueAtTime(850, now)
  noiseFilter.Q.setValueAtTime(1.2, now)
  const noiseGain = ctx.createGain()
  noiseGain.gain.setValueAtTime(0.0001, now)
  noiseGain.gain.linearRampToValueAtTime(0.05, now + 0.05)
  noiseGain.gain.exponentialRampToValueAtTime(0.001, now + duration)
  noise.connect(noiseFilter)
  noiseFilter.connect(noiseGain)
  noiseGain.connect(masterGain)
  noise.start(now, Math.random() * 0.5)
  noise.stop(now + duration + 0.05)
}
