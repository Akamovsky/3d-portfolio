/** Mechanical flashlight switch click (distinct ON vs OFF transients). */
import { getAudioContext, getMasterGain, getNoiseBuffer } from './context'

/**
 * Realistic mechanical switch click for the flashlight.
 * ON has a crisper, higher-pitch latch snap; OFF has a slightly softer release thunk.
 */
export function playFlashlightClick(isOn: boolean): void {
  const ctx = getAudioContext()
  const masterGain = getMasterGain()
  const noiseBuffer = getNoiseBuffer()
  if (!ctx || !masterGain || !noiseBuffer) return

  const now = ctx.currentTime
  const snapFreq = isOn ? 2900 : 2200
  const bodyFreq = isOn ? 1400 : 1050

  // 1. Sharp switch latch snap (short bandpassed impulse)
  const snapSource = ctx.createBufferSource()
  snapSource.buffer = noiseBuffer

  const snapFilter = ctx.createBiquadFilter()
  snapFilter.type = 'bandpass'
  snapFilter.frequency.setValueAtTime(snapFreq, now)
  snapFilter.Q.setValueAtTime(5.5, now)

  const snapGain = ctx.createGain()
  snapGain.gain.setValueAtTime(0.24, now)
  snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.012)

  snapSource.connect(snapFilter)
  snapFilter.connect(snapGain)
  snapGain.connect(masterGain)
  snapSource.start(now)
  snapSource.stop(now + 0.015)

  // 2. Casing resonant ring
  const osc = ctx.createOscillator()
  const oscGain = ctx.createGain()
  osc.type = 'triangle'
  osc.frequency.setValueAtTime(bodyFreq, now)
  osc.frequency.exponentialRampToValueAtTime(bodyFreq * 0.75, now + 0.024)

  oscGain.gain.setValueAtTime(0.18, now)
  oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.028)

  osc.connect(oscGain)
  oscGain.connect(masterGain)
  osc.start(now)
  osc.stop(now + 0.032)
}
