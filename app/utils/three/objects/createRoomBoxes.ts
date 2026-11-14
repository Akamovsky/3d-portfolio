import * as THREE from 'three'
import { roomBoxItems } from '~/config/content/roomBoxes.config'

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
/** Idle label readability + hover feedback levels. */
const LABEL_BASE = 0.18
const LABEL_HOVER = 0.85
const SLAB_HOVER_EMISSIVE = 0.55

/**
 * Interactive archive crates in the bright room: low-poly crates (slab +
 * lid lip + label plate) with per-crate materials so the laser-hover
 * feedback ramps each one's emissive independently. Layout derives from the
 * config list's length: a row along the west wall, a small stack, a solo.
 */
export function createRoomBoxes(bounds: RoomBoxBounds): RoomBoxesRig {
  const group = new THREE.Group()
  group.name = 'room-boxes'

  const geometries: THREE.BufferGeometry[] = []
  const materials: THREE.Material[] = []
  const boxes: RoomBoxCrate[] = []
  const pickTargets: THREE.Mesh[] = []

  const count = roomBoxItems.length
  const zMid = (bounds.zMin + bounds.zMax) / 2
  const rowX = bounds.xWest + 0.62 // along the west wall
  const rowZs = [-1.6, 0, 1.6].map((dz) => zMid + dz)
  const stackX = bounds.xWest + 1.5
  const stackBaseZ = bounds.zMin + 1.1
  const soloZ = bounds.zMax - 1.1

  // Position per crate index: 0-2 row, 3-4 stack, 5 solo.
  const layout: Array<{ x: number; y: number; z: number }> = []
  for (let i = 0; i < count; i++) {
    if (i < 3) layout.push({ x: rowX, y: CRATE_H / 2, z: rowZs[i % 3] })
    else if (i === 3) layout.push({ x: stackX, y: CRATE_H / 2, z: stackBaseZ })
    else if (i === 4) layout.push({ x: stackX, y: CRATE_H * 1.5 + 0.05, z: stackBaseZ })
    else layout.push({ x: stackX, y: CRATE_H / 2, z: soloZ })
  }

  roomBoxItems.forEach((item, i) => {
    const pos = layout[i] ?? { x: rowX, y: CRATE_H / 2, z: zMid }
    const accent = new THREE.Color(item.accentColor)

    const slabMaterial = new THREE.MeshStandardMaterial({
      color: 0x3d382f, // cardboard-crate tone
      roughness: 0.85,
      metalness: 0.02,
      emissive: accent.clone().multiplyScalar(0.55),
      emissiveIntensity: 0 // ramps up when the laser hovers
    })
    const labelMaterial = new THREE.MeshStandardMaterial({
      color: 0xd8d2c4,
      roughness: 0.8,
      metalness: 0.0,
      emissive: accent.clone(),
      emissiveIntensity: LABEL_BASE
    })
    materials.push(slabMaterial, labelMaterial)

    const slabGeo = new THREE.BoxGeometry(CRATE_W, CRATE_H, CRATE_D)
    const lidGeo = new THREE.BoxGeometry(CRATE_W + 0.05, 0.05, CRATE_D + 0.05)
    const labelGeo = new THREE.BoxGeometry(0.008, 0.15, 0.34)
    geometries.push(slabGeo, lidGeo, labelGeo)

    const mesh = new THREE.Mesh(slabGeo, slabMaterial)
    mesh.position.set(pos.x, pos.y, pos.z)
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.userData.boxIndex = i
    group.add(mesh)

    const lid = new THREE.Mesh(lidGeo, slabMaterial)
    lid.position.set(pos.x, pos.y + CRATE_H / 2 + 0.02, pos.z)
    lid.castShadow = false
    lid.receiveShadow = true
    group.add(lid)

    // Label plate on the doorway-facing (+x) side so it faces the player.
    const label = new THREE.Mesh(labelGeo, labelMaterial)
    label.position.set(pos.x + CRATE_W / 2 + 0.005, pos.y + 0.02, pos.z)
    label.castShadow = false
    label.receiveShadow = false
    group.add(label)

    boxes.push({ index: i, mesh, label, hover01: 0 })
    pickTargets.push(mesh)
  })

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
  }

  return { group, boxes, pickTargets, setHovered, update, dispose }
}
