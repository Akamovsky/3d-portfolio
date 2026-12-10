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
  const ctx = getAudioContext()
  if (ctx && ctx.state === 'suspended') {
    ctx.resume().catch(() => {})
  }
}

/**
 * Indoor footstep sound: low heel thump + sub body (headphones/desktop
 * speakers) AND a mid-band sole slap (bandpass noise, ~650-760 Hz).
 * The mid layer is load-bearing, not decoration: phone/laptop speakers
 * reproduce almost nothing below ~150 Hz, so an all-sub-bass step is
 * literally inaudible on a phone even though the graph is running.
 */
export function playFootstep(isLeft = true): void {
  const ctx = getAudioContext()
  if (!ctx || !masterGain || !noiseBuffer) return

  const now = ctx.currentTime

  // Natural pitch and resonance difference between left and right feet
  const baseFreq = isLeft ? 74 : 80
  const endFreq = isLeft ? 38 : 42
  const bodyResonance = isLeft ? 184 : 200

  // 1. Warm floor cavity impact / heel strike
  const thumpOsc = ctx.createOscillator()
  const thumpGain = ctx.createGain()
  const thumpFilter = ctx.createBiquadFilter()

  thumpOsc.type = 'sine'
  thumpOsc.frequency.setValueAtTime(baseFreq, now)
  thumpOsc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.16)

  // Resonant lowpass creates natural wooden/concrete floor acoustic weight
  thumpFilter.type = 'lowpass'
  thumpFilter.frequency.setValueAtTime(bodyResonance, now)
  thumpFilter.Q.setValueAtTime(2.2, now)

  // Soft 16ms linear attack prevents any sharp digital pop or click
  thumpGain.gain.setValueAtTime(0.0001, now)
  thumpGain.gain.linearRampToValueAtTime(0.34, now + 0.016)
  thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22)

  thumpOsc.connect(thumpFilter)
  thumpFilter.connect(thumpGain)
  thumpGain.connect(masterGain)
  thumpOsc.start(now)
  thumpOsc.stop(now + 0.24)

  // 2. Deep sub-bass floorboard absorption
  const subOsc = ctx.createOscillator()
  const subGain = ctx.createGain()
  const subFilter = ctx.createBiquadFilter()

  subOsc.type = 'sine'
  subOsc.frequency.setValueAtTime(isLeft ? 50 : 54, now)
  subOsc.frequency.exponentialRampToValueAtTime(26, now + 0.14)

  subFilter.type = 'lowpass'
  subFilter.frequency.setValueAtTime(70, now)

  subGain.gain.setValueAtTime(0.0001, now)
  subGain.gain.linearRampToValueAtTime(0.1, now + 0.02)
  subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18)

  subOsc.connect(subFilter)
  subFilter.connect(subGain)
  subGain.connect(masterGain)
  subOsc.start(now)
  subOsc.stop(now + 0.2)

  // 3. Muffled sole contact (warm, low-filtered friction with smooth 18ms onset)
  const noiseSource = ctx.createBufferSource()
  noiseSource.buffer = noiseBuffer

  const noiseFilter = ctx.createBiquadFilter()
  noiseFilter.type = 'lowpass'
  noiseFilter.frequency.setValueAtTime(isLeft ? 320 : 360, now)
  noiseFilter.Q.setValueAtTime(0.8, now)

  const noiseGain = ctx.createGain()
  noiseGain.gain.setValueAtTime(0.0001, now)
  noiseGain.gain.linearRampToValueAtTime(0.1, now + 0.018)
  noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.1)

  noiseSource.connect(noiseFilter)
  noiseFilter.connect(noiseGain)
  noiseGain.connect(masterGain)
  noiseSource.start(now)
  noiseSource.stop(now + 0.11)

  // 4. Mid-band sole slap — the layer small speakers actually reproduce.
  // Bandpassed noise struck with a 4ms attack: contact transient without
  // a digital click. Left/right centers differ like the thump pitches.
  const slapSource = ctx.createBufferSource()
  slapSource.buffer = noiseBuffer
  slapSource.playbackRate.value = isLeft ? 0.95 : 1.05

  const slapFilter = ctx.createBiquadFilter()
  slapFilter.type = 'bandpass'
  slapFilter.frequency.setValueAtTime(isLeft ? 640 : 760, now)
  slapFilter.Q.setValueAtTime(1.1, now)

  const slapGain = ctx.createGain()
  slapGain.gain.setValueAtTime(0.0001, now)
  slapGain.gain.linearRampToValueAtTime(0.22, now + 0.004)
  slapGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09)

  slapSource.connect(slapFilter)
  slapFilter.connect(slapGain)
  slapGain.connect(masterGain)
  slapSource.start(now)
  slapSource.stop(now + 0.1)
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
