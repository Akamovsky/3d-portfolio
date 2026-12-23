import { afterEach, describe, expect, it, vi } from 'vitest'
import * as THREE from 'three'
import { QUALITY_STORAGE_KEY } from '~/config/three/quality.config'
import { resetQualityState, setQualitySetting } from '~/stores/qualityState'
import { createPaperTexture } from '~/utils/three/textures/createPaperTexture'
import {
  PAPER_TEXTURE_HEIGHT,
  PAPER_TEXTURE_WIDTH
} from '~/utils/three/textures/paperTextureDraw'
import { ABOUT_PHOTO_FIRST_SCARE_MS } from '~/utils/three/textures/aboutPhotoGlitch'

/** Minimal 2D context stub so jsdom can build paper canvases. */
function makeFakeContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const gradient = { addColorStop: () => {} }
  return {
    canvas,
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    direction: 'ltr',
    letterSpacing: '0px',
    createLinearGradient: () => gradient,
    createRadialGradient: () => gradient,
    fillRect: () => {},
    strokeRect: () => {},
    beginPath: () => {},
    arc: () => {},
    fill: () => {},
    stroke: () => {},
    moveTo: () => {},
    lineTo: () => {},
    fillText: () => {},
    drawImage: () => {},
    measureText: (text: string) => ({ width: text.length * 10 }) as TextMetrics
  } as unknown as CanvasRenderingContext2D
}

let contextSpy: ReturnType<typeof vi.spyOn> | null = null

afterEach(() => {
  contextSpy?.mockRestore()
  contextSpy = null
  try {
    window.localStorage.removeItem(QUALITY_STORAGE_KEY)
  } catch {
    // jsdom storage may be unavailable
  }
  resetQualityState()
})

function installCanvasStub(): void {
  contextSpy = vi
    .spyOn(HTMLCanvasElement.prototype, 'getContext')
    .mockImplementation(function (this: HTMLCanvasElement) {
      return makeFakeContext(this)
    } as unknown as HTMLCanvasElement['getContext'])
}

describe('paper sheet texture (About portrait flicker)', () => {
  it('Low tier pre-renders both moods into one atlas and flips only the UV window', () => {
    installCanvasStub()
    setQualitySetting('low')
    const rig = createPaperTexture('en')
    expect(rig).not.toBeNull()
    const { texture, update, getMood, dispose } = rig!

    expect(texture.image.width).toBe(PAPER_TEXTURE_WIDTH * 2)
    expect(texture.image.height).toBe(PAPER_TEXTURE_HEIGHT)
    expect(texture.repeat.x).toBeCloseTo(0.5)
    expect(texture.repeat.y).toBe(1)
    expect(texture.offset.x).toBe(0)
    expect(getMood()).toBe('normal')

    // A mood flip changes the UV window without redrawing/re-uploading the
    // atlas (texture.version stays put, so no GPU upload is scheduled).
    const versionBefore = texture.version
    expect(update(ABOUT_PHOTO_FIRST_SCARE_MS)).toBe(true)
    expect(getMood()).toBe('creepy')
    expect(texture.offset.x).toBeCloseTo(0.5)
    expect(texture.version).toBe(versionBefore)

    expect(update(ABOUT_PHOTO_FIRST_SCARE_MS + 1000)).toBe(true)
    expect(getMood()).toBe('normal')
    expect(texture.offset.x).toBe(0)
    expect(texture.version).toBe(versionBefore)

    // Same mood again: no change reported, offset stays.
    expect(update(ABOUT_PHOTO_FIRST_SCARE_MS + 1200)).toBe(false)
    expect(texture.offset.x).toBe(0)
    dispose()
  })

  it('High tier keeps the single 768×1024 sheet and redraws on each mood flip', () => {
    installCanvasStub()
    const rig = createPaperTexture('en')
    expect(rig).not.toBeNull()
    const { texture, update, getMood, dispose } = rig!

    expect(texture.image.width).toBe(PAPER_TEXTURE_WIDTH)
    expect(texture.image.height).toBe(PAPER_TEXTURE_HEIGHT)
    expect(texture.repeat.x).toBe(1)
    expect(texture.offset.x).toBe(0)

    const versionBefore = texture.version
    expect(update(ABOUT_PHOTO_FIRST_SCARE_MS)).toBe(true)
    expect(getMood()).toBe('creepy')
    expect(texture.offset.x).toBe(0)
    expect(texture.version).toBeGreaterThan(versionBefore)
    expect(texture instanceof THREE.CanvasTexture).toBe(true)
    dispose()
  })
})
