import * as THREE from 'three'
import { environmentConfig } from '~/config/three/environment.config'
import { isLowGraphics } from '~/utils/three/materialQuality'
import type { SkillItem } from '~~/content/skills'
import { getSkills, type ContentLocale } from '~~/content/localized'
import { activeContentLocale } from '~/utils/contentLocale'
import { createTechPosterTexture } from '../../textures/createTechPosterTexture'
import { createFluorescentFixture, type FluorescentRig } from './createFluorescentFixture'

interface FrameInstance {
  item: SkillItem
  group: THREE.Group
  posterMesh: THREE.Mesh
  posterMaterial: THREE.MeshLambertMaterial
  glassMesh: THREE.Mesh
  glassMaterial: THREE.MeshLambertMaterial
  row: number
  col: number
}


export interface PictureFramesRig {
  group: THREE.Group
  frames: FrameInstance[]
  fluorescent: FluorescentRig
  grid: {
    rows: number
    cols: number
  }
  update: (neonState: 'off' | 'activating' | 'on', time: number, dt: number) => void
  dispose: () => void
}

export function createPictureFrames(
  items: SkillItem[] = getSkills(activeContentLocale()),
  locale: ContentLocale = activeContentLocale()
): PictureFramesRig {
  const group = new THREE.Group()
  const frameInstances: FrameInstance[] = []

  const count = items.length

  // Medium / compact frame sizing with balanced proportions
  const frameWidth = 0.48
  const frameHeight = 0.60
  const frameBorderWidth = 0.022
  const frameBorderDepth = 0.026
  const posterWidth = 0.436
  const posterHeight = 0.556

  // Multi-row, multi-column grid layout across the wall
  const cols = count <= 3 ? count : (count <= 4 ? 2 : (count <= 8 ? 3 : 4))
  const rows = count > 0 ? Math.ceil(count / cols) : 0

  const colSpacing = 0.66
  const rowSpacing = 0.74
  const centerY = 1.76 // Gallery eye level

  // Wall placement:
  // Opposite wall is the far end wall at z = -room.depth / 2 = -7.00m.
  // Frames and overhead fluorescent fixture face +z down the corridor into the room.
  const wallZ = -environmentConfig.room.depth / 2
  const frameMountZ = wallZ + 0.035

  // Disposables collection for thorough teardown
  const disposables: Array<{ dispose: () => void }> = []

  // Shared frame geometries across all picture frames
  const backplateGeometry = new THREE.BoxGeometry(frameWidth, frameHeight, 0.018)
  const horizBorderGeometry = new THREE.BoxGeometry(frameWidth, frameBorderWidth, frameBorderDepth)
  const vertBorderGeometry = new THREE.BoxGeometry(
    frameBorderWidth,
    frameHeight - frameBorderWidth * 2,
    frameBorderDepth
  )
  const posterGeometry = new THREE.PlaneGeometry(posterWidth, posterHeight)
  const glassGeometry = new THREE.PlaneGeometry(posterWidth, posterHeight)

  // Shared frame materials
  const low = isLowGraphics()
  const frameBackplateMaterial = low
    ? new THREE.MeshLambertMaterial({ color: 0x161719 })
    : new THREE.MeshStandardMaterial({
        color: 0x161719,
        roughness: 0.5,
        metalness: 0.7
      })

  // Low: matte-dark bronze frame trim via Phong (same small specular glint
  // as the metallic PBR at a fraction of the per-fragment cost). High keeps
  // the original full PBR metal.
  const frameMetalBorderMaterial = low
    ? new THREE.MeshPhongMaterial({
        color: 0x121315,
        specular: 0x34363a,
        shininess: 46
      })
    : new THREE.MeshStandardMaterial({
        color: 0x121315,
        roughness: 0.35,
        metalness: 0.85
      })

  // Anti-glare glass pane:
  // Purely diffuse MeshLambertMaterial with zero Cook-Torrance specular lobe
  // prevents blinding white specular glare discs under the player's flashlight.
  const glassMaterial = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.12,
    depthWrite: false
  })

  disposables.push(
    backplateGeometry,
    horizBorderGeometry,
    vertBorderGeometry,
    posterGeometry,
    glassGeometry,
    frameBackplateMaterial,
    frameMetalBorderMaterial,
    glassMaterial
  )

  // Build Picture Frames (clean gallery design with ZERO rear LED backlights)
  for (let i = 0; i < count; i++) {
    const item = items[i]
    if (!item) continue
    const brandColor = new THREE.Color(item.color)

    const r = Math.floor(i / cols)
    const startIndexInRow = r * cols
    const itemsInThisRow = Math.min(cols, count - startIndexInRow)
    const c = i % cols

    const frameX = (c - (itemsInThisRow - 1) / 2) * colSpacing
    const frameY = rows > 1 ? centerY + ((rows - 1) / 2 - r) * rowSpacing : centerY

    const frameGroup = new THREE.Group()
    frameGroup.position.set(frameX, frameY, frameMountZ)
    frameGroup.rotation.y = 0

    // (A) Solid Backplate
    const backplateMesh = new THREE.Mesh(backplateGeometry, frameBackplateMaterial)
    backplateMesh.position.set(0, 0, 0.006)
    backplateMesh.castShadow = false
    backplateMesh.receiveShadow = true
    frameGroup.add(backplateMesh)

    // (B) Sleek Frame Outer Borders
    const topBorder = new THREE.Mesh(horizBorderGeometry, frameMetalBorderMaterial)
    topBorder.position.set(0, frameHeight / 2 - frameBorderWidth / 2, 0.015)
    frameGroup.add(topBorder)

    const bottomBorder = new THREE.Mesh(horizBorderGeometry, frameMetalBorderMaterial)
    bottomBorder.position.set(0, -frameHeight / 2 + frameBorderWidth / 2, 0.015)
    frameGroup.add(bottomBorder)

    const leftBorder = new THREE.Mesh(vertBorderGeometry, frameMetalBorderMaterial)
    leftBorder.position.set(-frameWidth / 2 + frameBorderWidth / 2, 0, 0.015)
    frameGroup.add(leftBorder)

    const rightBorder = new THREE.Mesh(vertBorderGeometry, frameMetalBorderMaterial)
    rightBorder.position.set(frameWidth / 2 - frameBorderWidth / 2, 0, 0.015)
    frameGroup.add(rightBorder)

    // (C) Poster Artwork:
    // Purely diffuse Lambertian material. Receives real, natural light from the
    // overhead fluorescent lamp and player flashlight with zero specular glare.
    const posterTexture = createTechPosterTexture(item, locale)
    if (posterTexture) disposables.push(posterTexture)

    const posterMaterial = new THREE.MeshLambertMaterial({
      color: posterTexture ? 0xffffff : brandColor,
      map: posterTexture ?? null
    })
    disposables.push(posterMaterial)

    const posterMesh = new THREE.Mesh(posterGeometry, posterMaterial)
    posterMesh.position.set(0, 0, 0.018)
    posterMesh.castShadow = false
    posterMesh.receiveShadow = true
    frameGroup.add(posterMesh)

    // (D) Anti-Glare Glass Pane
    const glassMesh = new THREE.Mesh(glassGeometry, glassMaterial)
    glassMesh.position.set(0, 0, 0.026)
    glassMesh.castShadow = false
    glassMesh.receiveShadow = false
    frameGroup.add(glassMesh)

    group.add(frameGroup)

    frameInstances.push({
      item,
      group: frameGroup,
      posterMesh,
      posterMaterial,
      glassMesh,
      glassMaterial,
      row: r,
      col: c
    })
  }

  const fixture = createFluorescentFixture(wallZ)
  group.add(fixture.group)
  const fluorescentRig = fixture.rig
  const update = fixture.update
  const dispose = fixture.dispose

  return {
    group,
    frames: frameInstances,
    fluorescent: fluorescentRig,
    grid: { rows, cols },
    update,
    dispose
  }
}
