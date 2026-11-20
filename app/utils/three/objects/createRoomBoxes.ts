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
  /** The raycastable slab — userData.boxIndex identifies it. */
  mesh: THREE.Mesh
  label: THREE.Mesh
  /** The whole crate (slab + lid + label + brackets) — lifts on hover. */
  group: THREE.Group
  /** Rest height: hover lifts the crate above this, then it settles back. */
  baseY: number
  /** Damped hover feedback level (0 = idle, 1 = laser on it). */
  hover01: number
}

export interface RoomBoxesRig {
  group: THREE.Group
  boxes: RoomBoxCrate[]
  /** Meshes the laser ray may hit (slabs; the shell is added by the caller). */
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
const LABEL_BASE = 0.18
const LABEL_HOVER = 0.85
const SLAB_HOVER_EMISSIVE = 0.55

/** Label texture: the project's title, large, on a parchment plate. */
function makeLabelTexture(title: string, accentColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = '#ded7c6'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = accentColor
    ctx.fillRect(0, 0, 14, canvas.height)
    ctx.fillRect(canvas.width - 14, 0, 14, canvas.height)
    ctx.fillStyle = '#211d18'
    ctx.font = 'bold 58px Georgia, serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const max = 30
    ctx.fillText(title.length > max ? title.slice(0, max - 1) + '…' : title, canvas.width / 2, canvas.height / 2)
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/**
 * Archive crates in the bright room — ONE PER PROJECT, generated from the
 * projects dataset. Crates stand side by side along the west wall with a
 * tight, even gap; each label plate carries the project's title (canvas
 * texture) and its hover/click feedback uses the project's accent color.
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

  const crateGeo = new THREE.BoxGeometry(CRATE_W, CRATE_H, CRATE_D)
  const lidGeo = new THREE.BoxGeometry(CRATE_W + 0.05, 0.05, CRATE_D + 0.05)
  const labelGeo = new THREE.PlaneGeometry(0.44, 0.17)
  geometries.push(crateGeo, lidGeo, labelGeo)

  for (let i = 0; i < count; i++) {
    const project = projectsConfig[i]
    const accent = new THREE.Color(project.accentColor)
    const z = runStart + i * pitch

    // Subtle per-crate cardboard tone variation — uniform twins read fake.
    const tint = 0.9 + ((i * 37) % 100) / 100 * 0.16
    const crateTone = new THREE.Color(0x3d382f).multiplyScalar(tint)

    const slabMaterial = new THREE.MeshStandardMaterial({
      color: crateTone,
      roughness: 0.85,
      metalness: 0.02,
      emissive: accent.clone().multiplyScalar(0.55),
      emissiveIntensity: 0 // ramps up when the laser hovers
    })
    const stripMaterial = new THREE.MeshStandardMaterial({
      color: crateTone.clone().multiplyScalar(0.72), // darker corner brackets
      roughness: 0.9,
      metalness: 0.02
    })
    const labelTexture = makeLabelTexture(project.title, project.accentColor)
    textures.push(labelTexture)
    const labelMaterial = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.8,
      metalness: 0.0,
      map: labelTexture,
      emissive: 0xffffff,
      emissiveMap: labelTexture,
      emissiveIntensity: LABEL_BASE
    })
    materials.push(slabMaterial, stripMaterial, labelMaterial)

    // One group per crate: the hover lift moves the whole crate together.
    const crateGroup = new THREE.Group()
    crateGroup.name = `archive-crate-${i}`
    // The hover lift animates this group's position — exempt it from the
    // stage's static matrix bake (same convention as door pivot / TV cart).
    crateGroup.userData.dynamic = true
    crateGroup.position.set(rowX, 0, z)
    group.add(crateGroup)

    const mesh = new THREE.Mesh(crateGeo, slabMaterial)
    mesh.position.set(0, CRATE_H / 2, 0)
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.userData.boxIndex = i
    crateGroup.add(mesh)

    const lid = new THREE.Mesh(lidGeo, slabMaterial)
    lid.position.set(0, CRATE_H / 2 + 0.02, 0)
    lid.castShadow = false
    lid.receiveShadow = true
    crateGroup.add(lid)

    // Corner brackets: 4 vertical edge reinforcements, crate-like.
    const bracketGeo = new THREE.BoxGeometry(0.03, CRATE_H + 0.02, 0.03)
    geometries.push(bracketGeo)
    for (const [bx, bz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) {
      const bracket = new THREE.Mesh(bracketGeo, stripMaterial)
      bracket.position.set(bx * (CRATE_W / 2 - 0.005), CRATE_H / 2, bz * (CRATE_D / 2 - 0.005))
      bracket.castShadow = false
      bracket.receiveShadow = true
      crateGroup.add(bracket)
    }

    // Label plane: single face on the doorway-facing (+x) side — no box means
    // no texture banding on side faces, just the clean title plate.
    const label = new THREE.Mesh(labelGeo, labelMaterial)
    label.rotation.y = Math.PI / 2
    label.position.set(CRATE_W / 2 + 0.004, CRATE_H * 0.55, 0)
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

  const HOVER_LIFT = 0.06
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
