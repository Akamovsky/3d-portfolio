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

/** Label plate texture: the project's title on a parchment band. */
function makeLabelTexture(title: string, accentColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = '#ded7c6'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.strokeStyle = accentColor
    ctx.lineWidth = 10
    ctx.strokeRect(5, 5, canvas.width - 10, canvas.height - 10)
    ctx.fillStyle = '#211d18'
    ctx.font = 'bold 44px Georgia, serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const max = 46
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
  const labelGeo = new THREE.BoxGeometry(0.008, 0.16, 0.42)
  geometries.push(crateGeo, lidGeo, labelGeo)

  for (let i = 0; i < count; i++) {
    const project = projectsConfig[i]
    const accent = new THREE.Color(project.accentColor)
    const z = runStart + i * pitch

    const slabMaterial = new THREE.MeshStandardMaterial({
      color: 0x3d382f, // cardboard-crate tone
      roughness: 0.85,
      metalness: 0.02,
      emissive: accent.clone().multiplyScalar(0.55),
      emissiveIntensity: 0 // ramps up when the laser hovers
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
    materials.push(slabMaterial, labelMaterial)

    const mesh = new THREE.Mesh(crateGeo, slabMaterial)
    mesh.position.set(rowX, CRATE_H / 2, z)
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.userData.boxIndex = i
    group.add(mesh)

    const lid = new THREE.Mesh(lidGeo, slabMaterial)
    lid.position.set(rowX, CRATE_H / 2 + 0.02, z)
    lid.castShadow = false
    lid.receiveShadow = true
    group.add(lid)

    // Label plate on the doorway-facing (+x) side so titles face the player.
    const label = new THREE.Mesh(labelGeo, labelMaterial)
    label.position.set(rowX + CRATE_W / 2 + 0.005, CRATE_H * 0.58, z)
    label.castShadow = false
    label.receiveShadow = false
    group.add(label)

    boxes.push({ index: i, mesh, label, hover01: 0 })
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
    }
  }

  function dispose(): void {
    for (const g of geometries) g.dispose()
    for (const m of materials) m.dispose()
    for (const t of textures) t.dispose()
  }

  return { group, boxes, pickTargets, setHovered, update, dispose }
}
