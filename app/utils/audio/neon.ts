/** Neon tube flicker / ignition sounds. */
import { getAudioContext, getMasterGain, getNoiseBuffer } from './context'

/**
 * Authentic neon tube ignition / flicker zap.
 * Simulates electrical starter arcing (120Hz ballast buzz + high-frequency crackle).
 */
export function playNeonFlicker(): void {
  const ctx = getAudioContext()
  const masterGain = getMasterGain()
  const noiseBuffer = getNoiseBuffer()
  if (!ctx || !masterGain || !noiseBuffer) return

  const now = ctx.currentTime
  const duration = 0.07 + Math.random() * 0.05

  // 1. 120Hz electrical mains buzz
  const osc = ctx.createOscillator()
  const oscGain = ctx.createGain()
  osc.type = 'sawtooth'
  osc.frequency.setValueAtTime(120, now)

  const oscFilter = ctx.createBiquadFilter()
  oscFilter.type = 'bandpass'
  oscFilter.frequency.setValueAtTime(360, now)
  oscFilter.Q.setValueAtTime(3.0, now)

  oscGain.gain.setValueAtTime(0.22, now)
  oscGain.gain.exponentialRampToValueAtTime(0.001, now + duration)

  osc.connect(oscFilter)
  oscFilter.connect(oscGain)
  oscGain.connect(masterGain)
  osc.start(now)
  osc.stop(now + duration + 0.01)

  // 2. High-voltage arc crackle
  const noiseSource = ctx.createBufferSource()
  noiseSource.buffer = noiseBuffer

  const noiseFilter = ctx.createBiquadFilter()
  noiseFilter.type = 'highpass'
  noiseFilter.frequency.setValueAtTime(1400, now)

  const noiseGain = ctx.createGain()
  noiseGain.gain.setValueAtTime(0.14, now)
  noiseGain.gain.exponentialRampToValueAtTime(0.001, now + duration * 0.8)

  noiseSource.connect(noiseFilter)
  noiseFilter.connect(noiseGain)
  noiseGain.connect(masterGain)
  noiseSource.start(now)
  noiseSource.stop(now + duration)
}

/**
 * Full neon ignition sequence: starter strike burst followed by settling warm hum.
 */
export function playNeonIgnition(): void {
  playNeonFlicker()

  const ctx = getAudioContext()
  const masterGain = getMasterGain()
  if (!ctx || !masterGain) return

  const now = ctx.currentTime
  const osc = ctx.createOscillator()
  const oscGain = ctx.createGain()
  osc.type = 'sawtooth'
  osc.frequency.setValueAtTime(120, now)

  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(280, now)

  oscGain.gain.setValueAtTime(0.001, now)
  oscGain.gain.linearRampToValueAtTime(0.12, now + 0.08)
  oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.75)

  osc.connect(filter)
  filter.connect(oscGain)
  oscGain.connect(masterGain)
  osc.start(now + 0.04)
  osc.stop(now + 0.8)
}
