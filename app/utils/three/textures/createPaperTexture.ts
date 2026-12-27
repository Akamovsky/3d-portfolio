import * as THREE from 'three'
import { graphicsAnisotropy, isLowGraphics } from '~/utils/three/materialQuality'
import { getAboutContent, type ContentLocale } from '~~/content/localized'
import { activeContentLocale } from '~/utils/contentLocale'
import { aboutPhotoMoodAt, type AboutPhotoMood } from './aboutPhotoGlitch'
import { publicPath } from '~/utils/publicPath'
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
   * Advance the portrait scare loop to `timeMs` since scene start. Updates the
   * sheet only when the mood flips (normal ↔ creepy); returns true when the
   * displayed sheet changed. High redraws + uploads the canvas per flip; Low
   * pre-renders both moods into one atlas and only shifts `texture.offset.x`.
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
  const low = isLowGraphics()
  const canvas = document.createElement('canvas')
  canvas.width = low ? PAPER_TEXTURE_WIDTH * 2 : PAPER_TEXTURE_WIDTH
  canvas.height = PAPER_TEXTURE_HEIGHT
  const ctx = canvas.getContext('2d')
  // No 2D context (e.g. jsdom): the paper falls back to an untextured but
  // still functional material instead of crashing scene construction.
  if (!ctx) return null
  const context: CanvasRenderingContext2D = ctx

  // Low: pre-render the normal and creepy sheets side by side into one atlas.
  // Mood flips then only move the UV window (texture.offset.x) — no 768×1024
  // canvas redraw / GPU texture re-upload mid-scene. The About portrait's
  // burst flips ~2×/s for a second; re-uploading 3 MB per flip dropped frames
  // on integrated GPUs. High keeps the original single-sheet redraw path.
  const atlasSides: Array<{
    canvas: HTMLCanvasElement
    context: CanvasRenderingContext2D
  }> = []
  if (low) {
    for (let i = 0; i < 2; i++) {
      const sideCanvas = document.createElement('canvas')
      sideCanvas.width = PAPER_TEXTURE_WIDTH
      sideCanvas.height = PAPER_TEXTURE_HEIGHT
      const sideContext = sideCanvas.getContext('2d')
      if (!sideContext) return null
      atlasSides.push({ canvas: sideCanvas, context: sideContext })
    }
    for (let i = 0; i < 2; i++) {
      drawPaperSheet(atlasSides[i]!.context, null, aboutContent, locale)
      context.drawImage(atlasSides[i]!.canvas, i * PAPER_TEXTURE_WIDTH, 0)
    }
  } else {
    drawPaperSheet(context, null, aboutContent, locale)
  }

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = graphicsAnisotropy(8, 16)
  if (low) {
    texture.repeat.set(0.5, 1)
    texture.offset.set(0, 0)
  }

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
    if (low) {
      // Repaint both halves (the creepy side falls back to the normal photo
      // until its own image settles) and mark the atlas for one upload.
      for (let i = 0; i < 2; i++) {
        const side = atlasSides[i]!
        drawPaperSheet(side.context, photoFor(i === 0 ? 'normal' : 'creepy'), aboutContent, locale)
        context.drawImage(side.canvas, i * PAPER_TEXTURE_WIDTH, 0)
      }
    } else {
      drawPaperSheet(context, photoFor(mood), aboutContent, locale)
    }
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
    normalImage.src = publicPath(aboutContent.photoSrc)
  }

  if (creepyImage && aboutContent.photoCreepySrc) {
    pendingImages++
    creepyImage.onload = () => {
      creepyReady = true
      // Low bakes both moods into the atlas, so the creepy photo also updates
      // the atlas even while the normal sheet is showing.
      if (low || currentMood === 'creepy') redraw(currentMood)
      settleImage()
    }
    creepyImage.onerror = () => {
      // Missing scare variant silently falls back to the normal portrait.
      creepyReady = false
      settleImage()
    }
    creepyImage.src = publicPath(aboutContent.photoCreepySrc)
  }
  if (pendingImages === 0) {
    readyDone = true
    resolveReady()
  }

  function update(timeMs: number): boolean {
    const mood = aboutPhotoMoodAt(timeMs)
    if (mood === currentMood) return false
    currentMood = mood
    if (low) {
      // Atlas UV window: normal = left half, creepy = right half.
      texture.offset.x = mood === 'creepy' ? 0.5 : 0
      return true
    }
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
