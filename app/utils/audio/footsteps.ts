/**
 * Footsteps: real recorded steps (Kenney CC0 wood samples, random no-repeat
 * pick, rate jitter) whenever they have loaded; a procedural fallback synth
 * covers the pre-load / fetch-failure path.
 */
import { getAudioContext, getMasterGain, getNoiseBuffer, onAudioContextReady } from './context'
import { publicPath } from '~/utils/publicPath'

// Real-recorded footstep samples (public/sounds/footsteps/, CC0 Kenney
// wood steps). Loaded lazily on first audio-context creation; until (or
// unless) they decode, playFootstep falls back to the procedural synth.
let footstepBuffers: AudioBuffer[] = []
let footstepLoadAttempted = false
let lastFootstepIndex = -1
const FOOTSTEP_FILES = ['step-01.wav', 'step-02.wav', 'step-03.wav', 'step-04.wav', 'step-05.wav']

export function setFootstepSamples(buffers: AudioBuffer[]): void {
  footstepBuffers = buffers
}

function loadFootstepSamples(ctx: AudioContext): void {
  if (footstepLoadAttempted || typeof fetch !== 'function') return
  footstepLoadAttempted = true
  Promise.all(
    FOOTSTEP_FILES.map(async (file) => {
      const response = await fetch(publicPath(`/sounds/footsteps/${file}`))
      if (!response.ok) throw new Error(`footstep sample ${file}: ${response.status}`)
      return ctx.decodeAudioData(await response.arrayBuffer())
    })
  )
    .then((buffers) => {
      footstepBuffers = buffers
    })
    .catch(() => {
      footstepBuffers = []
    })
}

onAudioContextReady(loadFootstepSamples)

/** Footstep (sampled when loaded, otherwise procedural fallback). */
export function playFootstep(isLeft = true, intensity = 1): void {
  const ctx = getAudioContext()
  const masterGain = getMasterGain()
  const noiseBuffer = getNoiseBuffer()
  if (!ctx || !masterGain || !noiseBuffer) return

  const now = ctx.currentTime
  const level = Number.isFinite(intensity) ? Math.min(1.3, Math.max(0.7, intensity)) : 1
  const jitter = (): number => 1 + (Math.random() * 2 - 1) * 0.12

  // Sampled steps: random recording, never the same one twice in a row,
  // slight rate jitter; sprint steps play a touch faster and louder.
  if (footstepBuffers.length > 0) {
    let index = Math.floor(Math.random() * footstepBuffers.length)
    if (footstepBuffers.length > 1) {
      while (index === lastFootstepIndex) {
        index = Math.floor(Math.random() * footstepBuffers.length)
      }
    }
    lastFootstepIndex = index
    const buffer = footstepBuffers[index]
    if (!buffer) return
    const src = ctx.createBufferSource()
    src.buffer = buffer
    src.playbackRate.value = (0.94 + Math.random() * 0.12) * (level > 1.15 ? 1.08 : 1)
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.9 * level, now)
    src.connect(gain)
    gain.connect(masterGain)
    src.start(now)
    return
  }

  // 1. Soft floor body: steady low sine, gentle attack, no pitch knock.
  const bodyOsc = ctx.createOscillator()
  const bodyGain = ctx.createGain()
  const bodyFilter = ctx.createBiquadFilter()

  bodyOsc.type = 'sine'
  const bodyFreq = (isLeft ? 58 : 64) * jitter()
  bodyOsc.frequency.setValueAtTime(bodyFreq, now)
  bodyOsc.frequency.exponentialRampToValueAtTime(bodyFreq * 0.9, now + 0.12)

  bodyFilter.type = 'lowpass'
  bodyFilter.frequency.setValueAtTime(150, now)
  bodyFilter.Q.setValueAtTime(0.6, now)

  bodyGain.gain.setValueAtTime(0.0001, now)
  bodyGain.gain.linearRampToValueAtTime(0.18 * level, now + 0.012)
  bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16)

  bodyOsc.connect(bodyFilter)
  bodyFilter.connect(bodyGain)
  bodyGain.connect(masterGain)
  bodyOsc.start(now)
  bodyOsc.stop(now + 0.18)

  // 2. Broadband sole contact: filtered noise burst (random slice of the
  // shared noise buffer at a random rate — never the same segment twice).
  const sole = ctx.createBufferSource()
  sole.buffer = noiseBuffer
  sole.playbackRate.value = (0.92 + Math.random() * 0.16) * (isLeft ? 0.98 : 1.02)

  const soleFilter = ctx.createBiquadFilter()
  soleFilter.type = 'lowpass'
  soleFilter.frequency.setValueAtTime(
    (isLeft ? 950 : 1050) * jitter() * (0.85 + 0.15 * level),
    now
  )
  soleFilter.Q.setValueAtTime(0.5, now)

  const soleGain = ctx.createGain()
  soleGain.gain.setValueAtTime(0.0001, now)
  soleGain.gain.linearRampToValueAtTime(0.3 * level, now + 0.008)
  soleGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13)

  sole.connect(soleFilter)
  soleFilter.connect(soleGain)
  soleGain.connect(masterGain)
  sole.start(now, Math.random() * 0.7)
  sole.stop(now + 0.15)

  // 3. Quiet friction tail: darker, slower noise trailing the impact.
  const tailStart = now + 0.01
  const tail = ctx.createBufferSource()
  tail.buffer = noiseBuffer
  tail.playbackRate.value = 0.75 + Math.random() * 0.1

  const tailFilter = ctx.createBiquadFilter()
  tailFilter.type = 'lowpass'
  tailFilter.frequency.setValueAtTime(420 * jitter(), tailStart)
  tailFilter.Q.setValueAtTime(0.5, tailStart)

  const tailGain = ctx.createGain()
  tailGain.gain.setValueAtTime(0.0001, tailStart)
  tailGain.gain.linearRampToValueAtTime(0.07 * level, tailStart + 0.02)
  tailGain.gain.exponentialRampToValueAtTime(0.0001, tailStart + 0.2)

  tail.connect(tailFilter)
  tailFilter.connect(tailGain)
  tailGain.connect(masterGain)
  tail.start(tailStart, Math.random() * 0.7)
  tail.stop(tailStart + 0.22)
}
