import * as THREE from 'three'
import type { WindowItem } from '~~/content/windows'
import type { WindowLayout } from '~/utils/three/layout/windowLayout'
import { BULB_Z_OFF, GLOW_LIGHT_COLOR } from './constants'
import { isLowGraphics } from '~/utils/three/materialQuality'

export interface WindowInstance {
  item: WindowItem
  group: THREE.Group
  /** World-space glazing center. */
  center: { x: number; y: number; z: number }
  glazing: { width: number; height: number }
  glassMesh: THREE.Mesh
  titlePlate: THREE.Mesh
  /** Recessed string-light bulbs along the window's inner reveal. */
  bulbMaterial: THREE.MeshStandardMaterial | THREE.MeshLambertMaterial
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

const WIRE_TUBE_RADIUS = 0.003
const BULB_RADIUS = 0.02
const BULB_SPACING = 0.16
const RECT_CORNER_RADIUS = 0.04

/** Closed rounded-rectangle outline in the XY plane (z = 0), centered on origin. */
function buildRectOutlinePath(w: number, h: number, r: number): THREE.CurvePath<THREE.Vector3> {
  const hw = w / 2
  const hh = h / 2
  const path = new THREE.CurvePath<THREE.Vector3>()
  const line = (ax: number, ay: number, bx: number, by: number) =>
    path.add(new THREE.LineCurve3(new THREE.Vector3(ax, ay, 0), new THREE.Vector3(bx, by, 0)))
  const corner = (px: number, py: number, cx: number, cy: number, qx: number, qy: number) =>
    path.add(
      new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(px, py, 0),
        new THREE.Vector3(cx, cy, 0),
        new THREE.Vector3(qx, qy, 0)
      )
    )

  line(-hw + r, -hh, hw - r, -hh)
  corner(hw - r, -hh, hw, -hh, hw, -hh + r)
  line(hw, -hh + r, hw, hh - r)
  corner(hw, hh - r, hw, hh, hw - r, hh)
  line(hw - r, hh, -hw + r, hh)
  corner(-hw + r, hh, -hw, hh, -hw, hh - r)
  line(-hw, hh - r, -hw, -hh + r)
  corner(-hw, -hh + r, -hw, -hh, -hw + r, -hh)

  return path
}

/**
 * Builds one physical window opening per configured item: matte plaster
 * frame borders, optically clear glazing, a text-only luminous title decal
 * above the lintel, and the recessed string-light wire + bulbs behind glass.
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
  // String light: thin dark wire + discrete glowing bulbs spaced along the
  // inner reveal — recessed inside the opening, behind the glass.
  const revealPath = buildRectOutlinePath(layout.glazingWidth, layout.glazingHeight, RECT_CORNER_RADIUS)
  const wireGeometry = new THREE.TubeGeometry(revealPath, 128, WIRE_TUBE_RADIUS, 5, true)
  const bulbGeometry = new THREE.SphereGeometry(BULB_RADIUS, 10, 8)

  const low = isLowGraphics()
  const wireMaterial = low
    ? new THREE.MeshLambertMaterial({ color: 0x101114 })
    : new THREE.MeshStandardMaterial({
        color: 0x101114,
        roughness: 0.7,
        metalness: 0.2
      })

  disposables.push(
    frameHorizGeometry,
    frameVertGeometry,
    glassGeometry,
    plateGeometry,
    wireGeometry,
    bulbGeometry,
    wireMaterial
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

    const glassMesh = new THREE.Mesh(glassGeometry, glassMaterial)
    glassMesh.position.set(0, 0, glassZ)
    glassMesh.castShadow = false
    glassMesh.receiveShadow = false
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

    // Recessed string light: dark wire + evenly spaced glowing bulbs just
    // inside the opening (behind the glass), plus a soft point light living
    // inside the opening so the backlight clearly originates from the window.
    const wireMesh = new THREE.Mesh(wireGeometry, wireMaterial)
    wireMesh.position.set(0, 0, face + BULB_Z_OFF)
    wireMesh.castShadow = false
    wireMesh.receiveShadow = false
    frameGroup.add(wireMesh)

    const bulbMaterial = low
      ? new THREE.MeshLambertMaterial({
          color: 0x1a1b1e,
          emissive: GLOW_LIGHT_COLOR,
          emissiveIntensity: 0
        })
      : new THREE.MeshStandardMaterial({
          color: 0x1a1b1e,
          emissive: GLOW_LIGHT_COLOR,
          emissiveIntensity: 0,
          roughness: 0.4
        })
    disposables.push(bulbMaterial)

    const bulbPoints = revealPath.getSpacedPoints(
      Math.max(8, Math.round((2 * (layout.glazingWidth + layout.glazingHeight)) / BULB_SPACING))
    )
    // The path is closed — drop the duplicated end point
    bulbPoints.pop()
    const bulbs = new THREE.InstancedMesh(bulbGeometry, bulbMaterial, bulbPoints.length)
    const bulbDummy = new THREE.Object3D()
    for (let b = 0; b < bulbPoints.length; b++) {
      const p = bulbPoints[b]
      if (!p) continue
      bulbDummy.position.set(p.x, p.y, face + BULB_Z_OFF)
      bulbDummy.updateMatrix()
      bulbs.setMatrixAt(b, bulbDummy.matrix)
    }
    bulbs.instanceMatrix.needsUpdate = true
    bulbs.castShadow = false
    bulbs.receiveShadow = false
    frameGroup.add(bulbs)

    group.add(frameGroup)

    windows.push({
      item,
      group: frameGroup,
      center: { x: cx, y: cy, z: glassZ },
      glazing: { width: layout.glazingWidth, height: layout.glazingHeight },
      glassMesh,
      titlePlate,
      bulbMaterial,
      // Filled in by createWindowSeries with the shared pooled light.
      glowLight: null as unknown as THREE.PointLight
    })
  }

  return windows
}
