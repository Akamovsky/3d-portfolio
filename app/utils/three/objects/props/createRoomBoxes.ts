import * as THREE from 'three'
import { getProjects, type ContentLocale } from '~~/content/localized'
import { activeContentLocale } from '~/utils/contentLocale'
import { makeCrateLabelTexture, makeCrateWoodTexture } from '../../textures/crateTextures'
import { isLowGraphics } from '~/utils/three/materialQuality'

export interface RoomBoxBounds {
  xWest: number
  xEast: number
  zMin: number
  zMax: number
}

interface RoomBoxCrate {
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
  /** Advances the hover animation; returns true while any crate is still moving. */
  update: (dt: number) => boolean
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
const HOVER_LIFT = 0.06
/**
 * Archive crates in the bright room — ONE PER PROJECT, generated from the
 * projects dataset. Untinted wooden crates (plank bodies, overhanging lid,
 * corner posts) stand side by side along the west wall with a tight, even
 * gap; each compact label plate carries ONLY the project title. Hover
 * feedback = label glow + lift (the body never takes a color).
 */
export function createRoomBoxes(
  bounds: RoomBoxBounds,
  locale: ContentLocale = activeContentLocale()
): RoomBoxesRig {
  const group = new THREE.Group()
  const projects = getProjects(locale)
  group.name = 'room-boxes'

  const geometries: THREE.BufferGeometry[] = []
  const materials: THREE.Material[] = []
  const textures: THREE.Texture[] = []
  const boxes: RoomBoxCrate[] = []
  const pickTargets: THREE.Mesh[] = []

  const count = projects.length
  const zMid = (bounds.zMin + bounds.zMax) / 2
  const rowX = bounds.xWest + 0.62 // along the west wall
  // Side-by-side: centered run with a tight, even gap between crates.
  const pitch = CRATE_D + CRATE_GAP
  const runStart = zMid - ((count - 1) * pitch) / 2

  const low = isLowGraphics()
  const woodTexture = makeCrateWoodTexture(low)
  textures.push(woodTexture)

  const crateGeo = new THREE.BoxGeometry(CRATE_W, CRATE_H, CRATE_D)
  const lidGeo = new THREE.BoxGeometry(CRATE_W + 0.04, 0.035, CRATE_D + 0.04)
  const postGeo = new THREE.BoxGeometry(0.034, CRATE_H + 0.035, 0.034)
  const labelGeo = new THREE.PlaneGeometry(0.32, 0.1)
  const plateGeo = new THREE.BoxGeometry(0.01, 0.115, 0.345)
  geometries.push(crateGeo, lidGeo, postGeo, labelGeo, plateGeo)

  // Shared lid/post materials (darker wood family).
  const lidMaterial = low
    ? new THREE.MeshLambertMaterial({
        map: woodTexture,
        color: new THREE.Color(0.82, 0.8, 0.78)
      })
    : new THREE.MeshStandardMaterial({
        map: woodTexture,
        color: new THREE.Color(0.82, 0.8, 0.78),
        roughness: 0.85,
        metalness: 0.04
      })
  const postMaterial = low
    ? new THREE.MeshLambertMaterial({
        map: woodTexture,
        color: new THREE.Color(0.52, 0.48, 0.44)
      })
    : new THREE.MeshStandardMaterial({
        map: woodTexture,
        color: new THREE.Color(0.52, 0.48, 0.44),
        roughness: 0.9,
        metalness: 0.06
      })
  // Dark mounting plate behind each label — the paper plate reads as a
  // physical object fixed to the crate, not a floating decal.
  const plateMaterial = low
    ? new THREE.MeshLambertMaterial({ color: 0x2a2620 })
    : new THREE.MeshStandardMaterial({
        color: 0x2a2620,
        roughness: 0.6,
        metalness: 0.45
      })
  materials.push(lidMaterial, postMaterial, plateMaterial)

  for (let i = 0; i < count; i++) {
    const project = projects[i]
    if (!project) continue
    const z = runStart + i * pitch

    // Untinted wood: the texture alone carries the color — no per-crate
    // tint, no accent glow. Hover feedback is the label glow + lift only.
    const bodyMaterial = low
      ? new THREE.MeshLambertMaterial({
          map: woodTexture,
          color: 0xffffff,
          emissiveIntensity: 0 // explicit: the body never glows, hover or not
        })
      : new THREE.MeshStandardMaterial({
          map: woodTexture,
          color: 0xffffff,
          roughness: 0.82,
          metalness: 0.04,
          emissiveIntensity: 0
        })
    const labelTexture = makeCrateLabelTexture(project.title, locale)
    textures.push(labelTexture)
    const labelMaterial = low
      ? new THREE.MeshLambertMaterial({
          color: 0xffffff,
          map: labelTexture,
          emissive: 0xffffff,
          emissiveMap: labelTexture,
          emissiveIntensity: LABEL_BASE
        })
      : new THREE.MeshStandardMaterial({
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
    // Every child mesh is flagged dynamic too: the bake skips a flagged
    // node but still freezes its children, whose raycast matrices would
    // then lag the lifted group.
    crateGroup.userData.dynamic = true
    crateGroup.position.set(rowX, 0, z)
    group.add(crateGroup)

    const mesh = new THREE.Mesh(crateGeo, bodyMaterial)
    mesh.position.set(0, CRATE_H / 2, 0)
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.userData.boxIndex = i
    mesh.userData.dynamic = true
    crateGroup.add(mesh)

    // Overhanging lid, EMBEDDED 1 mm into the body top: a flush lid left its
    // bottom face exactly coplanar with the body's top face (z-fighting).
    const lid = new THREE.Mesh(lidGeo, lidMaterial)
    lid.position.set(0, CRATE_H + 0.0175 - 0.001, 0)
    lid.castShadow = true
    lid.receiveShadow = true
    // The lid is the crate's VISIBLE top: it must be a raycast target, or the
    // beam stops on the body's top face 3.4 cm inside the lid and reads as
    // passing through the crate.
    lid.userData.boxIndex = i
    lid.userData.dynamic = true
    crateGroup.add(lid)
    pickTargets.push(lid)

    // Corner posts: full-height reinforcements, proud by 5 mm. Flush posts
    // had their outer faces exactly coplanar with the body's side faces —
    // z-fighting along every vertical edge.
    for (const [bx, bz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) {
      const post = new THREE.Mesh(postGeo, postMaterial)
      post.position.set(
        bx * (CRATE_W / 2 - 0.012),
        (CRATE_H + 0.035) / 2 - 0.005,
        bz * (CRATE_D / 2 - 0.012)
      )
      post.castShadow = false
      post.receiveShadow = true
      post.userData.dynamic = true
      crateGroup.add(post)
    }

    // Label plate on the doorway-facing (+x) side: dark backing board with
    // the paper label 1mm proud of it — mounted, not floating.
    const plate = new THREE.Mesh(plateGeo, plateMaterial)
    plate.position.set(CRATE_W / 2 - 0.002, CRATE_H * 0.55, 0)
    plate.castShadow = false
    plate.receiveShadow = true
    plate.userData.boxIndex = i
    plate.userData.dynamic = true
    crateGroup.add(plate)
    pickTargets.push(plate)

    const label = new THREE.Mesh(labelGeo, labelMaterial)
    label.rotation.y = Math.PI / 2
    label.position.set(CRATE_W / 2 + 0.006, CRATE_H * 0.55, 0)
    label.castShadow = false
    label.receiveShadow = false
    label.userData.boxIndex = i
    label.userData.dynamic = true
    crateGroup.add(label)
    pickTargets.push(label)

    boxes.push({ index: i, mesh, label, group: crateGroup, baseY: 0, hover01: 0 })
    pickTargets.push(mesh)
  }

  let hovered: number | null = null

  function setHovered(index: number | null): void {
    hovered = index
  }

  function update(dt: number): boolean {
    let animating = false
    for (const crate of boxes) {
      const target = hovered === crate.index ? 1 : 0
      const before = crate.hover01
      crate.hover01 = THREE.MathUtils.damp(crate.hover01, target, 9, dt)
      if (Math.abs(crate.hover01 - before) > 1e-5) animating = true
      // No body glow — the crate reads as raw wood even under the beam.
      const labelMat = crate.label.material as THREE.MeshStandardMaterial | THREE.MeshLambertMaterial
      labelMat.emissiveIntensity =
        LABEL_BASE + (LABEL_HOVER - LABEL_BASE) * crate.hover01
      // Hover lift: the crate rises slightly under the beam and settles
      // back down when the laser moves away.
      crate.group.position.y = crate.baseY + HOVER_LIFT * crate.hover01
    }
    return animating
  }

  function dispose(): void {
    for (const g of geometries) g.dispose()
    for (const m of materials) m.dispose()
    for (const t of textures) t.dispose()
  }

  return { group, boxes, pickTargets, setHovered, update, dispose }
}
