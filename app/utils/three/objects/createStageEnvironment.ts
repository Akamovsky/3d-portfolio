import * as THREE from 'three'
import { environmentConfig } from '~/config/three/environment.config'
import { setArrow1On, setArrow2On } from '~/stores/neonState'
import { createRoom } from './createRoom'
import { clearTextureCache } from './createRoom'
import { createDesk } from './createDesk'
import { createPaper, type PaperObject } from './createPaper'
import { createNeon, type NeonRig } from './createNeon'
import { createPictureFrames, type PictureFramesRig } from './createPictureFrames'
import { createWindowSeries, type WindowSeriesRig } from './createWindows'
import { createHallDoor, type HallDoorRig } from './createHallDoor'
import { createRoomBoxes, type RoomBoxesRig } from './createRoomBoxes'
import { createSocialSigns, type SocialSignsRig } from './createSocialSigns'
import { createStarfield, type StarfieldRig } from './createStarfield'
import type { CollisionBox } from '~/utils/three/collision'

/** A streaming section: hideable/disposable GPU content + its collision. */
interface StageSection {
  group: THREE.Group
  /** True while the section's meshes are shown (and re-uploaded). */
  shown: boolean
  show(): void
  hide(): void
}

interface StageSections {
  /** Desk + paper — occluded by the mouth geometry once deep in hall2. */
  hall1Deep: StageSection
  /** Frame gallery + fluorescent + first arrow — in the junction vista. */
  hall1Vista: StageSection
  /** Window gallery + rail/cart + second arrow + hall2's west architecture. */
  hall2: StageSection
  /** Bright room shell (the lamp itself stays in the core light set). */
  room: StageSection
}

export interface StageEnvironment {
  root: THREE.Group
  collisionBoxes: CollisionBox[]
  room: ReturnType<typeof createRoom>
  paper: PaperObject
  neon: NeonRig
  neon2: NeonRig
  frames: PictureFramesRig
  windows: WindowSeriesRig
  hallDoor: HallDoorRig
  starfield: StarfieldRig
  roomBoxes: RoomBoxesRig
  socialSigns: SocialSignsRig
  sections: StageSections
  /**
   * Streaming driver — hides/disposes sections the player cannot see and
   * re-shows sections they are about to see, mutating collisionBoxes in
   * place so the player's collision world stays in sync. Call per frame.
   */
  updateSections: (playerX: number, paperOnDesk: boolean) => void
  dispose: () => void
}

export function createStageEnvironment(camera: THREE.Camera): StageEnvironment {
  const root = new THREE.Group()

  // -------------------------------------------------------------------------
  // Streaming containers. Created before the paper because the sheet's HOME
  // is the hall1Deep section: returning it re-parents it back into this
  // group (see createPaper), so the streaming system can still hide/show it.
  // -------------------------------------------------------------------------
  const hall1DeepGroup = new THREE.Group()
  hall1DeepGroup.name = 'section-hall1-deep'
  const hall1VistaGroup = new THREE.Group()
  hall1VistaGroup.name = 'section-hall1-vista'
  const hall2Group = new THREE.Group()
  hall2Group.name = 'section-hall2'
  const roomGroup = new THREE.Group()
  roomGroup.name = 'section-room'

  const room = createRoom()
  const desk = createDesk()
  const paper = createPaper(hall1DeepGroup, camera)

  // Arrow 1: guides the player down the main corridor once paper is returned.
  // Transitions to steady 'on' state upon completion of starter flicker.
  const neon = createNeon({
    onActivateComplete: () => setArrow1On()
  })

  // Second arrow placed at the start of the new hallway on the left side,
  // pointing down the path, with an independent randomized noise pattern
  const neon2 = createNeon({
    config: environmentConfig.neon2,
    rotationY: Math.PI / 2,
    noiseSeed: {
      freq1: 15.2,
      freq2: 33.7,
      phase1: 2.14,
      phase2: 4.81,
      glitchChance: 0.08
    },
    onActivateComplete: () => setArrow2On()
  })

  const frames = createPictureFrames()
  const windows = createWindowSeries()
  const hallDoor = createHallDoor()
  const roomBoxes = createRoomBoxes(room.bounds)
  const socialSigns = createSocialSigns(room.bounds)
  const starfield = createStarfield()

  // -------------------------------------------------------------------------
  // Streaming membership. Each container holds the rigs whose GPU content
  // can be unloaded while the player cannot see them. The light rigs stay
  // put — their POINT LIGHTS are re-parented nowhere: hide() flips MESH
  // visibility only, so the per-fragment light count (and the compiled
  // shaders) never change mid-session.
  // -------------------------------------------------------------------------
  root.add(
    starfield.group,
    room.group,
    desk.group,
    neon.group,
    neon2.group,
    frames.group,
    windows.group,
    hallDoor.group,
    hall1DeepGroup,
    hall1VistaGroup,
    hall2Group,
    roomGroup,
    roomBoxes.group,
    socialSigns.group
  )

  // Membership: re-parent the rigs (identity transforms — world poses kept).
  hall1DeepGroup.add(desk.group)
  hall1VistaGroup.add(frames.group, neon.group)
  hall2Group.add(windows.group, neon2.group)
  roomGroup.add(roomBoxes.group, socialSigns.group)
  const hall2West = room.group.getObjectByName('hall2-west')
  const brightRoomShell = room.group.getObjectByName('bright-room-shell')
  if (hall2West) hall2Group.add(hall2West)
  if (brightRoomShell) roomGroup.add(brightRoomShell)
  // Paper: born in hall1DeepGroup (see the createPaper call). While held it
  // follows the camera; update() re-attaches it to that same section on
  // return, so streaming hide/show keeps reaching it. It moves EVERY frame
  // during a pickup/return — flag it dynamic or the stage's static bake
  // freezes its matrix and the animation silently stops working.
  paper.mesh.userData.dynamic = true

  // Collision tags: desk box -> hall1Deep; tagged room boxes -> their sections.
  // The master array IS the player's collision world (builtCollisionWorld
  // holds this reference) — updateSections mutates it in place.
  const sectionBoxes: {
    hall1Deep: CollisionBox[]
    hall1Vista: CollisionBox[]
    hall2: CollisionBox[]
    room: CollisionBox[]
  } = {
    hall1Deep: desk.collisionBoxes.map((b) => ({ ...b, section: 'hall1Deep' })),
    hall1Vista: [],
    hall2: [],
    room: []
  }
  const masterBoxes: CollisionBox[] = [...room.collisionBoxes, ...sectionBoxes.hall1Deep]
  const coreBoxes: CollisionBox[] = []
  for (const box of room.collisionBoxes) {
    if (box.section === 'hall2') sectionBoxes.hall2.push(box)
    else if (box.section === 'room') sectionBoxes.room.push(box)
    else coreBoxes.push(box)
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

  function makeSection(
    group: THREE.Group,
    boxes: CollisionBox[],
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
          // door-approach pay a synchronous GPU re-upload (a measured stall
          // in the frame the doorway opened) — the room is small, so keeping
          // its buffers resident is the better trade.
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

  const sections: StageSections = {
    // The desk + its paper: the player can turn back toward the desk at any
    // moment, and the desk's shadow must be there immediately. Resident
    // buffers remove the dispose/re-upload cycle (and the stall that came
    // with it) — the section is small.
    hall1Deep: makeSection(hall1DeepGroup, sectionBoxes.hall1Deep, { keepResident: true }),
    hall1Vista: makeSection(hall1VistaGroup, sectionBoxes.hall1Vista),
    hall2: makeSection(hall2Group, sectionBoxes.hall2),
    // The room is visible the moment the door swings — the player is already
    // at the threshold. Keep its GPU buffers resident so the reveal is a
    // visibility flip, never a synchronous re-upload in front of the player.
    room: makeSection(roomGroup, sectionBoxes.room, { keepResident: true })
  }

  const SECTION_KEYS = Object.keys(sections) as (keyof StageSections)[]

  // Static bake AFTER sectioning (all containers included).
  for (const staticGroup of [
    starfield.group,
    room.group,
    desk.group,
    neon.group,
    neon2.group,
    frames.group,
    windows.group,
    hallDoor.group,
    hall1DeepGroup,
    hall1VistaGroup,
    hall2Group,
    roomGroup
  ]) {
    staticGroup.updateMatrixWorld(true)
    staticGroup.traverse((obj) => {
      if (obj.userData.dynamic === true) return
      obj.matrixAutoUpdate = false
    })
    staticGroup.matrixAutoUpdate = false
  }

  // -------------------------------------------------------------------------
  // Streaming triggers — every hide/show happens strictly behind occlusion:
  // - hall1Deep (desk/paper): occluded by the mouth geometry from x < -8;
  //   never while the paper is being carried.
  // - hall1Vista + hall2: only inside the sealed room (door shut) — through
  //   the open doorway both are in the player's view.
  // - room: only out in the gallery with the door shut.
  // - reload triggers fire at the door-open swing start (synchronous re-upload
  //   completes while the gap is still zero) and well before re-entering.
  // -------------------------------------------------------------------------
  const HALL1_DEEP_HIDE_X = -8 // desk occluded from here west
  const activeBoxes = [...coreBoxes]
  function updateSections(playerX: number, paperOnDesk: boolean): void {
    const inRoom = playerX < room.roomEnterX
    const doorOpening = hallDoor.openTarget
    const sealed = hallDoor.sealed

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
    for (const key of SECTION_KEYS) {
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
      for (const key of SECTION_KEYS) {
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

  return {
    root,
    collisionBoxes: masterBoxes,
    room,
    paper,
    neon,
    neon2,
    frames,
    windows,
    hallDoor,
    starfield,
    roomBoxes,
    socialSigns,
    sections,
    updateSections,
    dispose() {
      desk.dispose()
      neon.dispose()
      neon2.dispose()
      frames.dispose()
      windows.dispose()
      hallDoor.dispose()
      starfield.dispose()
      paper.dispose?.()
      root.traverse((obj) => {
        const mesh = obj as THREE.Mesh
        if (mesh.isMesh) {
          mesh.geometry.dispose()
          const material = mesh.material as THREE.Material | THREE.Material[]
          if (Array.isArray(material)) {
            for (const m of material) m.dispose()
          } else {
            material.dispose()
          }
        }
      })
      // Textures were just disposed above; drop the module-level cache so a
      // remount reloads them instead of reusing disposed handles.
      clearTextureCache()
    }
  }
}
