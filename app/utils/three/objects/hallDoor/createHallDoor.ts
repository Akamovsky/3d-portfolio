import * as THREE from 'three'
import { environmentConfig } from '~/config/three/environment.config'
import { windowItems, windowsLayoutConfig } from '~~/content/windows'
import {
  computeWindowLayout,
  DOOR_BAND_THICKNESS,
  DOOR_HEIGHT,
  DOOR_WIDTH
} from '~/utils/three/layout/windowLayout'
import { playRollerShutter } from '~/utils/audio/sfx'
import { createDoorKit } from './doorKit'
import { createDoorFrame } from './frame'
import { createSlidingPanels } from './panels'
import { createDoorSensors } from './sensors'

export interface HallDoorRig {
  group: THREE.Group
  update: (playerX: number, playerZ: number, dt: number) => void
  /** True while the panels are sliding (drives the room shadow re-bake). */
  readonly swingAnimating: boolean
  /** True while the sensor's target state is OPEN (motion may not have finished). */
  readonly openTarget: boolean
  /** True when the closed panels fully block the doorway. */
  readonly sealed: boolean
  /** Warm-up helper: places the leaves at an open amount without state/audio. */
  setPreviewOpen: (amount: number) => void
  dispose: () => void
}

/**
 * Sensor distance hysteresis (from the doorway band center): opens at
 * OPEN_AT, holds through the dead zone, closes at CLOSE_AT — without it
 * a player idling at the boundary would flap the target every frame,
 * re-baking the room lamp's cube shadow per frame.
 */
const OPEN_AT = 1.5
const CLOSE_AT = 2.1
/** Uniform slide: full travel at constant velocity in this many seconds. */
const SLIDE_DURATION = 0.9
/** Sensor cone half-width beyond the opening edges. */
const SENSOR_MARGIN = 1.1

/**
 * Far-end sensor sliding door — four-section telescopic unit that fits the
 * corridor's full end wall (DOOR_WIDTH = clear corridor width; the band
 * jambs wall off the rest of the wider bright-room entrance).
 *
 *   [ fixed north ][ moving north | moving south ][ fixed south ]
 *
 * The two outer sections are fixed smoked-glass lights set in the frame on
 * the room-side plane. The two centre leaves ride a corridor-side track and
 * slide apart at constant velocity, passing in front of (and covering) the
 * fixed lights when open. The centre leaves meet flush with matching stiles
 * when closed — no gap, no overlap. Smoked glass is a real glossy tinted
 * glass material (clearcoat + reflection environment), not a flat black slab.
 * A ceiling sensor on each face triggers the slide from either side. Closed
 * leaves cast shadows: they are the room lamp's light seal.
 *
 * Parts: `doorKit.ts` materials/reflection env + mesh helpers, `frame.ts`
 * outer frame + fixed glass, `panels.ts` sliding leaves, `sensors.ts` pods.
 */
export function createHallDoor(): HallDoorRig {
  const layout = computeWindowLayout(windowItems, windowsLayoutConfig)
  const group = new THREE.Group()
  group.name = 'hall-door'

  const doorCenterZ = layout.northWallFaceZ + environmentConfig.room.width / 2
  const bandCenterX = layout.westEndX - DOOR_BAND_THICKNESS / 2
  const halfW = DOOR_WIDTH / 2

  const kit = createDoorKit()
  const frame = new THREE.Group()
  frame.name = 'door-frame'
  group.add(frame)

  const mullionZ = createDoorFrame(kit, frame, bandCenterX, doorCenterZ, halfW, DOOR_HEIGHT, DOOR_WIDTH)
  const { northPanel, southPanel, travel } = createSlidingPanels(
    kit,
    group,
    bandCenterX,
    doorCenterZ,
    halfW,
    DOOR_HEIGHT,
    DOOR_WIDTH,
    mullionZ
  )
  createDoorSensors(kit, frame, bandCenterX, doorCenterZ, DOOR_HEIGHT)

  let lastTarget: number | null = null
  let openTargetState = false
  let open01 = 0

  function update(playerX: number, playerZ: number, dt: number): void {
    // Sensor cone: near the band plane AND across the entrance width —
    // approaching from either side triggers; the X dead zone holds state.
    const distX = Math.abs(playerX - bandCenterX)
    const withinCone = Math.abs(playerZ - doorCenterZ) <= halfW + SENSOR_MARGIN
    if (withinCone && distX <= OPEN_AT) openTargetState = true
    else if (!withinCone || distX >= CLOSE_AT) openTargetState = false

    const target = openTargetState ? 1 : 0
    if (target !== lastTarget) {
      if (lastTarget !== null) playRollerShutter(target === 1)
      lastTarget = target
    }

    // Uniform velocity — same speed across the whole travel (no easing tail).
    const step = dt / SLIDE_DURATION
    if (open01 < target) open01 = Math.min(target, open01 + step)
    else if (open01 > target) open01 = Math.max(target, open01 - step)

    // Centre leaves glide outward in front of the fixed lights.
    northPanel.group.position.z = northPanel.closedZ - travel * open01
    southPanel.group.position.z = southPanel.closedZ + travel * open01

    // Tiny underside LED brightens while triggered (emissive only).
    kit.mats.ledMat.emissiveIntensity = openTargetState ? 0.9 : 0.45
  }

  function setPreviewOpen(amount: number): void {
    const t = Math.min(1, Math.max(0, amount))
    northPanel.group.position.z = northPanel.closedZ - travel * t
    southPanel.group.position.z = southPanel.closedZ + travel * t
  }

  return {
    group,
    update,
    setPreviewOpen,
    get swingAnimating(): boolean {
      return open01 > 0.001 && open01 < 0.999
    },
    get openTarget(): boolean {
      return openTargetState
    },
    get sealed(): boolean {
      // Fully slid shut: any wider and the streaming unload shows through.
      return !openTargetState && open01 <= 0.02
    },
    dispose: kit.dispose
  }
}

