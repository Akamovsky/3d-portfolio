/** Short electrical crackle bursts for the room lamp's flicker dips. */
import { getAudioContext, getMasterGain, getNoiseBuffer } from './context'

/** Short electrical crackle bursts for the room lamp's flicker dips. */
export function playElectricalCrackle(): void {
  const ctx = getAudioContext()
  const masterGain = getMasterGain()
  const noiseBuffer = getNoiseBuffer()
  if (!ctx || !masterGain || !noiseBuffer) return
  const now = ctx.currentTime
  const bursts = 2 + Math.floor(Math.random() * 2)
  for (let b = 0; b < bursts; b++) {
    const t0 = now + b * (0.02 + Math.random() * 0.03)
    const src = ctx.createBufferSource()
    src.buffer = noiseBuffer
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(1800 + Math.random() * 1200, t0)
    filter.Q.setValueAtTime(4, t0)
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.05 + Math.random() * 0.05, t0)
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.03)
    src.connect(filter)
    filter.connect(gain)
    gain.connect(masterGain)
    src.start(t0, Math.random() * 0.5)
    src.stop(t0 + 0.05)
  }
}
