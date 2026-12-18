/**
 * Shared Web Audio context, master gain, noise buffer, mute preference and
 * unlock lifecycle. Every sound module talks to one context through the
 * getters below; modules can register an `onAudioContextReady` hook for
 * one-time work (e.g. loading footstep recordings).
 */
let audioCtx: AudioContext | null = null
let masterGain: GainNode | null = null
let noiseBuffer: AudioBuffer | null = null
const contextReadyHooks: Array<(ctx: AudioContext) => void> = []

export function onAudioContextReady(hook: (ctx: AudioContext) => void): void {
  contextReadyHooks.push(hook)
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

export function getAudioContext(): AudioContext | null {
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

      for (const hook of contextReadyHooks) hook(audioCtx)
    }
  }

  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {})
  }

  return audioCtx
}

export function getMasterGain(): GainNode | null {
  return masterGain
}

export function getNoiseBuffer(): AudioBuffer | null {
  return noiseBuffer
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

