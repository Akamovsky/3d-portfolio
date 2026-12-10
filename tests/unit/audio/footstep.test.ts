import { describe, it, expect, beforeEach, vi } from 'vitest'

/**
 * Fake AudioContext installed BEFORE the sfx module loads, recording
 * every node the engine builds. jsdom has no real audio hardware, so
 * this is how the footstep spectrum is verified: a step whose layers
 * all sit below ~150 Hz is inaudible on phone/laptop speakers no matter
 * how correct the graph is — the contract pinned here is that a
 * mid-band (300–2000 Hz) contact layer with real gain always fires.
 */
const fake = vi.hoisted(() => {
  const gains: Array<{ gain: { events: number[] } }> = []
  const filters: Array<{
    type: string
    frequency: { events: number[] }
  }> = []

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
    start(): void {}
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
      return new FakeBufferSource()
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

  return { gains, filters }
})

import { playFootstep, setMuted } from '~/utils/audio/sfx'

describe('footstep audibility (small speakers)', () => {
  beforeEach(() => {
    fake.gains.length = 0
    fake.filters.length = 0
    setMuted(false)
  })

  function bandpassFreqs(): number[] {
    return fake.filters
      .filter((f) => f.type === 'bandpass')
      .map((f) => f.frequency.events[0] ?? -1)
  }

  it('fires a mid-band sole layer a phone speaker can reproduce', () => {
    playFootstep(true)
    const centers = bandpassFreqs()
    expect(centers.length).toBeGreaterThan(0)
    for (const freq of centers) {
      expect(freq).toBeGreaterThanOrEqual(300)
      expect(freq).toBeLessThanOrEqual(2000)
    }
    // Peak gain across the step's own layers (gains[0] is the master):
    // the audible contact must carry real level, not a token -40dB blip.
    const peak = Math.max(...fake.gains.slice(1).flatMap((g) => g.gain.events))
    expect(peak).toBeGreaterThanOrEqual(0.15)
  })

  it('left and right steps differ in the mid band', () => {
    playFootstep(true)
    const left = bandpassFreqs()[0]
    fake.filters.length = 0
    playFootstep(false)
    const right = bandpassFreqs()[0]
    expect(left).toBeDefined()
    expect(right).toBeDefined()
    expect(right).not.toBe(left)
  })

  it('keeps the low thump layers for full-range speakers', () => {
    playFootstep(true)
    const lowpassFreqs = fake.filters
      .filter((f) => f.type === 'lowpass')
      .map((f) => f.frequency.events[0] ?? -1)
    // Heel thump, sub body and muffled friction layers still exist.
    expect(lowpassFreqs.length).toBeGreaterThanOrEqual(3)
    expect(Math.min(...lowpassFreqs)).toBeLessThan(150)
  })
})
