import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { createHallDoor } from '~/utils/three/objects/hallDoor/createHallDoor'
import { createRoom } from '~/utils/three/objects/room/createRoom'
import { computeWindowLayout, DOOR_HEIGHT, DOOR_WIDTH } from '~/utils/three/layout/windowLayout'
import { windowItems, windowsLayoutConfig } from '~~/content/windows'
import { environmentConfig } from '~/config/three/environment.config'
import type { CollisionBox } from '~/utils/three/collision'

function doorCenterZ(): number {
  const layout = computeWindowLayout(windowItems, windowsLayoutConfig)
  return layout.northWallFaceZ + 2 // hall2 width center = north face + 2m
}

function panels(rig: ReturnType<typeof createHallDoor>) {
  const north = rig.group.getObjectByName('roller-panel-north') as THREE.Group
  const south = rig.group.getObjectByName('roller-panel-south') as THREE.Group
  return { north, south }
}

function bottomRailWorldY(panel: THREE.Group): number {
  const rail = panel.getObjectByName('panel-bottom-rail') as THREE.Mesh
  const world = new THREE.Vector3()
  rail.getWorldPosition(world)
  return world.y
}

function runDoor(
  rig: ReturnType<typeof createHallDoor>,
  playerX: number,
  playerZ: number,
  frames: number
): void {
  for (let i = 0; i < frames; i++) rig.update(playerX, playerZ, 0.016)
}

describe('sensor sliding door (opens into the bright room)', () => {
  it('starts closed and sealed while the player is away', () => {
    const rig = createHallDoor()
    const { north, south } = panels(rig)
    expect(north).toBeDefined()
    expect(south).toBeDefined()

    runDoor(rig, 2, doorCenterZ(), 120)
    expect(rig.openTarget).toBe(false)
    expect(rig.sealed).toBe(true)
    // Panels meet at the center: north panel sits north of center.
    expect(north.position.z).toBeLessThan(doorCenterZ())
    expect(south.position.z).toBeGreaterThan(doorCenterZ())
    rig.dispose()
  })

  it('has four sections: two fixed outer lights + two sliding centre leaves on a corridor-side track', () => {
    const rig = createHallDoor()
    const northFixed = rig.group.getObjectByName('fixed-glass-north') as THREE.Mesh
    const southFixed = rig.group.getObjectByName('fixed-glass-south') as THREE.Mesh
    const { north, south } = panels(rig)
    expect(northFixed).toBeDefined()
    expect(southFixed).toBeDefined()
    expect(north).toBeDefined()
    expect(south).toBeDefined()

    // Moving leaves ride closer to the corridor (+x) than the fixed lights.
    rig.group.updateMatrixWorld(true)
    const slidingX = new THREE.Vector3()
    north.getWorldPosition(slidingX)
    const fixedX = new THREE.Vector3()
    northFixed.getWorldPosition(fixedX)
    expect(slidingX.x).toBeGreaterThan(fixedX.x)
    // Both fixed lights carry an opaque backing (no streaming void visible).
    expect(rig.group.getObjectByName('fixed-glass-backing-north')).toBeDefined()
    expect(rig.group.getObjectByName('fixed-glass-backing-south')).toBeDefined()
    rig.dispose()
  })

  it('slides apart at a uniform velocity on sensor approach from the corridor', () => {
    const rig = createHallDoor()
    const layout = computeWindowLayout(windowItems, windowsLayoutConfig)
    const { north, south } = panels(rig)
    const northClosedZ = north.position.z
    const southClosedZ = south.position.z
    const corridorX = layout.westEndX + 0.8

    // Equal time slices → equal displacement (constant speed, linear).
    rig.update(corridorX, doorCenterZ(), 0.016)
    const a0 = north.position.z
    for (let i = 0; i < 10; i++) rig.update(corridorX, doorCenterZ(), 0.016)
    const a1 = north.position.z
    for (let i = 0; i < 10; i++) rig.update(corridorX, doorCenterZ(), 0.016)
    const a2 = north.position.z
    expect(a1 - a2).toBeCloseTo(a0 - a1, 5)

    runDoor(rig, corridorX, doorCenterZ(), 240)
    expect(rig.openTarget).toBe(true)
    expect(rig.sealed).toBe(false)
    // Both leaves slid outward one panel width — now covering the fixed
    // outer lights, clear of the centre opening.
    const northGlass = north.getObjectByName('panel-glass') as THREE.Mesh
    const southGlass = south.getObjectByName('panel-glass') as THREE.Mesh
    rig.group.updateMatrixWorld(true)
    const nw = new THREE.Vector3()
    northGlass.getWorldPosition(nw)
    const sw = new THREE.Vector3()
    southGlass.getWorldPosition(sw)
    expect(nw.z).toBeLessThan(doorCenterZ() - DOOR_WIDTH / 2 + 0.6)
    expect(sw.z).toBeGreaterThan(doorCenterZ() + DOOR_WIDTH / 2 - 0.6)
    expect(north.position.z).toBeLessThan(northClosedZ - 0.8)
    expect(south.position.z).toBeGreaterThan(southClosedZ + 0.8)
    // Sliding keeps the bottom rails on the floor.
    expect(bottomRailWorldY(north)).toBeLessThan(0.3)
    expect(bottomRailWorldY(south)).toBeLessThan(0.3)
    rig.dispose()
  })

  it('opens from inside the room too, when the player approaches the door', () => {
    const rig = createHallDoor()
    const layout = computeWindowLayout(windowItems, windowsLayoutConfig)

    runDoor(rig, layout.westEndX - 0.9, doorCenterZ(), 240)
    expect(rig.openTarget).toBe(true)
    rig.dispose()
  })

  it('stays shut outside the sensor cone even when close in X', () => {
    const rig = createHallDoor()
    const layout = computeWindowLayout(windowItems, windowsLayoutConfig)

    runDoor(rig, layout.westEndX + 0.5, doorCenterZ() + 4.6, 120)
    expect(rig.openTarget).toBe(false)
    expect(rig.sealed).toBe(true)
    rig.dispose()
  })

  it('holds state inside the dead zone — no per-frame flapping at the boundary', () => {
    const rig = createHallDoor()
    const layout = computeWindowLayout(windowItems, windowsLayoutConfig)

    runDoor(rig, layout.westEndX + 0.8, doorCenterZ(), 120)
    expect(rig.openTarget).toBe(true)
    // Idle inside the X dead zone (OPEN_AT 1.5 < dist < CLOSE_AT 2.1).
    runDoor(rig, layout.westEndX + 1.85, doorCenterZ(), 300)
    expect(rig.openTarget).toBe(true)
    expect(rig.swingAnimating).toBe(false)

    const rig2 = createHallDoor()
    runDoor(rig2, layout.westEndX + 1.85, doorCenterZ(), 300)
    expect(rig2.openTarget).toBe(false)
    expect(rig2.swingAnimating).toBe(false)
    rig.dispose()
    rig2.dispose()
  })

  it('slides shut again once the player leaves the sensor cone', () => {
    const rig = createHallDoor()
    const layout = computeWindowLayout(windowItems, windowsLayoutConfig)
    const { north } = panels(rig)
    const northClosedZ = north.position.z

    runDoor(rig, layout.westEndX + 0.8, doorCenterZ(), 180)
    expect(rig.openTarget).toBe(true)

    runDoor(rig, layout.westEndX - 2.5, doorCenterZ() + 3.2, 240)
    expect(rig.sealed).toBe(true)
    expect(north.position.z).toBeCloseTo(northClosedZ, 3)
    rig.dispose()
  })

  it('sensor is a clean layered unit with one tiny underside LED, plain smoked glass, no traffic lamps', () => {
    const rig = createHallDoor()
    const leds: THREE.Mesh[] = []
    const domes: THREE.Object3D[] = []
    const lamps: THREE.Object3D[] = []
    rig.group.traverse((obj) => {
      if (obj.name === 'door-sensor-led') leds.push(obj as THREE.Mesh)
      if (obj.name === 'door-sensor-dome') domes.push(obj)
      if (obj.name === 'door-lamp-red' || obj.name === 'door-lamp-green') lamps.push(obj)
    })
    // One tiny LED per face, hanging under the sensor body — no dome, no lamps.
    expect(leds.length).toBeGreaterThanOrEqual(2)
    expect(domes).toHaveLength(0)
    expect(lamps).toHaveLength(0)
    rig.group.updateMatrixWorld(true)
    for (const led of leds) {
      const world = new THREE.Vector3()
      led.getWorldPosition(world)
      expect(world.y).toBeLessThan(DOOR_HEIGHT + 0.16)
    }

    // Glass is real smoked glass: dark glossy tinted (transparent + env
    // reflection), no pattern map, no flat opaque black slab. Standard PBR
    // with a glossy env reflection replaces the pricier clearcoat physical
    // material while preserving the same smoked-glass read.
    const { north } = panels(rig)
    const glass = north.getObjectByName('panel-glass') as THREE.Mesh
    const mat = glass.material as THREE.MeshStandardMaterial
    expect(mat.transparent).toBe(true)
    expect(mat.opacity).toBeGreaterThan(0.7)
    expect(mat.opacity).toBeLessThan(0.95)
    expect(mat.map).toBeNull()
    expect(mat.roughness).toBeLessThan(0.15)
    expect(mat.envMap).not.toBeNull()
    // Opaque smoked backing behind the glass: the unloaded neighbouring
    // section must never show through, while the backing itself stays glossy.
    const backing = north.getObjectByName('panel-glass-backing') as THREE.Mesh
    expect(backing).toBeDefined()
    const backingMat = backing.material as THREE.MeshStandardMaterial
    expect(backingMat.transparent).toBe(false)
    expect(backingMat.roughness).toBeLessThan(0.15)
    expect(backingMat.envMap).not.toBeNull()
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

  it('light rides the door: on while open/sliding, off behind the sealed shutter', () => {
    const layout = computeWindowLayout(windowItems, windowsLayoutConfig)
    const room = createRoom()
    const lamps = room.group.children.filter((c) => (c as THREE.PointLight).isPointLight) as THREE.PointLight[]
    // Two shadow-state lamps (closed-door map + open-door map), only one
    // visible at a time so the per-fragment light count never changes.
    expect(lamps).toHaveLength(2)
    const lamp = room.roomLamp
    const openLamp = room.roomOpenLamp
    expect(lamp).not.toBe(openLamp)
    // Vintage incandescent tone (matches the flashlight/fixture family).
    expect(lamp.color.getHex()).toBe(0xffc98a)
    // The shadow maps are the light containment — without them the lamp
    // bleeds through every wall edge into the hallway.
    expect(lamp.castShadow).toBe(true)
    expect(openLamp.castShadow).toBe(true)

    // Outside the room with the door SEALED: lamp off.
    const outsideX = layout.westEndX + 1
    for (let i = 0; i < 240; i++) room.update(outsideX, i * 0.016, true)
    expect(lamp.intensity).toBe(0)
    // Dark lamp is culled from the fragment light/shadow loop entirely.
    expect(lamp.visible).toBe(false)

    // Door open (or mid-slide) with the player still outside: the lamp fades
    // up IN SYNC with the slide — the room reads as lit through the doorway.
    for (let i = 0; i < 240; i++) room.update(outsideX, i * 0.016, false)
    // Lit vs off is the contract (flicker makes the exact level random).
    expect(lamp.intensity).toBeGreaterThan(10)
    expect(lamp.visible).toBe(true)
    expect(openLamp.visible).toBe(false)

    // While opening (doorOpening=true) the pre-baked OPEN-shadow lamp takes
    // the single light slot so warm light spills through the doorway.
    for (let i = 0; i < 240; i++) room.update(outsideX, i * 0.016, false, true)
    expect(openLamp.intensity).toBeGreaterThan(10)
    expect(openLamp.visible).toBe(true)
    expect(lamp.intensity).toBe(0)
    expect(lamp.visible).toBe(false)

    // Switch back to the closed-shadow lamp for the closing/sealed phase.
    for (let i = 0; i < 240; i++) room.update(outsideX, i * 0.016, false)
    expect(lamp.intensity).toBeGreaterThan(10)
    expect(lamp.visible).toBe(true)
    expect(openLamp.visible).toBe(false)

    // The shutter seals with the player outside: fades back down behind it.
    for (let i = 0; i < 240; i++) room.update(outsideX, i * 0.016, true)
    expect(lamp.intensity).toBe(0)
    // Dark lamp is culled from the fragment light/shadow loop entirely.
    expect(lamp.visible).toBe(false)

    // Player entered (0.4m+ inside): lamp floods the room regardless of door.
    const insideX = layout.westEndX - 0.6
    for (let i = 0; i < 300; i++) room.update(insideX, i * 0.016, false)
    // Lit vs off is the contract (flicker makes the exact level random).
    expect(lamp.intensity).toBeGreaterThan(10)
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
        ((c as THREE.Mesh).material instanceof THREE.MeshStandardMaterial ||
          (c as THREE.Mesh).material instanceof THREE.MeshLambertMaterial) &&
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

  it('door opening fits the corridor end wall exactly', () => {
    expect(DOOR_WIDTH).toBeCloseTo(4.0, 3)
    expect(DOOR_WIDTH).toBeCloseTo(environmentConfig.room.width, 3)
    expect(DOOR_HEIGHT).toBeGreaterThan(1.9)
    expect(DOOR_HEIGHT).toBeLessThan(2.5)
  })
})
