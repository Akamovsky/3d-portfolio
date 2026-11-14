import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { createHallDoor } from '~/utils/three/objects/createHallDoor'
import { createRoom } from '~/utils/three/objects/createRoom'
import { computeWindowLayout, DOOR_HEIGHT, DOOR_WIDTH } from '~/utils/three/objects/windowLayout'
import { windowItems, windowsLayoutConfig } from '~/config/content/windows.config'
import type { CollisionBox } from '~/utils/three/collision'

describe('far-end hall door (opens into the bright room)', () => {
  it('starts closed and stays closed while the player is away', () => {
    const rig = createHallDoor()
    const layout = computeWindowLayout(windowItems, windowsLayoutConfig)
    const pivot = rig.group.children.find(
      (c) => (c as THREE.Object3D).userData.dynamic === true
    ) as THREE.Group
    expect(pivot).toBeDefined()
    expect(pivot.rotation.y).toBe(0)

    // Player stands in the main corridor: the door stays shut.
    for (let i = 0; i < 120; i++) rig.update(2, i * 0.016)
    expect(pivot.rotation.y).toBeCloseTo(0, 3)
    void layout
    rig.dispose()
  })

  it('swings open on approach — panel folds west, into the bright room', () => {
    const rig = createHallDoor()
    const layout = computeWindowLayout(windowItems, windowsLayoutConfig)
    const pivot = rig.group.children.find(
      (c) => (c as THREE.Object3D).userData.dynamic === true
    ) as THREE.Group
    const slab = pivot.children[0] as THREE.Mesh

    // The slab spans the opening's FULL width — flush with the jambs, so no
    // see-through gap can open between panel and frame.
    const size = (slab.geometry as THREE.BoxGeometry).parameters.depth
    expect(size).toBeCloseTo(DOOR_WIDTH, 5)
    // Light containment: the closed door must shadow-block the room lamp.
    expect(slab.castShadow).toBe(true)

    rig.group.updateMatrixWorld(true)
    // Player walks up to the door from the hallway: inside the trigger radius.
    const approachX = layout.westEndX + 0.6
    for (let i = 0; i < 240; i++) rig.update(approachX, i * 0.016) // ~4s at the door
    // Swings to EXACTLY 90° — no further, or the slab would clip the jamb.
    expect(pivot.rotation.y).toBeCloseTo(-Math.PI / 2, 3)

    // The open panel must sit west of the wall plane (inside the room).
    const world = new THREE.Vector3()
    slab.getWorldPosition(world)
    expect(world.x).toBeLessThan(layout.westEndX - 0.2)
    rig.dispose()
  })

  it('opens from inside the room too, when the player approaches the door', () => {
    const rig = createHallDoor()
    const layout = computeWindowLayout(windowItems, windowsLayoutConfig)
    const pivot = rig.group.children.find(
      (c) => (c as THREE.Object3D).userData.dynamic === true
    ) as THREE.Group

    // Player inside the room, walking up to the door from the room side.
    const insideApproachX = layout.westEndX - 0.9
    for (let i = 0; i < 240; i++) rig.update(insideApproachX, i * 0.016)
    expect(pivot.rotation.y).toBeCloseTo(-Math.PI / 2, 3)
    rig.dispose()
  })

  it('holds state inside the dead zone — no per-frame flapping at the boundary', () => {
    const rig = createHallDoor()
    const layout = computeWindowLayout(windowItems, windowsLayoutConfig)

    // Open the door, then idle INSIDE the dead zone (between OPEN_AT 1.5 and
    // CLOSE_AT 2.0): the open target must hold — a boundary flicker would
    // re-bake the room lamp cube shadow every frame (FPS plummet).
    const openX = layout.westEndX + 0.5
    for (let i = 0; i < 120; i++) rig.update(openX, i * 0.016)
    expect(rig.openTarget).toBe(true)
    const idleX = layout.westEndX + 1.75 // dead zone
    for (let i = 0; i < 300; i++) rig.update(idleX, i * 0.016)
    expect(rig.openTarget).toBe(true)
    expect(rig.swingAnimating).toBe(false)

    // From the closed side, idling in the dead zone must keep it shut too.
    const rig2 = createHallDoor()
    for (let i = 0; i < 300; i++) rig2.update(idleX, i * 0.016)
    expect(rig2.openTarget).toBe(false)
    expect(rig2.swingAnimating).toBe(false)
    rig.dispose()
    rig2.dispose()
  })

  it('closes behind the player once they are clear of its arc', () => {
    const rig = createHallDoor()
    const layout = computeWindowLayout(windowItems, windowsLayoutConfig)
    const pivot = rig.group.children.find(
      (c) => (c as THREE.Object3D).userData.dynamic === true
    ) as THREE.Group

    // Open while approaching…
    const approachX = layout.westEndX + 0.6
    for (let i = 0; i < 180; i++) rig.update(approachX, i * 0.016)
    expect(pivot.rotation.y).toBeLessThan(-0.5)
    // …then step through and keep walking: past the trigger radius, the door
    // swings shut behind.
    const insideX = layout.westEndX - 2.5
    for (let i = 0; i < 240; i++) rig.update(insideX, i * 0.016)
    expect(pivot.rotation.y).toBeCloseTo(0, 3)
    rig.dispose()
  })

  it('swings shut again when the player walks away', () => {
    const rig = createHallDoor()
    const layout = computeWindowLayout(windowItems, windowsLayoutConfig)
    const pivot = rig.group.children.find(
      (c) => (c as THREE.Object3D).userData.dynamic === true
    ) as THREE.Group

    // Approach (opens)…
    for (let i = 0; i < 120; i++) rig.update(layout.westEndX + 0.6, i * 0.016)
    // …then walk back out into the gallery: the door swings shut again.
    for (let i = 0; i < 240; i++) rig.update(2, i * 0.016)
    expect(pivot.rotation.y).toBeCloseTo(0, 3)
    rig.dispose()
  })
})

describe('bright room beyond the far doorway', () => {
  it('exists behind the west end wall with its own bright shell', () => {
    const layout = computeWindowLayout(windowItems, windowsLayoutConfig)
    const room = createRoom()
    const floor = room.group.getObjectByName('bright-room-floor') as THREE.Mesh
    const ceiling = room.group.getObjectByName('bright-room-ceiling') as THREE.Mesh
    expect(floor).toBeDefined()
    expect(ceiling).toBeDefined()

    // Floor spans the room's depth, west of the end wall.
    const box = new THREE.Box3().setFromObject(floor)
    expect(box.min.x).toBeLessThan(layout.westEndX - 0.2)
    // The ceiling carries the emissive light panel just beneath it.
    const panel = room.group.children.find(
      (c) => (c as THREE.Mesh).isMesh && (c as THREE.Mesh).position.y > 3.0 && (c as THREE.Mesh).position.y < 3.2
    ) as THREE.Mesh
    expect(panel).toBeDefined()
  })

  it('light rides the door: on while open/swinging, off behind the sealed leaf', () => {
    const layout = computeWindowLayout(windowItems, windowsLayoutConfig)
    const room = createRoom()
    const lamps = room.group.children.filter((c) => (c as THREE.PointLight).isPointLight) as THREE.PointLight[]
    expect(lamps).toHaveLength(1)
    const lamp = lamps[0]
    // Vintage incandescent tone (matches the flashlight/fixture family).
    expect(lamp.color.getHex()).toBe(0xffd9a3)
    // The shadow map is the light containment — without it the lamp bleeds
    // through every wall edge into the hallway.
    expect(lamp.castShadow).toBe(true)

    // Outside the room with the door SEALED: lamp off.
    const outsideX = layout.westEndX + 1
    for (let i = 0; i < 240; i++) room.update(outsideX, i * 0.016, true)
    expect(lamp.intensity).toBe(0)

    // Door open (or mid-swing) with the player still outside: the lamp fades
    // up IN SYNC with the swing — the room reads as lit through the doorway.
    for (let i = 0; i < 240; i++) room.update(outsideX, i * 0.016, false)
    expect(lamp.intensity).toBeGreaterThanOrEqual(40)

    // The leaf seals with the player outside: fades back down behind it.
    for (let i = 0; i < 240; i++) room.update(outsideX, i * 0.016, true)
    expect(lamp.intensity).toBe(0)

    // Player entered (0.4m+ inside): lamp floods the room regardless of door.
    const insideX = layout.westEndX - 0.6
    for (let i = 0; i < 300; i++) room.update(insideX, i * 0.016, false)
    expect(lamp.intensity).toBeGreaterThanOrEqual(40)
    room.update(layout.westEndX + 1, 0, true)
  })

  it('room shell shares the hallway textures (wall + floor)', () => {
    const room = createRoom()
    const floor = room.group.getObjectByName('bright-room-floor') as THREE.Mesh
    const floorMat = floor.material as THREE.MeshStandardMaterial
    expect(floorMat.map).not.toBeNull() // ground.jpeg like the hallways

    // A room wall west of the end wall carries the hallway wallpaper.
    const shell = room.group.getObjectByName('bright-room-shell') as THREE.Group
    const roomWall = shell.children.find(
      (c) =>
        (c as THREE.Mesh).isMesh &&
        (c as THREE.Mesh).material instanceof THREE.MeshStandardMaterial &&
        ((c as THREE.Mesh).material as THREE.MeshStandardMaterial).map !== null &&
        (c as THREE.Mesh).position.x < -22 &&
        (c as THREE.Mesh).position.y > 1.5
    ) as THREE.Mesh
    expect(roomWall).toBeDefined()
    expect((roomWall.material as THREE.MeshStandardMaterial).map).not.toBeNull()
  })

  it('seals the room with collision but leaves the doorway walkable', () => {
    const layout = computeWindowLayout(windowItems, windowsLayoutConfig)
    const room = createRoom()
    const boxes = room.collisionBoxes as CollisionBox[]
    const doorX = layout.westEndX // mid-wall band point
    const doorZ = layout.northWallFaceZ + 2 // hall2 width center = north face + 2m

    // No collision box covers the doorway center point in the wall band.
    const blocked = boxes.some(
      (b) => doorX >= b.minX && doorX <= b.maxX && doorZ >= b.minZ && doorZ <= b.maxZ
    )
    expect(blocked).toBe(false)

    // But the room's outer walls DO block (a point inside the room's west wall).
    const roomWestWallX = layout.westEndX - 0.2 - 7 - 0.1 // inside the room's 7m-deep west wall
    const westWallBlocked = boxes.some(
      (b) =>
        roomWestWallX >= b.minX &&
        roomWestWallX <= b.maxX &&
        doorZ >= b.minZ &&
        doorZ <= b.maxZ
    )
    expect(westWallBlocked).toBe(true)
  })

  it('door opening matches the shared layout constants', () => {
    expect(DOOR_WIDTH).toBeGreaterThan(0.8)
    expect(DOOR_HEIGHT).toBeGreaterThan(1.9)
    expect(DOOR_HEIGHT).toBeLessThan(2.5)
  })
})
