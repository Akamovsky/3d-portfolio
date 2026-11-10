import * as THREE from 'three'
import { techStackConfig, type TechStackItem } from '~/config/content/techStack.config'
import { environmentConfig } from '~/config/three/environment.config'
import { setFluorescentOn } from '~/stores/neonState'
import { createTechPosterTexture } from './createTechPosterTexture'

export interface FrameInstance {
  item: TechStackItem
  group: THREE.Group
  posterMesh: THREE.Mesh
  posterMaterial: THREE.MeshLambertMaterial
  glassMesh: THREE.Mesh
  glassMaterial: THREE.MeshLambertMaterial
  row: number
  col: number
}

export interface FluorescentRig {
  fixtureGroup: THREE.Group
  casingMesh: THREE.Mesh
  casingMaterial: THREE.MeshStandardMaterial
  tubeMesh: THREE.Mesh
  tubeMaterial: THREE.MeshStandardMaterial
  segmentLights: THREE.PointLight[]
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

const FLICKER_DURATION = 0.9
const ON_EMISSIVE = 1.3
const TUBE_RADIUS = 0.016

export function createPictureFrames(items: TechStackItem[] = techStackConfig): PictureFramesRig {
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
  const frameBackplateMaterial = new THREE.MeshStandardMaterial({
    color: 0x161719,
    roughness: 0.5,
    metalness: 0.7
  })

  const frameMetalBorderMaterial = new THREE.MeshStandardMaterial({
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
    const posterTexture = createTechPosterTexture(item)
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

  // =========================================================================
  // Overhead Linear Fluorescent Light (Mehtabi)
  // Implemented using the exact same architecture as the red neon strip light:
  // - Physical frosted glass tube with emissive material that glows natural white.
  // - Distributed point light segments along the tube offset room-ward from the
  //   wall, casting real natural light downward over the wall, frames, and floor.
  // =========================================================================
  const room = environmentConfig.room
  const ceilingY = room.height // 3.20m
  const fixtureLength = Math.max(3.6, room.width - 0.35) // Spans nearly the full 4.0m wall
  const fixtureMountY = ceilingY - 0.05
  // Flush against the wall. The fixture used to hang 0.055m proud, which left a
  // visible gap behind the casing and let light leak out as a redundant halo
  // around the frames.
  const fixtureMountZ = wallZ + 0.045

  const fluorescentGroup = new THREE.Group()
  fluorescentGroup.position.set(0, fixtureMountY, fixtureMountZ)

  // 1. Industrial Fixture Housing / Chassis
  const casingGeometry = new THREE.BoxGeometry(fixtureLength, 0.065, 0.09)
  const casingMaterial = new THREE.MeshStandardMaterial({
    color: 0x181a1d,
    roughness: 0.45,
    metalness: 0.8
  })
  const casingMesh = new THREE.Mesh(casingGeometry, casingMaterial)
  casingMesh.position.set(0, 0, 0)
  casingMesh.castShadow = false
  casingMesh.receiveShadow = true
  fluorescentGroup.add(casingMesh)

  // Metal end caps
  const endCapGeometry = new THREE.BoxGeometry(0.04, 0.075, 0.10)
  const leftCap = new THREE.Mesh(endCapGeometry, casingMaterial)
  leftCap.position.set(-fixtureLength / 2, 0, 0)
  const rightCap = new THREE.Mesh(endCapGeometry, casingMaterial)
  rightCap.position.set(fixtureLength / 2, 0, 0)
  fluorescentGroup.add(leftCap, rightCap)

  // 1b. Industrial Downward Visor / Front Shield Cover:
  // Restores the original compact light size (6.5cm height) while shielding the glowing tube
  // from shining directly forward into the player's eyes.
  // Covers strictly the front face (+Z), completely hiding the direct emissive tube from eye-level
  // in the corridor, while keeping the bottom 100% open so illumination cascades downward.
  const visorHeight = 0.065 // Exactly matching the original compact 6.5cm fixture height
  const visorGeometry = new THREE.BoxGeometry(fixtureLength, visorHeight, 0.012)
  const visorMesh = new THREE.Mesh(visorGeometry, casingMaterial)
  visorMesh.position.set(0, 0, 0.045)
  visorMesh.castShadow = false
  visorMesh.receiveShadow = true
  fluorescentGroup.add(visorMesh)

  // 2. Linear Frosted Glass Fluorescent Tube (32mm standard T8 diameter)
  const tubeLength = fixtureLength - 0.1
  const tubeGeometry = new THREE.CylinderGeometry(TUBE_RADIUS, TUBE_RADIUS, tubeLength, 24).rotateZ(
    Math.PI / 2
  )
  const offColor = 0x565149 // warm-gray unlit tube
  const glowColor = 0xffc873 // vintage incandescent — warm amber-yellow

  const tubeMaterial = new THREE.MeshStandardMaterial({
    color: offColor,
    roughness: 0.35,
    emissive: new THREE.Color(0x000000),
    emissiveIntensity: 0
  })
  const tubeMesh = new THREE.Mesh(tubeGeometry, tubeMaterial)
  // Tucked directly behind the front cover with bottom completely open
  tubeMesh.position.set(0, -0.015, 0.015)
  tubeMesh.castShadow = false
  tubeMesh.receiveShadow = false
  fluorescentGroup.add(tubeMesh)

  // 3. Segment Point Lights (exact same setup as createNeon):
  // Segment lights sit slightly room-ward of the tube so the wall directly behind
  // them is not point-blank (decay 2 at ~0 distance would blast it); each sample
  // casts real, natural light evenly across the wall, frames, and floor.
  // Lights always remain in the shader's light list (intensity 0 when off) to prevent
  // mid-frame shader recompilations.
  // Four segment lights across the fixture. (Briefly reduced to two for the
  // light budget; reverted — the four-point spread reads noticeably more even
  // across the 3.6m fixture, and TOTAL_INTENSITY is divided by the count, so
  // brightness is unchanged either way.)
  const segmentXs = [-1.35, -0.45, 0.45, 1.35]
  const segmentLights: THREE.PointLight[] = []

  // Toned down brightness: 10.0 total intensity, split evenly across the
  // segment lights (2.5 cd each at four), range 5.5m
  const TOTAL_INTENSITY = 10.0
  const SEGMENT_INTENSITY = TOTAL_INTENSITY / segmentXs.length
  const SEGMENT_RANGE = 5.5
  // Lights sit just in front of the tube, INSIDE the casing's footprint, rather
  // than 30cm out into the room. At 30cm they were washing the wall and the
  // frame faces from the front — a redundant cast that read as a glow behind
  // the frames. Tucked in here they light the room downward, which is what the
  // fixture is for, and the wall behind gets only the natural falloff.
  const SEGMENT_WALL_OFFSET = 0.10

  for (const x of segmentXs) {
    const light = new THREE.PointLight(glowColor, 0, SEGMENT_RANGE, 2)
    // Offset along +z into the room away from the back wall
    light.position.set(x, -0.05, SEGMENT_WALL_OFFSET)
    light.castShadow = false
    segmentLights.push(light)
    fluorescentGroup.add(light)
  }

  group.add(fluorescentGroup)

  disposables.push(
    casingGeometry,
    endCapGeometry,
    visorGeometry,
    tubeGeometry,
    casingMaterial,
    tubeMaterial
  )

  const fluorescentRig: FluorescentRig = {
    fixtureGroup: fluorescentGroup,
    casingMesh,
    casingMaterial,
    tubeMesh,
    tubeMaterial,
    segmentLights
  }

  // Animation & lighting control: exact same logic as createNeon
  function applySegmentLighting(intensityFactor: number) {
    for (const light of segmentLights) {
      light.intensity = SEGMENT_INTENSITY * intensityFactor
    }
  }

  let flickerTime = 0
  let lastState: 'off' | 'activating' | 'on' | null = null

  function update(state: 'off' | 'activating' | 'on', time: number, dt: number) {
    if (state === 'off') {
      if (lastState !== 'off') {
        tubeMaterial.color.setHex(offColor)
        tubeMaterial.emissive.setHex(0x000000)
        lastState = 'off'
      }
      tubeMaterial.emissiveIntensity = 0
      applySegmentLighting(0)
      return
    }

    if (state === 'activating') {
      lastState = 'activating'
      flickerTime += dt
      const t = flickerTime / FLICKER_DURATION
      if (t >= 1) {
        setFluorescentOn()
        tubeMaterial.emissive.setHex(glowColor)
        tubeMaterial.color.setHex(glowColor)
        tubeMaterial.emissiveIntensity = ON_EMISSIVE
        applySegmentLighting(1)
        return
      }
      const burst = Math.random() < 0.45
      tubeMaterial.color.setHex(burst ? glowColor : offColor)
      tubeMaterial.emissive.setHex(burst ? glowColor : 0x000000)
      tubeMaterial.emissiveIntensity = burst ? ON_EMISSIVE : 0
      applySegmentLighting(burst ? 1 : 0)
      return
    }

    // ON: steady fluorescent emission with subtle ballast hum
    if (lastState !== 'on') {
      tubeMaterial.emissive.setHex(glowColor)
      tubeMaterial.color.setHex(glowColor)
      lastState = 'on'
    }
    const ballastHum = 1.0 + Math.sin(time * 50) * 0.015
    tubeMaterial.emissiveIntensity = ON_EMISSIVE * ballastHum
    applySegmentLighting(ballastHum)
  }

  function dispose() {
    for (const light of segmentLights) {
      light.dispose()
    }
    for (const d of disposables) {
      d.dispose()
    }
  }

  return {
    group,
    frames: frameInstances,
    fluorescent: fluorescentRig,
    grid: { rows, cols },
    update,
    dispose
  }
}
