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
import { createStarfield, type StarfieldRig } from './createStarfield'
import type { CollisionBox } from '~/utils/three/collision'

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
  dispose: () => void
}

export function createStageEnvironment(camera: THREE.Camera): StageEnvironment {
  const root = new THREE.Group()

  const room = createRoom()
  const desk = createDesk()
  const paper = createPaper(root, camera)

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
  const starfield = createStarfield()

  root.add(
    starfield.group,
    room.group,
    desk.group,
    neon.group,
    neon2.group,
    frames.group,
    windows.group,
    hallDoor.group
  )

  // Static geometry: bake world matrices once and stop per-frame matrix updates.
  // (materials modulate opacity/emissive in animation loop without needing transform recalculation)
  // Objects flagged `userData.dynamic` (e.g. the moving broadcast cart, the
  // door pivot) keep their per-frame transform updates.
  for (const staticGroup of [
    starfield.group,
    room.group,
    desk.group,
    neon.group,
    neon2.group,
    frames.group,
    windows.group,
    hallDoor.group
  ]) {
    staticGroup.updateMatrixWorld(true)
    staticGroup.traverse((obj) => {
      if (obj.userData.dynamic === true) return
      obj.matrixAutoUpdate = false
    })
    staticGroup.matrixAutoUpdate = false
  }

  return {
    root,
    collisionBoxes: [...room.collisionBoxes, ...desk.collisionBoxes],
    room,
    paper,
    neon,
    neon2,
    frames,
    windows,
    hallDoor,
    starfield,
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
