import * as THREE from 'three'
import type { WindowItem } from '~~/content/windows'
import type { WindowLayout } from '~/utils/three/layout/windowLayout'
import { environmentConfig } from '~/config/three/environment.config'

export interface WindowInstance {
  item: WindowItem
  group: THREE.Group
  /** World-space glazing center. */
  center: { x: number; y: number; z: number }
  glazing: { width: number; height: number }
  glassMesh: THREE.Mesh
  titlePlate: THREE.Mesh
  /**
   * Soft point light living inside the window opening.
   *
   * NOTE: every window shares ONE pooled light (see `glowLight` on the rig).
   * This field points at that shared light so existing per-window reads still
   * work; it is not a light owned by this window. Only the active window is
   * ever lit, so N lights were N-1 wasted entries in every fragment's loop.
   */
  glowLight: THREE.PointLight
}

const REVEAL_LINING = 0.03 // gray liner band inside the wall opening
const REVEAL_LINING_COLOR = 0x3d3f42

/**
 * Builds one physical window opening per configured item: matte plaster
 * frame borders, a plain gray liner covering the wall reveal, a visible glass
 * pane, and a text-only luminous title decal above the lintel.
 */
export function createWindowFrames(params: {
  layout: WindowLayout
  items: WindowItem[]
  group: THREE.Group
  frameMaterial: THREE.Material
  glassMaterial: THREE.Material
  titleTextures: Array<THREE.CanvasTexture | null>
  disposables: Array<{ dispose: () => void }>
}): WindowInstance[] {
  const { layout, items, group, frameMaterial, glassMaterial, titleTextures, disposables } = params
  const windows: WindowInstance[] = []

  const frameWidth = 0.05
  const frameDepth = 0.06
  const frameHorizGeometry = new THREE.BoxGeometry(
    layout.glazingWidth + frameWidth * 2,
    frameWidth,
    frameDepth
  )
  const frameVertGeometry = new THREE.BoxGeometry(frameWidth, layout.glazingHeight, frameDepth)
  const glassGeometry = new THREE.PlaneGeometry(layout.glazingWidth, layout.glazingHeight)
  const plateGeometry = new THREE.PlaneGeometry(1.3, 0.244)

  // Gray reveal liner: four boxes lining the wall thickness inside the opening
  // so the wallpaper texture never shows on the window's inner sides.
  const liningDepth = environmentConfig.room.wallThickness + 0.012
  const liningInnerH = layout.glazingHeight - REVEAL_LINING * 2
  const liningHorizGeometry = new THREE.BoxGeometry(
    layout.glazingWidth,
    REVEAL_LINING,
    liningDepth
  )
  const liningVertGeometry = new THREE.BoxGeometry(
    REVEAL_LINING,
    liningInnerH,
    liningDepth
  )
  const liningMaterial = new THREE.MeshLambertMaterial({ color: REVEAL_LINING_COLOR })

  disposables.push(
    frameHorizGeometry,
    frameVertGeometry,
    glassGeometry,
    plateGeometry,
    liningHorizGeometry,
    liningVertGeometry,
    liningMaterial
  )

  // All window elements derive their depth from the flush north wall face
  const face = layout.northWallFaceZ
  const glassZ = face + 0.015
  const frameZ = face + frameDepth / 2
  const plateZ = face + 0.01

  for (let i = 0; i < layout.count; i++) {
    const item = items[i]
    const cx = layout.windowCentersX[i]
    if (!item || cx === undefined) continue
    const cy = layout.centerY

    const frameGroup = new THREE.Group()
    frameGroup.position.set(cx, cy, 0)

    const borders: Array<[THREE.Mesh, number, number]> = []
    const topBorder = new THREE.Mesh(frameHorizGeometry, frameMaterial)
    topBorder.position.set(0, layout.glazingHeight / 2 + frameWidth / 2, frameZ)
    const bottomBorder = new THREE.Mesh(frameHorizGeometry, frameMaterial)
    bottomBorder.position.set(0, -layout.glazingHeight / 2 - frameWidth / 2, frameZ)
    const leftBorder = new THREE.Mesh(frameVertGeometry, frameMaterial)
    leftBorder.position.set(-layout.glazingWidth / 2 - frameWidth / 2, 0, frameZ)
    const rightBorder = new THREE.Mesh(frameVertGeometry, frameMaterial)
    rightBorder.position.set(layout.glazingWidth / 2 + frameWidth / 2, 0, frameZ)
    borders.push(
      [topBorder, 0, 0],
      [bottomBorder, 0, 0],
      [leftBorder, 0, 0],
      [rightBorder, 0, 0]
    )

    for (const [border] of borders) {
      border.castShadow = false // Perf: thin moldings add no visible shadow value
      border.receiveShadow = true
      frameGroup.add(border)
    }

    // Gray liner around the inside of the opening (covers the wall reveal).
    const liningZ = face + 0.002 - liningDepth / 2
    const topLiner = new THREE.Mesh(liningHorizGeometry, liningMaterial)
    topLiner.position.set(0, layout.glazingHeight / 2 - REVEAL_LINING / 2, liningZ)
    const bottomLiner = new THREE.Mesh(liningHorizGeometry, liningMaterial)
    bottomLiner.position.set(0, -layout.glazingHeight / 2 + REVEAL_LINING / 2, liningZ)
    const leftLiner = new THREE.Mesh(liningVertGeometry, liningMaterial)
    leftLiner.position.set(-layout.glazingWidth / 2 + REVEAL_LINING / 2, 0, liningZ)
    const rightLiner = new THREE.Mesh(liningVertGeometry, liningMaterial)
    rightLiner.position.set(layout.glazingWidth / 2 - REVEAL_LINING / 2, 0, liningZ)
    for (const liner of [topLiner, bottomLiner, leftLiner, rightLiner]) {
      liner.castShadow = false
      liner.receiveShadow = true
      frameGroup.add(liner)
    }

    const glassMesh = new THREE.Mesh(glassGeometry, glassMaterial)
    glassMesh.position.set(0, 0, glassZ)
    glassMesh.castShadow = false
    glassMesh.receiveShadow = false
    // Draw the glass overlay after other transparent elements (title decal).
    glassMesh.renderOrder = 2
    frameGroup.add(glassMesh)

    // Text-only luminous decal above the window (on the lintel face): the
    // transparent glyph/rule canvas is drawn unlit and never receives or
    // blocks light, so there is no dark slab to catch the flashlight or read
    // as a box from oblique angles — only the company name and accent rule.
    const titleTexture = titleTextures[i] ?? null
    const plateMaterial = new THREE.MeshBasicMaterial({
      map: titleTexture,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      opacity: titleTexture ? 1 : 0
    })
    disposables.push(plateMaterial)

    const titlePlate = new THREE.Mesh(plateGeometry, plateMaterial)
    titlePlate.position.set(0, 2.72 - cy, plateZ)
    titlePlate.castShadow = false
    titlePlate.receiveShadow = false
    frameGroup.add(titlePlate)

    group.add(frameGroup)

    windows.push({
      item,
      group: frameGroup,
      center: { x: cx, y: cy, z: glassZ },
      glazing: { width: layout.glazingWidth, height: layout.glazingHeight },
      glassMesh,
      titlePlate,
      // Filled in by createWindowSeries with the shared pooled light.
      glowLight: null as unknown as THREE.PointLight
    })
  }

  return windows
}
