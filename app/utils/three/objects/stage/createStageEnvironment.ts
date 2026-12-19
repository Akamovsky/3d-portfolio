import * as THREE from 'three'
import { environmentConfig } from '~/config/three/environment.config'
import { setArrow1On, setArrow2On } from '~/stores/neonState'
import { createRoom } from '../room/createRoom'
import { clearTextureCache } from '../room/createRoom'
import { waitForCachedTextures } from '../room/textures'
import { createDesk } from '../props/createDesk'
import { createPaper, type PaperObject } from '../props/createPaper'
import { createNeon, type NeonRig } from '../props/createNeon'
import { createPictureFrames, type PictureFramesRig } from '../props/createPictureFrames'
import { createWindowSeries, type WindowSeriesRig } from '../windows/createWindows'
import { createHallDoor, type HallDoorRig } from '../hallDoor/createHallDoor'
import { createRoomBoxes, type RoomBoxesRig } from '../props/createRoomBoxes'
import { createSocialSigns, type SocialSignsRig } from '../props/createSocialSigns'
import { createStarfield, type StarfieldRig } from '../props/createStarfield'
import type { CollisionBox } from '~/utils/three/collision'
import {
  createSectionContainers,
  createStageSection,
  bakeStageStaticMatrices,
  createSectionStreaming,
  type StageSections
} from './stageStreaming'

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
   * Resolves when the desk GLB, About portrait images and cached room
   * textures have all loaded (or fallen back) — the initial loading screen
   * waits on this so models/textures never pop in late.
   */
  ready: Promise<void>
  /**
   * Streaming driver — hides sections the player cannot see and re-shows
   * those they are about to see (visibility-only), mutating collisionBoxes in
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
  const { hall1DeepGroup, hall1VistaGroup, hall2Group, roomGroup } = createSectionContainers()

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
  // Streaming membership. Each container holds the rigs whose meshes can be
  // hidden from the render list while the player cannot see them. The light rigs stay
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

  const sections: StageSections = {
    // Visibility-only culling: all four sections keep their uploaded GPU
    // buffers resident (uploaded once during the load warm-up) so no doorway
    // or gallery transition pays a synchronous re-upload stall.
    hall1Deep: createStageSection(hall1DeepGroup),
    hall1Vista: createStageSection(hall1VistaGroup),
    hall2: createStageSection(hall2Group),
    room: createStageSection(roomGroup)
  }

  bakeStageStaticMatrices([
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
  ])

  // Streaming triggers — every hide/show happens strictly behind occlusion:
  // - hall1Deep (desk/paper): occluded by the mouth geometry from x < -8;
  //   never while the paper is being carried.
  // - hall1Vista + hall2: only inside the sealed room (door shut) — through
  //   the open doorway both are in the player's view.
  // - room: only out in the gallery with the door shut.
  const ready = Promise.all([desk.ready, paper.ready]).then(() => waitForCachedTextures())

  const { updateSections } = createSectionStreaming({
    sections,
    sectionBoxes,
    coreBoxes,
    masterBoxes,
    getRoomEnterX: () => room.roomEnterX,
    getDoorOpening: () => hallDoor.openTarget,
    getDoorSealed: () => hallDoor.sealed
  })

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
    ready,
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
