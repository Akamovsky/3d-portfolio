import * as THREE from 'three'
import { projectsConfig } from '~/config/content/projects.config'

export interface RoomBoxBounds {
  xWest: number
  xEast: number
  zMin: number
  zMax: number
}

export interface RoomBoxCrate {
  index: number
  /** The raycastable body — userData.boxIndex identifies it. */
  mesh: THREE.Mesh
  label: THREE.Mesh
  /** The whole crate (body + lid + posts + label) — lifts on hover. */
  group: THREE.Group
  /** Rest height: hover lifts the crate above this, then it settles back. */
  baseY: number
  /** Damped hover feedback level (0 = idle, 1 = laser on it). */
  hover01: number
}

export interface RoomBoxesRig {
  group: THREE.Group
  boxes: RoomBoxCrate[]
  /** Meshes the laser ray may hit (bodies; the shell is added by the caller). */
  pickTargets: THREE.Mesh[]
  setHovered: (index: number | null) => void
  update: (dt: number) => void
  dispose: () => void
}

const CRATE_W = 0.56
const CRATE_H = 0.44
const CRATE_D = 0.56
/** Side-by-side gap between crates. */
const CRATE_GAP = 0.14
/** Label glow at rest — high enough to READ in the dim room. */
const LABEL_BASE = 0.32
const LABEL_HOVER = 1.15
const SLAB_HOVER_EMISSIVE = 0.55
const HOVER_LIFT = 0.06
/** Texture anisotropy: keeps label text sharp at grazing angles. */
const TEX_ANISOTROPY = 8

/** Deterministic PRNG so the wood grain is identical on every load. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Procedural dark-walnut plank texture for the crate bodies/lids: four
 * horizontal planks with grain, gaps and a few knots. Shared by all crates;
 * per-crate tone variation comes from the material color multiplier.
 */
function makeWoodTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 512
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const rand = mulberry32(7)
    const plankTones = ['#4a3c2a', '#443726', '#4e402d', '#413423']
    const plankH = canvas.height / 4
    for (let p = 0; p < 4; p++) {
      const y0 = p * plankH
      ctx.fillStyle = plankTones[p] ?? '#443726'
      ctx.fillRect(0, y0, canvas.width, plankH)
      // Grain: long wavy horizontal strokes, dark and light.
      for (let i = 0; i < 26; i++) {
        const gy = y0 + 6 + rand() * (plankH - 12)
        const amp = 1 + rand() * 2.5
        const phase = rand() * Math.PI * 2
        const light = rand() > 0.72
        ctx.strokeStyle = light
          ? `rgba(255, 232, 196, ${0.03 + rand() * 0.05})`
          : `rgba(18, 12, 7, ${0.05 + rand() * 0.1})`
        ctx.lineWidth = 0.6 + rand() * 1.4
        ctx.beginPath()
        for (let x = 0; x <= canvas.width; x += 16) {
          const y = gy + Math.sin(x * 0.02 + phase) * amp
          if (x === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.stroke()
      }
      // Plank gap + a faint bevel highlight under it.
      if (p > 0) {
        ctx.fillStyle = 'rgba(10, 7, 4, 0.85)'
        ctx.fillRect(0, y0 - 1, canvas.width, 3)
        ctx.fillStyle = 'rgba(255, 230, 190, 0.07)'
        ctx.fillRect(0, y0 + 2, canvas.width, 1)
      }
    }
    // A few knots: dark core + concentric rings.
    for (let k = 0; k < 3; k++) {
      const kx = 40 + rand() * (canvas.width - 80)
      const ky = 30 + rand() * (canvas.height - 60)
      const r = 5 + rand() * 7
      ctx.fillStyle = 'rgba(22, 15, 9, 0.8)'
      ctx.beginPath()
      ctx.ellipse(kx, ky, r, r * 0.7, rand(), 0, Math.PI * 2)
      ctx.fill()
      for (let ring = 1; ring <= 2; ring++) {
        ctx.strokeStyle = `rgba(30, 21, 12, ${0.35 / ring})`
        ctx.lineWidth = 1.2
        ctx.beginPath()
        ctx.ellipse(kx, ky, r + ring * 4, (r + ring * 4) * 0.7, 0, 0, Math.PI * 2)
        ctx.stroke()
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = TEX_ANISOTROPY
  return tex
}

/**
 * Label plate: bright parchment, the project's accent bar, a LARGE title
 * (shrunk to fit, never truncated) and a small archive number. 1024×256 +
 * anisotropy keeps it legible from across the room.
 */
function makeLabelTexture(title: string, accentColor: string, index: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = '#e8e0cb'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    // Accent bar top + hairline bottom.
    ctx.fillStyle = accentColor
    ctx.fillRect(0, 0, canvas.width, 16)
    ctx.globalAlpha = 0.55
    ctx.fillRect(0, canvas.height - 8, canvas.width, 8)
    ctx.globalAlpha = 1
    // Title: shrink-to-fit instead of slicing characters off.
    ctx.fillStyle = '#241d14'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    let size = 92
    ctx.font = `bold ${size}px Georgia, serif`
    while (ctx.measureText(title).width > canvas.width - 100 && size > 48) {
      size -= 4
      ctx.font = `bold ${size}px Georgia, serif`
    }
    ctx.fillText(title, canvas.width / 2, 112)
    // Archive number footer.
    ctx.fillStyle = '#6b5f4d'
    ctx.font = '27px Georgia, serif'
    const num = String(index + 1).padStart(2, '0')
    const total = String(projectsConfig.length).padStart(2, '0')
    ctx.fillText(`A R C H I V E   N o . ${num} / ${total}`, canvas.width / 2, 208)
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = TEX_ANISOTROPY
  return tex
}

/**
 * Archive crates in the bright room — ONE PER PROJECT, generated from the
 * projects dataset. Wooden crates (plank bodies, overhanging lid, corner
 * posts) stand side by side along the west wall with a tight, even gap;
 * each label plate carries the project title and its hover/click feedback
 * uses the project's accent color.
 */
export function createRoomBoxes(bounds: RoomBoxBounds): RoomBoxesRig {
  const group = new THREE.Group()
  group.name = 'room-boxes'

  const geometries: THREE.BufferGeometry[] = []
  const materials: THREE.Material[] = []
  const textures: THREE.Texture[] = []
  const boxes: RoomBoxCrate[] = []
  const pickTargets: THREE.Mesh[] = []

  const count = projectsConfig.length
  const zMid = (bounds.zMin + bounds.zMax) / 2
  const rowX = bounds.xWest + 0.62 // along the west wall
  // Side-by-side: centered run with a tight, even gap between crates.
  const pitch = CRATE_D + CRATE_GAP
  const runStart = zMid - ((count - 1) * pitch) / 2

  const woodTexture = makeWoodTexture()
  textures.push(woodTexture)

  const crateGeo = new THREE.BoxGeometry(CRATE_W, CRATE_H, CRATE_D)
  const lidGeo = new THREE.BoxGeometry(CRATE_W + 0.04, 0.035, CRATE_D + 0.04)
  const postGeo = new THREE.BoxGeometry(0.034, CRATE_H + 0.035, 0.034)
  const labelGeo = new THREE.PlaneGeometry(0.46, 0.2)
  const plateGeo = new THREE.BoxGeometry(0.01, 0.22, 0.48)
  geometries.push(crateGeo, lidGeo, postGeo, labelGeo, plateGeo)

  // Shared lid/post materials (darker wood family).
  const lidMaterial = new THREE.MeshStandardMaterial({
    map: woodTexture,
    color: new THREE.Color(0.82, 0.8, 0.78),
    roughness: 0.85,
    metalness: 0.04
  })
  const postMaterial = new THREE.MeshStandardMaterial({
    map: woodTexture,
    color: new THREE.Color(0.52, 0.48, 0.44),
    roughness: 0.9,
    metalness: 0.06
  })
  // Dark mounting plate behind each label — the paper plate reads as a
  // physical object fixed to the crate, not a floating decal.
  const plateMaterial = new THREE.MeshStandardMaterial({
    color: 0x2a2620,
    roughness: 0.6,
    metalness: 0.45
  })
  materials.push(lidMaterial, postMaterial, plateMaterial)

  for (let i = 0; i < count; i++) {
    const project = projectsConfig[i]
    if (!project) continue
    const accent = new THREE.Color(project.accentColor)
    const z = runStart + i * pitch

    // Subtle per-crate tone variation — uniform twins read fake.
    const tint = 0.9 + ((i * 37) % 100) / 100 * 0.16
    const bodyMaterial = new THREE.MeshStandardMaterial({
      map: woodTexture,
      color: new THREE.Color(tint, tint * 0.98, tint * 0.95),
      roughness: 0.82,
      metalness: 0.04,
      emissive: accent.clone().multiplyScalar(0.55),
      emissiveIntensity: 0 // ramps up when the laser hovers
    })
    const labelTexture = makeLabelTexture(project.title, project.accentColor, i)
    textures.push(labelTexture)
    const labelMaterial = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.75,
      metalness: 0.0,
      map: labelTexture,
      emissive: 0xffffff,
      emissiveMap: labelTexture,
      emissiveIntensity: LABEL_BASE
    })
    materials.push(bodyMaterial, labelMaterial)

    // One group per crate: the hover lift moves the whole crate together.
    const crateGroup = new THREE.Group()
    crateGroup.name = `archive-crate-${i}`
    // The hover lift animates this group's position — exempt it from the
    // stage's static matrix bake (same convention as door pivot / TV cart).
    crateGroup.userData.dynamic = true
    crateGroup.position.set(rowX, 0, z)
    group.add(crateGroup)

    const mesh = new THREE.Mesh(crateGeo, bodyMaterial)
    mesh.position.set(0, CRATE_H / 2, 0)
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.userData.boxIndex = i
    crateGroup.add(mesh)

    // Overhanging lid, flush on top of the body.
    const lid = new THREE.Mesh(lidGeo, lidMaterial)
    lid.position.set(0, CRATE_H + 0.0175, 0)
    lid.castShadow = true
    lid.receiveShadow = true
    crateGroup.add(lid)

    // Corner posts: full-height reinforcements, classic crate silhouette.
    for (const [bx, bz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) {
      const post = new THREE.Mesh(postGeo, postMaterial)
      post.position.set(
        bx * (CRATE_W / 2 - 0.017),
        (CRATE_H + 0.035) / 2 - 0.005,
        bz * (CRATE_D / 2 - 0.017)
      )
      post.castShadow = false
      post.receiveShadow = true
      crateGroup.add(post)
    }

    // Label plate on the doorway-facing (+x) side: dark backing board with
    // the paper label 1mm proud of it — mounted, not floating.
    const plate = new THREE.Mesh(plateGeo, plateMaterial)
    plate.position.set(CRATE_W / 2 - 0.002, CRATE_H * 0.55, 0)
    plate.castShadow = false
    plate.receiveShadow = true
    crateGroup.add(plate)

    const label = new THREE.Mesh(labelGeo, labelMaterial)
    label.rotation.y = Math.PI / 2
    label.position.set(CRATE_W / 2 + 0.006, CRATE_H * 0.55, 0)
    label.castShadow = false
    label.receiveShadow = false
    crateGroup.add(label)

    boxes.push({ index: i, mesh, label, group: crateGroup, baseY: 0, hover01: 0 })
    pickTargets.push(mesh)
  }

  let hovered: number | null = null

  function setHovered(index: number | null): void {
    hovered = index
  }

  function update(dt: number): void {
    for (const crate of boxes) {
      const target = hovered === crate.index ? 1 : 0
      crate.hover01 = THREE.MathUtils.damp(crate.hover01, target, 9, dt)
      const slabMat = crate.mesh.material as THREE.MeshStandardMaterial
      slabMat.emissiveIntensity = SLAB_HOVER_EMISSIVE * crate.hover01
      const labelMat = crate.label.material as THREE.MeshStandardMaterial
      labelMat.emissiveIntensity =
        LABEL_BASE + (LABEL_HOVER - LABEL_BASE) * crate.hover01
      // Hover lift: the crate rises slightly under the beam and settles
      // back down when the laser moves away.
      crate.group.position.y = crate.baseY + HOVER_LIFT * crate.hover01
    }
  }

  function dispose(): void {
    for (const g of geometries) g.dispose()
    for (const m of materials) m.dispose()
    for (const t of textures) t.dispose()
  }

  return { group, boxes, pickTargets, setHovered, update, dispose }
}
