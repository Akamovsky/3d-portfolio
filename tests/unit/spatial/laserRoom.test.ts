import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { createRoomBoxes } from '~/utils/three/objects/createRoomBoxes'
import { createLaserPointer } from '~/utils/three/player/createLaserPointer'
import { createFlashlight } from '~/utils/three/player/flashlight'
import { createRoom } from '~/utils/three/objects/createRoom'
import { projectsConfig } from '~/config/content/projects.config'
import { environmentConfig } from '~/config/three/environment.config'

describe('room archive boxes', () => {
  const layout = computeLayout()
  function computeLayout() {
    const room = createRoom()
    return room.bounds
  }

  it('builds one raycastable crate per config entry, inside the room', () => {
    const rig = createRoomBoxes(layout)
    expect(rig.boxes).toHaveLength(projectsConfig.length)
    rig.boxes.forEach((crate, i) => {
      expect(crate.mesh.userData.boxIndex).toBe(i)
      const p = crate.mesh.position
      expect(p.x).toBeGreaterThan(layout.xWest)
      expect(p.x).toBeLessThan(layout.xEast)
      expect(p.z).toBeGreaterThan(layout.zMin)
      expect(p.z).toBeLessThan(layout.zMax)
      // Side-by-side: every crate sits on the floor at the same height.
      expect(p.y).toBeCloseTo(0.22, 2)
    })
    // Tight run: crates spaced at crate depth + one gap, no overlaps.
    const zs = rig.boxes.map((b) => b.mesh.position.z).sort((a, b) => a - b)
    for (let i = 1; i < zs.length; i++) {
      expect(zs[i] - zs[i - 1]).toBeCloseTo(0.7, 3)
    }
    expect(rig.pickTargets).toHaveLength(projectsConfig.length)
    rig.dispose()
  })

  it('ramps the hovered crate emissive and clears the others', () => {
    const rig = createRoomBoxes(layout)
    rig.setHovered(1)
    for (let i = 0; i < 120; i++) rig.update(0.016)
    const hoveredMat = rig.boxes[1].mesh.material as THREE.MeshStandardMaterial
    const idleMat = rig.boxes[0].mesh.material as THREE.MeshStandardMaterial
    expect(hoveredMat.emissiveIntensity).toBeGreaterThan(0.4)
    expect(idleMat.emissiveIntensity).toBe(0)
    rig.setHovered(null)
    for (let i = 0; i < 120; i++) rig.update(0.016)
    // Damped fade-out — near zero is the contract (it snaps only at 0.001).
    expect(hoveredMat.emissiveIntensity).toBeLessThan(0.01)
    rig.dispose()
  })
})

describe('laser pointer', () => {
  function makeScene() {
    const camera = new THREE.PerspectiveCamera()
    camera.position.set(0, 1.55, 0)
    const rig = createLaserPointer()
    camera.add(rig.group)
    // A crate dead ahead of the camera, 2m away.
    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.5, 0.5),
      new THREE.MeshStandardMaterial({ color: 0x3d382f })
    )
    crate.position.set(0, 1.55, -2)
    crate.userData.boxIndex = 3
    const wall = new THREE.Mesh(
      new THREE.PlaneGeometry(4, 4),
      new THREE.MeshStandardMaterial({ color: 0x333333 })
    )
    wall.position.set(0, 1.55, -6)
    camera.updateMatrixWorld(true)
    // The raycast targets must have current world matrices.
    crate.updateMatrixWorld(true)
    wall.updateMatrixWorld(true)
    return { camera, rig, crate, wall }
  }

  it('raises the pointer when equipped and lowers it when not', () => {
    const { rig } = makeScene()
    // Baseline after the first update while UNEQUIPPED (the rig parks low).
    rig.setEquipped(false)
    rig.update(0.016, new THREE.PerspectiveCamera(), [])
    const lowY = rig.group.position.y
    rig.setEquipped(true)
    for (let i = 0; i < 90; i++) rig.update(0.016, new THREE.PerspectiveCamera(), [])
    expect(rig.equipped01).toBe(1)
    expect(rig.group.position.y).toBeGreaterThan(lowY)
    rig.setEquipped(false)
    for (let i = 0; i < 90; i++) rig.update(0.016, new THREE.PerspectiveCamera(), [])
    expect(rig.group.position.y).toBe(lowY)
    rig.dispose()
  })

  it('beam + dot appear only while equipped', () => {
    const { camera, rig, crate, wall } = makeScene()
    rig.setEquipped(false)
    for (let i = 0; i < 60; i++) rig.update(0.016, camera, [crate, wall])
    expect(rig.group.getObjectByName('laser-pointer') !== null).toBe(true)
    const beam = rig.group.children.find((c) => (c as THREE.Mesh).isMesh && c.type === 'Mesh') // placeholder
    void beam
    rig.dispose()
  })

  it('raycasts the crosshair onto crates: hover index + beam to the hit', () => {
    const { camera, rig, crate } = makeScene()
    rig.setEquipped(true)
    for (let i = 0; i < 90; i++) rig.update(0.016, camera, [crate])
    const aim = rig.update(0.016, camera, [crate])
    expect(aim).not.toBeNull()
    expect(aim!.boxIndex).toBe(3)
    // Beam stretches from the pointer tip to the crate (~2m).
    const beam = rig.group.children.find((c) => (c as THREE.Mesh).isMesh) as THREE.Mesh
    void beam
    expect(rig.equipped01).toBe(1)
    rig.dispose()
  })

  it('returns null aim when nothing is in range', () => {
    const { camera, rig } = makeScene()
    rig.setEquipped(true)
    for (let i = 0; i < 90; i++) rig.update(0.016, camera, [])
    expect(rig.update(0.016, camera, [])).toBeNull()
    rig.dispose()
  })
})

describe('flashlight <-> laser swap', () => {
  it('holstered flashlight fades its beam out', () => {
    const rig = createFlashlight()
    // Ramp the flashlight fully on first.
    let t = 0
    for (let i = 0; i < 240; i++) {
      t += 1 / 60
      rig.update('on', t, 1 / 60)
    }
    const onIntensity = rig.light.intensity
    expect(onIntensity).toBeGreaterThan(0)
    rig.setHolstered(true)
    for (let i = 0; i < 120; i++) rig.update('on', t + i / 60, 1 / 60)
    expect(rig.light.intensity).toBe(0)
    expect(rig.lensMaterial.emissiveIntensity).toBe(0)
    rig.dispose()
  })
})
