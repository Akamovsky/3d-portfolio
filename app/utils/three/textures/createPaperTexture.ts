import * as THREE from 'three'
import { graphicsAnisotropy } from '~/utils/three/materialQuality'
import { getAboutContent, type ContentLocale } from '~~/content/localized'
import { activeContentLocale } from '~/utils/contentLocale'
import { aboutPhotoMoodAt, type AboutPhotoMood } from './aboutPhotoGlitch'
import {
  drawPaperSheet,
  PAPER_TEXTURE_WIDTH,
  PAPER_TEXTURE_HEIGHT
} from './paperTextureDraw'

export interface PaperTextureRig {
  texture: THREE.CanvasTexture
  /** Resolves once the normal + creepy portrait images settled (load or fallback). */
  ready: Promise<void>
  /**
   * Advance the portrait scare loop to `timeMs` since scene start. Redraws
   * the sheet only when the mood flips (normal ↔ creepy); returns true when
   * the canvas was redrawn.
   */
  update: (timeMs: number) => boolean
  /** Current portrait mood (diagnostics / QA harness). */
  getMood: () => AboutPhotoMood
  dispose: () => void
}

export function createPaperTexture(
  locale: ContentLocale = activeContentLocale()
): PaperTextureRig | null {
  const aboutContent = getAboutContent(locale)
  const canvas = document.createElement('canvas')
  canvas.width = PAPER_TEXTURE_WIDTH
  canvas.height = PAPER_TEXTURE_HEIGHT
  const ctx = canvas.getContext('2d')
  // No 2D context (e.g. jsdom): the paper falls back to an untextured but
  // still functional material instead of crashing scene construction.
  if (!ctx) return null
  const context: CanvasRenderingContext2D = ctx

  drawPaperSheet(context, null, aboutContent, locale)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = graphicsAnisotropy(8, 16)

  let disposed = false
  let currentMood: AboutPhotoMood = 'normal'
  let normalReady = false
  let creepyReady = false
  let resolveReady: () => void = () => {}
  let pendingImages = 0
  let readyDone = false
  const ready = new Promise<void>((resolve) => {
    resolveReady = resolve
  })
  const settleImage = (): void => {
    pendingImages--
    if (pendingImages <= 0 && !readyDone) {
      readyDone = true
      resolveReady()
    }
  }

  const normalImage = aboutContent.photoSrc ? new Image() : null
  const creepyImage = aboutContent.photoCreepySrc ? new Image() : null

  function photoFor(mood: AboutPhotoMood): HTMLImageElement | null {
    if (mood === 'creepy' && creepyReady && creepyImage) return creepyImage
    if (normalReady && normalImage) return normalImage
    return null
  }

  function redraw(mood: AboutPhotoMood): void {
    if (disposed) return
    drawPaperSheet(context, photoFor(mood), aboutContent, locale)
    texture.needsUpdate = true
  }

  if (normalImage && aboutContent.photoSrc) {
    pendingImages++
    normalImage.onload = () => {
      normalReady = true
      redraw(currentMood)
      settleImage()
    }
    normalImage.onerror = () => {
      // Keep the monogram fallback (or the creepy image when in that phase).
      normalReady = false
      redraw(currentMood)
      settleImage()
    }
    normalImage.src = aboutContent.photoSrc
  }

  if (creepyImage && aboutContent.photoCreepySrc) {
    pendingImages++
    creepyImage.onload = () => {
      creepyReady = true
      if (currentMood === 'creepy') redraw(currentMood)
      settleImage()
    }
    creepyImage.onerror = () => {
      // Missing scare variant silently falls back to the normal portrait.
      creepyReady = false
      settleImage()
    }
    creepyImage.src = aboutContent.photoCreepySrc
  }
  if (pendingImages === 0) {
    readyDone = true
    resolveReady()
  }

  function update(timeMs: number): boolean {
    const mood = aboutPhotoMoodAt(timeMs)
    if (mood === currentMood) return false
    currentMood = mood
    redraw(currentMood)
    return true
  }

  function dispose(): void {
    disposed = true
    if (normalImage) {
      normalImage.onload = null
      normalImage.onerror = null
    }
    if (creepyImage) {
      creepyImage.onload = null
      creepyImage.onerror = null
    }
    texture.dispose()
  }

  return { texture, ready, update, getMood: () => currentMood, dispose }
}
