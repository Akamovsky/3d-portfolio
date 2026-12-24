import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import {
  makeProjectSheetTexture,
  projectSheetPixelSize,
  PROJECT_SHEET_LOGICAL_WIDTH,
  PROJECT_SHEET_LOGICAL_HEIGHT,
  PROJECT_SHEET_ASPECT
} from '~/utils/three/textures/projectSheetTexture'
import { projectsConfig } from '~~/content/projects'
import { projectsConfigFa } from '~~/content/fa/projects'

describe('project dossier sheet texture', () => {
  it('keeps a tall page aspect and scales pixels per quality tier', () => {
    expect(PROJECT_SHEET_ASPECT).toBeCloseTo(1408 / 1024, 5)
    expect(projectSheetPixelSize(false)).toEqual({
      width: PROJECT_SHEET_LOGICAL_WIDTH,
      height: PROJECT_SHEET_LOGICAL_HEIGHT
    })
    expect(projectSheetPixelSize(true)).toEqual({ width: 768, height: 1056 })
  })

  it('paints one standalone canvas texture per project in both locales without throwing', () => {
    for (const locale of ['en', 'fa'] as const) {
      const list = locale === 'fa' ? projectsConfigFa : projectsConfig
      for (const project of list) {
        for (const low of [false, true]) {
          const tex = makeProjectSheetTexture(project, locale, low)
          const image = tex.image as HTMLCanvasElement
          expect(tex).toBeInstanceOf(THREE.CanvasTexture)
          expect(tex.colorSpace).toBe(THREE.SRGBColorSpace)
          expect(image.width).toBe(low ? 768 : 1024)
          expect(image.height).toBe(low ? 1056 : 1408)
          tex.dispose()
        }
      }
    }
  })

  it('covers every project entry in the dataset with localized copy', () => {
    expect(projectsConfig.length).toBe(projectsConfigFa.length)
    const first = makeProjectSheetTexture(projectsConfig[0]!, 'en', false)
    const firstFa = makeProjectSheetTexture(projectsConfigFa[0]!, 'fa', false)
    expect((first.image as HTMLCanvasElement).width).toBe(
      (firstFa.image as HTMLCanvasElement).width
    )
    expect(projectsConfig[0]!.description.length).toBeGreaterThan(0)
    expect(projectsConfigFa[0]!.description.length).toBe(projectsConfig[0]!.description.length)
    first.dispose()
    firstFa.dispose()
  })
})
