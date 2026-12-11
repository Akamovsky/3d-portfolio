import { describe, it, expect, beforeEach, vi } from 'vitest'

/**
 * Fake AudioContext installed BEFORE the sfx module loads, recording
 * every node the engine builds. jsdom has no real audio hardware, so
 * this is how the footstep is verified by construction:
 *  - a broadband sole-noise layer in the small-speaker range
 *    (an all-sub-150Hz step is inaudible on phones),
 *  - NO resonant bandpass ringing (that read as hammering),
 *  - per-step randomization (random buffer offset/filter jitter), so
 *    consecutive steps never play the identical waveform,
 *  - intensity scaling (sprinting steps are louder than walking).
 */
const fake = vi.hoisted(() => {
  const gains: Array<{ gain: { events: number[] } }> = []
  const filters: Array<{
    type: string
    frequency: { events: number[] }
  }> = []
  const sources: Array<{ startOffsets: number[]; buffer: unknown }> = []

  class FakeParam {
    value = 0
    events: number[] = []
    setValueAtTime(v: number): void {
      this.events.push(v)
      this.value = v
    }
    linearRampToValueAtTime(v: number): void {
      this.events.push(v)
    }
    exponentialRampToValueAtTime(v: number): void {
      this.events.push(v)
    }
    setTargetAtTime(v: number): void {
      this.events.push(v)
      this.value = v
    }
  }
  class FakeNode {
    connect(): this {
      return this
    }
  }
  class FakeGain extends FakeNode {
    gain = new FakeParam()
  }
  class FakeOscillator extends FakeNode {
    type = ''
    frequency = new FakeParam()
    start(): void {}
    stop(): void {}
  }
  class FakeFilter extends FakeNode {
    type = ''
    frequency = new FakeParam()
    Q = new FakeParam()
  }
  class FakeBufferSource extends FakeNode {
    buffer: unknown = null
    playbackRate = new FakeParam()
    startOffsets: number[] = []
    start(_when?: number, offset?: number): void {
      this.startOffsets.push(offset ?? 0)
    }
    stop(): void {}
  }
  class FakeAudioContext {
    state = 'running'
    currentTime = 0
    sampleRate = 48000
    destination = {}
    createGain(): FakeGain {
      const g = new FakeGain()
      gains.push(g)
      return g
    }
    createOscillator(): FakeOscillator {
      return new FakeOscillator()
    }
    createBiquadFilter(): FakeFilter {
      const f = new FakeFilter()
      filters.push(f)
      return f
    }
    createBufferSource(): FakeBufferSource {
      const s = new FakeBufferSource()
      sources.push(s)
      return s
    }
    createBuffer(_channels: number, length: number, _rate: number): unknown {
      return { getChannelData: () => new Float32Array(length) }
    }
    resume(): Promise<void> {
      return Promise.resolve()
    }
  }

  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    value: {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
      clear: () => {}
    }
  })
  ;(window as unknown as { AudioContext: typeof FakeAudioContext }).AudioContext =
    FakeAudioContext

  return { gains, filters, sources }
})

import { playFootstep, setMuted, setFootstepSamples } from '~/utils/audio/sfx'

// Warm up the singleton graph (creates master gain) so per-test arrays
// only ever contain the step's own layers.
playFootstep(true)

describe('natural footstep (broadband, varied, speed-aware)', () => {
  beforeEach(() => {
    fake.gains.length = 0
    fake.filters.length = 0
    fake.sources.length = 0
    setMuted(false)
  })

  function peakGain(): number {
    return Math.max(...fake.gains.flatMap((g) => g.gain.events))
  }
  function maxFilterFreq(): number {
    return Math.max(...fake.filters.map((f) => f.frequency.events[0] ?? -1))
  }

  it('carries a broadband sole layer small speakers reproduce, with no resonant ringing', () => {
    playFootstep(true)
    // No bandpass layer at all — resonant ringing is what read as hammering.
    expect(fake.filters.every((f) => f.type === 'lowpass')).toBe(true)
    // The sole layer sits in the audible broadband range, at real level.
    expect(maxFilterFreq()).toBeGreaterThanOrEqual(400)
    expect(maxFilterFreq()).toBeLessThanOrEqual(2500)
    expect(peakGain()).toBeGreaterThanOrEqual(0.2)
  })

  it('keeps a soft low body layer for full-range speakers', () => {
    playFootstep(true)
    const freqs = fake.filters.map((f) => f.frequency.events[0] ?? -1)
    expect(Math.min(...freqs)).toBeLessThan(250)
  })

  it('never repeats the identical step (random offset + filter jitter)', () => {
    playFootstep(true)
    const firstFreq = maxFilterFreq()
    const firstOffset = fake.sources[0]?.startOffsets[0]
    fake.filters.length = 0
    fake.sources.length = 0
    fake.gains.length = 0

    playFootstep(true)
    expect(maxFilterFreq()).not.toBe(firstFreq)
    expect(fake.sources[0]?.startOffsets[0]).not.toBe(firstOffset)
  })

  it('sprinting steps are louder than walking steps', () => {
    playFootstep(true, 0.7)
    const walking = peakGain()
    fake.gains.length = 0
    playFootstep(true, 1.3)
    const sprinting = peakGain()
    expect(sprinting).toBeGreaterThan(walking)
  })
})

// Declared LAST in the file: installing samples switches playFootstep to
// the sampled path for the rest of the module's lifetime.
describe('sampled footsteps (real recordings)', () => {
  const bufA = { id: 'a' } as unknown as AudioBuffer
  const bufB = { id: 'b' } as unknown as AudioBuffer

  function samplePeak(): number {
    return Math.max(...fake.gains.flatMap((g) => g.gain.events))
  }

  it('plays injected recordings, random pick, never the same twice in a row', () => {
    setFootstepSamples([bufA, bufB])
    const before = fake.sources.length
    for (let i = 0; i < 12; i++) playFootstep(i % 2 === 0)
    const used = fake.sources.slice(before).map((s) => s.buffer)
    expect(used.every((u) => u === bufA || u === bufB)).toBe(true)
    expect(new Set(used).size).toBe(2)
    for (let i = 1; i < used.length; i++) expect(used[i]).not.toBe(used[i - 1])
  })

  it('sprint sample gain exceeds walking sample gain', () => {
    fake.gains.length = 0
    playFootstep(true, 0.8)
    const walking = samplePeak()
    fake.gains.length = 0
    playFootstep(true, 1.3)
    expect(samplePeak()).toBeGreaterThan(walking)
  })
})
