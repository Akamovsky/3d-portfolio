/**
 * Procedural Web Audio SFX Engine
 * Synthesizes realistic sound effects entirely on the client:
 * - Footsteps: filtered noise contact + low-frequency floor thump
 * - Flashlight: mechanical dual-transient switch click (distinct ON vs OFF)
 * - Neon arrow: electrical ignition strike buzz + authentic 120Hz transformer hum
 *
 * Runs without external audio asset downloads, zero network latency,
 * and handles browser autoplay restrictions gracefully.
 */

let audioCtx: AudioContext | null = null
let masterGain: GainNode | null = null
let noiseBuffer: AudioBuffer | null = null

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
      const response = await fetch(`/sounds/footsteps/${file}`)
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

const MUTE_STORAGE_KEY = 'portfolio:muted'
let muted = false

// Restore the saved preference before any sound can fire.
if (typeof window !== 'undefined') {
  try {
    muted = window.localStorage.getItem(MUTE_STORAGE_KEY) === '1'
  } catch {
    // Private mode / storage disabled — stay unmuted.
  }
}

export function isMuted(): boolean {
  return muted
}

/**
 * Mutes or unmutes all procedural SFX and persists the choice.
 * Muting ramps the master gain rather than tearing down the graph, so
 * unmuting is instant and does not need a fresh user gesture.
 */
export function setMuted(next: boolean): void {
  muted = next
  if (masterGain && audioCtx) {
    masterGain.gain.setTargetAtTime(next ? 0 : 0.85, audioCtx.currentTime, 0.02)
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(MUTE_STORAGE_KEY, next ? '1' : '0')
    } catch {
      // Preference simply won't persist.
    }
  }
}

export function toggleMuted(): boolean {
  setMuted(!muted)
  return muted
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!audioCtx) {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (AudioContextClass) {
      audioCtx = new AudioContextClass()
      masterGain = audioCtx.createGain()
      masterGain.gain.setValueAtTime(muted ? 0 : 0.85, audioCtx.currentTime)
      masterGain.connect(audioCtx.destination)

      // Pre-generate a 1-second white noise buffer for friction / spark effects
      const sampleRate = audioCtx.sampleRate
      noiseBuffer = audioCtx.createBuffer(1, sampleRate, sampleRate)
      const data = noiseBuffer.getChannelData(0)
      for (let i = 0; i < sampleRate; i++) {
        data[i] = Math.random() * 2 - 1
      }

      loadFootstepSamples(audioCtx)
    }
  }

  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {})
  }

  return audioCtx
}

export function initAudio(): void {
  if (typeof window === 'undefined') return
  const unlock = () => {
    const ctx = getAudioContext()
    if (ctx && ctx.state === 'running') {
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
    }
  }
  window.addEventListener('pointerdown', unlock, { passive: true })
  window.addEventListener('keydown', unlock, { passive: true })
}

export function resumeAudio(): void {
  // getAudioContext already resumes a suspended context internally.
  getAudioContext()
}

/**
 * Footstep: real recorded steps (Kenney CC0 wood samples, randomly
 * picked, never the same twice in a row, rate-jittered) whenever they
 * have loaded; before that (or if decoding fails) a procedural fallback
 * — soft low body thump + broadband sole noise burst + friction tail,
 * with per-step random offset/rate/filter jitter so no two steps play
 * the same waveform. `intensity` (~1 walking, ~1.3 sprinting, driven by
 * actual speed in createPlayer) scales loudness (and fallback brightness).
 */
/** Short electrical crackle bursts for the room lamp's flicker dips. */
export function playElectricalCrackle(): void {
  const ctx = getAudioContext()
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

/** Roller-shutter motor hum + slat rattle for the sensor door. */
export function playRollerShutter(opening: boolean): void {
  const ctx = getAudioContext()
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

export function playFootstep(isLeft = true, intensity = 1): void {
  const ctx = getAudioContext()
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

/**
 * Realistic mechanical switch click for the flashlight.
 * ON has a crisper, higher-pitch latch snap; OFF has a slightly softer release thunk.
 */
export function playFlashlightClick(isOn: boolean): void {
  const ctx = getAudioContext()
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

/**
 * Authentic neon tube ignition / flicker zap.
 * Simulates electrical starter arcing (120Hz ballast buzz + high-frequency crackle).
 */
export function playNeonFlicker(): void {
  const ctx = getAudioContext()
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

/**
 * Old wooden door creak — the swing-open sound.
 * A slow sawtooth pitch glide through a bandpass (the hinge's sticking-slip
 * resonance) over a low air-body tone, with a soft latch release at the start.
 */
export function playDoorOpen(): void {
  const ctx = getAudioContext()
  if (!ctx || !masterGain) return

  const now = ctx.currentTime

  // Hinge creak: sawtooth glide (sticking-slip oscillation)
  const creak = ctx.createOscillator()
  creak.type = 'sawtooth'
  creak.frequency.setValueAtTime(210, now)
  creak.frequency.linearRampToValueAtTime(340, now + 0.45)
  creak.frequency.linearRampToValueAtTime(290, now + 0.62)

  const creakFilter = ctx.createBiquadFilter()
  creakFilter.type = 'bandpass'
  creakFilter.frequency.setValueAtTime(900, now)
  creakFilter.Q.setValueAtTime(9, now)

  const creakGain = ctx.createGain()
  creakGain.gain.setValueAtTime(0.0001, now)
  creakGain.gain.exponentialRampToValueAtTime(0.09, now + 0.08)
  creakGain.gain.setValueAtTime(0.09, now + 0.45)
  creakGain.gain.exponentialRampToValueAtTime(0.001, now + 0.62)

  creak.connect(creakFilter)
  creakFilter.connect(creakGain)
  creakGain.connect(masterGain)
  creak.start(now)
  creak.stop(now + 0.64)

  // Low air-body tone under the creak
  const body = ctx.createOscillator()
  body.type = 'sine'
  body.frequency.setValueAtTime(72, now)
  body.frequency.exponentialRampToValueAtTime(48, now + 0.6)

  const bodyGain = ctx.createGain()
  bodyGain.gain.setValueAtTime(0.0001, now)
  bodyGain.gain.exponentialRampToValueAtTime(0.05, now + 0.1)
  bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.6)

  body.connect(bodyGain)
  bodyGain.connect(masterGain)
  body.start(now)
  body.stop(now + 0.62)
}

/**
 * Door close — wooden slam thump (low body resonance) followed by the latch
 * bolt snapping into its strike plate (dual-band click, distinct from the
 * flashlight switch).
 */
export function playDoorClose(): void {
  const ctx = getAudioContext()
  if (!ctx || !masterGain || !noiseBuffer) return

  const now = ctx.currentTime

  // 1. Slam thump: low sine body with fast decay
  const thump = ctx.createOscillator()
  thump.type = 'sine'
  thump.frequency.setValueAtTime(95, now)
  thump.frequency.exponentialRampToValueAtTime(42, now + 0.16)

  const thumpGain = ctx.createGain()
  thumpGain.gain.setValueAtTime(0.22, now)
  thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18)

  thump.connect(thumpGain)
  thumpGain.connect(masterGain)
  thump.start(now)
  thump.stop(now + 0.2)

  // 2. Frame rattle: short bandpassed noise burst (the casing shudder)
  const rattleSource = ctx.createBufferSource()
  rattleSource.buffer = noiseBuffer
  const rattleFilter = ctx.createBiquadFilter()
  rattleFilter.type = 'bandpass'
  rattleFilter.frequency.setValueAtTime(640, now)
  rattleFilter.Q.setValueAtTime(3.5, now)
  const rattleGain = ctx.createGain()
  rattleGain.gain.setValueAtTime(0.14, now)
  rattleGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09)
  rattleSource.connect(rattleFilter)
  rattleFilter.connect(rattleGain)
  rattleGain.connect(masterGain)
  rattleSource.start(now)
  rattleSource.stop(now + 0.1)

  // 3. Latch snap — slightly delayed, high bandpassed click
  const t0 = now + 0.07
  const latchSource = ctx.createBufferSource()
  latchSource.buffer = noiseBuffer
  const latchFilter = ctx.createBiquadFilter()
  latchFilter.type = 'bandpass'
  latchFilter.frequency.setValueAtTime(2600, t0)
  latchFilter.Q.setValueAtTime(6, t0)
  const latchGain = ctx.createGain()
  latchGain.gain.setValueAtTime(0.18, t0)
  latchGain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.014)
  latchSource.connect(latchFilter)
  latchFilter.connect(latchGain)
  latchGain.connect(masterGain)
  latchSource.start(t0)
  latchSource.stop(t0 + 0.016)
}
