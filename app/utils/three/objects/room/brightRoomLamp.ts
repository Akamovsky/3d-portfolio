import * as THREE from 'three'
import { playElectricalCrackle } from '~/utils/audio/sfx'

/**
 * Bright archive-room ceiling lamp + glowing panel. The light gate rides the
 * sliding door (on through the doorway when open/swinging, fading down before
 * the leaf seals) and adds a subtle random-walk flicker with occasional
 * electrical crackle while lit.
 */
export function createBrightRoomLamp(params: {
  roomXMid: number
  roomZMid: number
  roomEastFaceX: number
  ceilingHeight: number
}): {
  panel: THREE.Mesh
  roomLamp: THREE.PointLight
  update: (playerX: number, dt: number, doorSealed: boolean) => void
  enterX: number
  requestShadowUpdate: () => void
} {
  const { roomXMid, roomZMid, roomEastFaceX, ceilingHeight } = params
  // Emissive ceiling panel (gentle bloom source, matched to the warm bulb
  // family) + one shadow-casting ceiling flood. Exactly one point light: the
  // per-fragment light budget is deliberate (see light-budget.test).
  const panelMat = new THREE.MeshStandardMaterial({
    color: 0xfff1dd,
    emissive: 0xffd9a3,
    emissiveIntensity: 0 // fades up with the lamp once the player enters
  })
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.2), panelMat)
  panel.rotation.x = Math.PI / 2 // face down
  panel.position.set(roomXMid, ceilingHeight - 0.02, roomZMid)

  const roomLamp = new THREE.PointLight(0xffc98a, 0, 14, 2)
  roomLamp.position.set(roomXMid, ceilingHeight - 0.35, roomZMid)
  // The shadow map IS the light containment: it stops the lamp at the room's
  // walls so no light leaks into the hallway through edges or corners.
  roomLamp.castShadow = true
  roomLamp.shadow.mapSize.set(512, 512)
  roomLamp.shadow.camera.near = 0.3
  // far 8, not 14: the room's far corner sits ~5.4m from the lamp, so every
  // wall/leaf/crate that must cast for containment is inside 8m. The old 14
  // pulled ~6m of corridor geometry BEHIND the doorway wall into all six cube
  // passes — pure waste on every re-bake (the door-approach FPS drop).
  roomLamp.shadow.camera.far = 8
  roomLamp.shadow.normalBias = 0.02
  roomLamp.shadow.bias = -0.0002
  roomLamp.shadow.camera.updateProjectionMatrix()
  // PERF: a point-light shadow is a CUBE map — re-rendering it every frame
  // costs six depth passes of everything in range, from anywhere in the map.
  // The lamp is static and its only moving caster is the door leaf, so the
  // shadow bakes ONCE and re-bakes on demand (requestShadowUpdate, driven by
  // the door swing).
  roomLamp.shadow.autoUpdate = false
  roomLamp.shadow.needsUpdate = true

  const ROOM_LAMP_INTENSITY = 34
  const PANEL_EMISSIVE = 1.5
  const ENTER_X = roomEastFaceX - 0.4 // "entered" = 0.4m inside the doorway face
  let lit01 = 0
  // Aging-fixture flicker state: a smoothed random walk (mostly steady,
  // occasional dips), applied on top of the door gate below.
  let flicker = 1
  let flickerTarget = 1
  let flickerTimer = 0
  function updateLights(playerX: number, dt: number, doorSealed: boolean): void {
    // The light RIDES THE DOOR: on while the leaf is open or swinging (the
    // room reads as lit through the doorway from either side), fading down
    // in lockstep with the closing swing and staying off behind the sealed
    // leaf. The player standing inside keeps it on regardless.
    const target = playerX < ENTER_X || !doorSealed ? 1 : 0
    // Fade rate matches the door swing (4.5) on the way UP, so light and leaf
    // stay in lockstep at the doorway. On the way DOWN it must be FASTER: the
    // sealed leaf still leaves a 2 cm sliver, and the old swing-rate tail kept
    // a wash of lamp light leaking into the dark corridor for ~1 s after the
    // door visibly shut — the "door closes but everything stays lit" artefact.
    const rate = target === 0 ? 16 : 4.5
    lit01 = THREE.MathUtils.damp(lit01, target, rate, dt)
    if (target === 0 && lit01 < 0.02) lit01 = 0
    if (Math.abs(lit01 - target) < 0.001) lit01 = target
    // Random flicker atop the gate: mostly steady warm light with
    // occasional dips; a dip usually crackles electrically. Only while
    // lit — a sealed dark room stays dark and silent.
    flickerTimer -= dt
    if (flickerTimer <= 0) {
      flickerTimer = 0.06 + Math.random() * 0.14
      const dip = Math.random() < 0.14
      flickerTarget = dip ? 0.5 + Math.random() * 0.3 : 0.93 + Math.random() * 0.07
      if (dip && lit01 > 0.5 && Math.random() < 0.6) playElectricalCrackle()
    }
    flicker = THREE.MathUtils.damp(flicker, flickerTarget, 16, dt)
    roomLamp.intensity = ROOM_LAMP_INTENSITY * lit01 * flicker
    panelMat.emissiveIntensity = PANEL_EMISSIVE * lit01 * flicker
  }

  return {
    panel,
    roomLamp,
    update: updateLights,
    enterX: ENTER_X,
    requestShadowUpdate: () => {
      roomLamp.shadow.needsUpdate = true
    }
  }
}
