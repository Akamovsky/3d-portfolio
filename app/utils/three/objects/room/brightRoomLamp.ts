import * as THREE from 'three'
import { playElectricalCrackle } from '~/utils/audio/sfx'
import { isLowGraphics } from '~/utils/three/materialQuality'

/**
 * Bright archive-room ceiling lamp + glowing panel. The light gate rides the
 * sliding door (on through the doorway when open/swinging, fading down before
 * the leaf seals) and adds a subtle random-walk flicker with occasional
 * electrical crackle while lit.
 *
 * Two identical PointLights share the single visible light slot:
 * - `roomLamp` uses a cube shadow map pre-baked with the door CLOSED
 *   (light containment behind the sealed leaves);
 * - `roomOpenLamp` uses a cube shadow map pre-baked with the door OPEN
 *   (warm light spilling through the doorway).
 * Only one is visible at a time and the runtime never re-bakes a 6-face cube
 * map — removing the single-frame hitch at the automatic door while keeping
 * both the sealed containment and the open-door spill.
 */
export function createBrightRoomLamp(params: {
  roomXMid: number
  roomZMid: number
  roomEastFaceX: number
  ceilingHeight: number
}): {
  panel: THREE.Mesh
  roomLamp: THREE.PointLight
  roomOpenLamp: THREE.PointLight
  update: (playerX: number, dt: number, doorSealed: boolean, doorOpening?: boolean) => void
  enterX: number
  requestShadowUpdate: () => void
} {
  const { roomXMid, roomZMid, roomEastFaceX, ceilingHeight } = params
  const low = isLowGraphics()

  const panelMat = low
    ? new THREE.MeshLambertMaterial({
        color: 0xfff1dd,
        emissive: 0xffd9a3,
        emissiveIntensity: 0 // fades up with the lamp once the player enters
      })
    : new THREE.MeshStandardMaterial({
        color: 0xfff1dd,
        emissive: 0xffd9a3,
        emissiveIntensity: 0 // fades up with the lamp once the player enters
      })
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.2), panelMat)
  panel.rotation.x = Math.PI / 2 // face down
  panel.position.set(roomXMid, ceilingHeight - 0.02, roomZMid)

  const makeLamp = (name: string): THREE.PointLight => {
    const lamp = new THREE.PointLight(0xffc98a, 0, 14, 2)
    lamp.name = name
    lamp.position.set(roomXMid, ceilingHeight - 0.35, roomZMid)
    // The shadow map IS the light containment: it stops the lamp at the room's
    // walls so no light leaks into the hallway through edges or corners.
    lamp.castShadow = true
    lamp.shadow.mapSize.set(512, 512)
    lamp.shadow.camera.near = 0.3
    // far 8: every wall/leaf/crate that must cast for containment is inside
    // 8m of the ceiling lamp.
    lamp.shadow.camera.far = 8
    lamp.shadow.normalBias = 0.02
    lamp.shadow.bias = -0.0002
    lamp.shadow.camera.updateProjectionMatrix()
    // Baked once during the loading warm-up for each door state; never
    // re-rendered at runtime.
    lamp.shadow.autoUpdate = false
    lamp.shadow.needsUpdate = true
    lamp.visible = false
    return lamp
  }
  const roomLamp = makeLamp('room-lamp-closed-shadow')
  const roomOpenLamp = makeLamp('room-lamp-open-shadow')

  const ROOM_LAMP_INTENSITY = 34
  const PANEL_EMISSIVE = 1.5
  const ENTER_X = roomEastFaceX - 0.4 // "entered" = 0.4m inside the doorway face
  let lit01 = 0
  // Aging-fixture flicker state: a smoothed random walk (mostly steady,
  // occasional dips), applied on top of the door gate below.
  let flicker = 1
  let flickerTarget = 1
  let flickerTimer = 0

  function updateLights(
    playerX: number,
    dt: number,
    doorSealed: boolean,
    doorOpening = false
  ): void {
    // The light RIDES THE DOOR: on while the leaf is open or swinging (the
    // room reads as lit through the doorway from either side), fading down
    // in lockstep with the closing swing and staying off behind the sealed
    // leaf. The player standing inside keeps it on regardless.
    const target = playerX < ENTER_X || !doorSealed ? 1 : 0
    // Fade rate matches the door swing (4.5) on the way UP, so light and leaf
    // stay in lockstep at the doorway. On the way DOWN it is faster so no
    // lamp light leaks through the sealed leaf sliver.
    const rate = target === 0 ? 16 : 4.5
    lit01 = THREE.MathUtils.damp(lit01, target, rate, dt)
    if (target === 0 && lit01 < 0.02) lit01 = 0
    if (Math.abs(lit01 - target) < 0.001) lit01 = target
    // Random flicker atop the gate: mostly steady warm light with
    // occasional dips; a dip usually crackles electrically. Only while lit.
    flickerTimer -= dt
    if (flickerTimer <= 0) {
      flickerTimer = 0.06 + Math.random() * 0.14
      const dip = Math.random() < 0.14
      flickerTarget = dip ? 0.5 + Math.random() * 0.3 : 0.93 + Math.random() * 0.07
      if (dip && lit01 > 0.5 && Math.random() < 0.6) playElectricalCrackle()
    }
    flicker = THREE.MathUtils.damp(flicker, flickerTarget, 16, dt)

    const intensity = ROOM_LAMP_INTENSITY * lit01 * flicker
    // Pick the pre-baked shadow state: open leaves while the door is opening
    // or open, closed leaves while it is sealing/sealed or from outside.
    const active = doorOpening ? roomOpenLamp : roomLamp
    const inactive = doorOpening ? roomLamp : roomOpenLamp
    active.intensity = intensity
    inactive.intensity = 0
    const show = target === 1 || lit01 > 0.001
    active.visible = show
    inactive.visible = false
    panelMat.emissiveIntensity = PANEL_EMISSIVE * lit01 * flicker
  }

  return {
    panel,
    roomLamp,
    roomOpenLamp,
    update: updateLights,
    enterX: ENTER_X,
    requestShadowUpdate: () => {
      // Shadow maps are pre-baked for both door states during the loading
      // warm-up; runtime cube-shadow re-bakes are intentionally disabled to
      // avoid the automatic-door frame hitch.
    }
  }
}
