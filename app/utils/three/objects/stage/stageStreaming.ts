import * as THREE from 'three'
import type { CollisionBox } from '~/utils/three/collision'

/** A streaming section: hideable/disposable GPU content + its collision. */
export interface StageSection {
  group: THREE.Group
  /** True while the section's meshes are shown (and re-uploaded). */
  shown: boolean
  show(): void
  hide(): void
}

export interface StageSections {
  /** Desk + paper — occluded by the mouth geometry once deep in hall2. */
  hall1Deep: StageSection
  /** Frame gallery + fluorescent + first arrow — in the junction vista. */
  hall1Vista: StageSection
  /** Window gallery + rail/cart + second arrow + hall2's west architecture. */
  hall2: StageSection
  /** Bright room shell (the lamp itself stays in the core light set). */
  room: StageSection
}

/** Four streamed container groups, named for the sections they hold. */
export function createSectionContainers(): {
  hall1DeepGroup: THREE.Group
  hall1VistaGroup: THREE.Group
  hall2Group: THREE.Group
  roomGroup: THREE.Group
} {
  const hall1DeepGroup = new THREE.Group()
  hall1DeepGroup.name = 'section-hall1-deep'
  const hall1VistaGroup = new THREE.Group()
  hall1VistaGroup.name = 'section-hall1-vista'
  const hall2Group = new THREE.Group()
  hall2Group.name = 'section-hall2'
  const roomGroup = new THREE.Group()
  roomGroup.name = 'section-room'
  return { hall1DeepGroup, hall1VistaGroup, hall2Group, roomGroup }
}

const textureKeys = [
  'map',
  'emissiveMap',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'aoMap',
  'alphaMap'
] as const

export function createStageSection(
  group: THREE.Group,
  options: { keepResident?: boolean } = {}
): StageSection {
  const keepResident = options.keepResident === true
  let shown = true
  return {
    group,
    get shown() {
      return shown
    },
    // hide: meshes vanish from the render list and their GPU content is
    // freed. Lights inside the section stay visible (constant light count,
    // no shader recompiles). show: three re-uploads automatically — the JS
    // geometry/texture data is retained, so the re-show is synchronous and
    // invisible (it always happens behind occlusion).
    show() {
      if (shown) return
      shown = true
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) obj.visible = true
      })
    },
    hide() {
      if (!shown) return
      shown = false
      group.traverse((obj) => {
        const mesh = obj as THREE.Mesh
        if (!mesh.isMesh) return
        mesh.visible = false
        // keepResident: visibility-only hide. Disposing here made the first
        // door-approach pay a synchronous GPU re-upload (a measured stall in
        // the frame the doorway opened) — the room is small, so keeping its
        // buffers resident is the better trade.
        if (keepResident) return
        mesh.geometry.dispose()
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
        for (const mat of mats as THREE.MeshStandardMaterial[]) {
          for (const key of textureKeys) {
            ;(mat[key] as THREE.Texture | undefined)?.dispose()
          }
        }
      })
    }
  }
}

/**
 * Static bake AFTER sectioning: freeze every static object's matrixAutoUpdate
 * (skip `userData.dynamic` subtrees that move per frame) and the group itself.
 */
export function bakeStageStaticMatrices(groups: THREE.Group[]): void {
  for (const staticGroup of groups) {
    staticGroup.updateMatrixWorld(true)
    staticGroup.traverse((obj) => {
      if (obj.userData.dynamic === true) return
      obj.matrixAutoUpdate = false
    })
    staticGroup.matrixAutoUpdate = false
  }
}

/**
 * Streaming trigger: hides/silently disposes sections the player cannot see
 * and re-shows those they are about to see, mutating the collision master
 * array in place so the player's collision world stays in sync.
 */
export function createSectionStreaming(params: {
  sections: StageSections
  sectionBoxes: Record<keyof StageSections, CollisionBox[]>
  coreBoxes: CollisionBox[]
  masterBoxes: CollisionBox[]
  getRoomEnterX: () => number
  getDoorOpening: () => boolean
  getDoorSealed: () => boolean
}): { updateSections: (playerX: number, paperOnDesk: boolean) => void } {
  const { sections, sectionBoxes, coreBoxes, masterBoxes, getRoomEnterX, getDoorOpening, getDoorSealed } = params
  const sectionKeys = Object.keys(sections) as Array<keyof StageSections>
  const HALL1_DEEP_HIDE_X = -8 // desk occluded from here west

  function updateSections(playerX: number, paperOnDesk: boolean): void {
    const inRoom = playerX < getRoomEnterX()
    const doorOpening = getDoorOpening()
    const sealed = getDoorSealed()

    // Unload timing follows the LEAF, not the trigger: while the door is
    // still swinging shut (not yet sealed) the sections stay visible —
    // unloading at the trigger flip would black out the doorway while the
    // leaf is visibly wide open. Show fires at the swing start (the
    // synchronous re-upload completes while the gap is still zero).
    const want = {
      hall1Deep: (playerX > HALL1_DEEP_HIDE_X || !paperOnDesk) && !(inRoom && sealed),
      hall1Vista: !inRoom || doorOpening || !sealed,
      hall2: !inRoom || doorOpening || !sealed,
      room: inRoom || doorOpening || !sealed
    }

    let changed = false
    for (const key of sectionKeys) {
      const section = sections[key]
      if (want[key] && !section.shown) {
        section.show()
        changed = true
      } else if (!want[key] && section.shown) {
        section.hide()
        changed = true
      }
    }

    // Collision follows visibility — the player never collides with
    // unloaded geometry.
    if (changed) {
      const next = [...coreBoxes]
      for (const key of sectionKeys) {
        if (sections[key].shown) next.push(...sectionBoxes[key])
      }
      masterBoxes.length = 0
      masterBoxes.push(...next)
      // NO shadow re-bake here: visibility flips do not move any caster (the
      // room's casters were always in the lamp's map), and the cube re-bake
      // is the most expensive frame in the scene — requesting it at the door
      // trigger was a guaranteed stall exactly when the player opens the door.
    }
  }

  return { updateSections }
}
