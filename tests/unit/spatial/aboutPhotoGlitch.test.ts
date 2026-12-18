import { describe, it, expect } from 'vitest'
import {
  aboutPhotoMoodAt,
  ABOUT_PHOTO_FIRST_SCARE_MS,
  ABOUT_PHOTO_GLITCH_CYCLE_MS,
  ABOUT_PHOTO_GLITCH_DURATION_MS,
  type AboutPhotoMood
} from '~/utils/three/textures/aboutPhotoGlitch'

/**
 * About sheet portrait scare loop: normal portrait holds ~1 s, swaps rapidly
 * between normal and creepy during a ~1 s burst, lands back on normal, rests
 * several seconds, then repeats on the fixed cycle.
 */
describe('About portrait scare flicker schedule', () => {
  it('rests on the normal portrait for the first second', () => {
    expect(ABOUT_PHOTO_FIRST_SCARE_MS).toBe(1000)
    expect(aboutPhotoMoodAt(0)).toBe('normal')
    expect(aboutPhotoMoodAt(500)).toBe('normal')
    expect(aboutPhotoMoodAt(ABOUT_PHOTO_FIRST_SCARE_MS - 1)).toBe('normal')
    // Degenerate clock values never trigger the scare.
    expect(aboutPhotoMoodAt(-50)).toBe('normal')
    expect(aboutPhotoMoodAt(Number.NaN)).toBe('normal')
    expect(aboutPhotoMoodAt(Number.POSITIVE_INFINITY)).toBe('normal')
  })

  it('flickers between creepy and normal during the burst, then lands on normal', () => {
    const start = ABOUT_PHOTO_FIRST_SCARE_MS
    const end = start + ABOUT_PHOTO_GLITCH_DURATION_MS
    expect(aboutPhotoMoodAt(start)).toBe('creepy')

    let previous: AboutPhotoMood = aboutPhotoMoodAt(start)
    let transitions = 0
    let creepySamples = 0
    let normalSamples = 0
    for (let t = start; t < end; t += 5) {
      const mood = aboutPhotoMoodAt(t)
      if (mood !== previous) transitions++
      previous = mood
      if (mood === 'creepy') creepySamples++
      else if (t > start) normalSamples++
    }
    // Several scary flashes separated by normal frames — a real stutter,
    // not one long horror hold.
    expect(creepySamples).toBeGreaterThan(20)
    expect(normalSamples).toBeGreaterThan(10)
    expect(transitions).toBeGreaterThanOrEqual(6)
    expect(previous).toBe('normal')
    expect(aboutPhotoMoodAt(end)).toBe('normal')
  })

  it('stays normal for several seconds between bursts and repeats each cycle', () => {
    const start = ABOUT_PHOTO_FIRST_SCARE_MS
    const end = start + ABOUT_PHOTO_GLITCH_DURATION_MS
    const nextStart = start + ABOUT_PHOTO_GLITCH_CYCLE_MS
    expect(ABOUT_PHOTO_GLITCH_CYCLE_MS).toBeGreaterThanOrEqual(4000)
    expect(nextStart - end).toBeGreaterThanOrEqual(3000) // a few calm seconds

    for (let t = end; t < nextStart; t += 25) {
      expect(aboutPhotoMoodAt(t)).toBe('normal')
    }
    expect(aboutPhotoMoodAt(nextStart - 1)).toBe('normal')
    expect(aboutPhotoMoodAt(nextStart)).toBe('creepy')

    // The whole burst replays identically one cycle later.
    for (let offset = 0; offset <= ABOUT_PHOTO_GLITCH_DURATION_MS; offset += 5) {
      expect(aboutPhotoMoodAt(nextStart + offset)).toBe(
        aboutPhotoMoodAt(start + offset)
      )
    }
    // ...and the cycle after that.
    const thirdStart = start + 2 * ABOUT_PHOTO_GLITCH_CYCLE_MS
    expect(aboutPhotoMoodAt(thirdStart)).toBe('creepy')
    expect(aboutPhotoMoodAt(thirdStart + 300)).toBe(aboutPhotoMoodAt(start + 300))
  })
})
