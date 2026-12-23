import { afterEach, describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { createLaserPointer } from '~/utils/three/player/createLaserPointer'
import { QUALITY_STORAGE_KEY } from '~/config/three/quality.config'
import { resetQualityState, setQualitySetting } from '~/stores/qualityState'

afterEach(() => {
  try {
    window.localStorage.removeItem(QUALITY_STORAGE_KEY)
  } catch {
    // jsdom storage may be unavailable
  }
  resetQualityState()
})

/**
 * World-space beam + dot contract. The beam/dot live in a SCENE-attached
 * group (not under the camera) and are positioned in world coordinates —
 * the fix for the "beam displaced off screen under a rotated camera" bug.
 * Also pins the visibility gating the old placeholder tests never asserted.
 */
describe('laser beam + dot (world space)', () => {
  function makeScene() {
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera()
    camera.position.set(0, 1.55, 0)
    scene.add(camera)
    const rig = createLaserPointer()
    rig.mount(camera)
    scene.add(rig.beamGroup)
    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.5, 0.5),
      new THREE.MeshStandardMaterial({ color: 0x3d382f })
    )
    crate.position.set(0, 1.55, -2)
    crate.userData.boxIndex = 3
    const wall = new THREE.Mesh(
      new THREE.PlaneGeometry(8, 8),
      new THREE.MeshStandardMaterial({ color: 0x333333 })
    )
    wall.position.set(0, 1.55, -6)
    scene.add(crate, wall)
    scene.updateMatrixWorld(true)
    return { scene, camera, rig, crate, wall }
  }
  const beamOf = (rig: ReturnType<typeof createLaserPointer>) =>
    rig.beamGroup.children[0] as THREE.Mesh
  const glowOf = (rig: ReturnType<typeof createLaserPointer>) =>
    rig.beamGroup.children[1] as THREE.Mesh
  const spriteOf = (rig: ReturnType<typeof createLaserPointer>) =>
    rig.beamGroup.children[2] as THREE.Sprite
  const equip = (rig: ReturnType<typeof createLaserPointer>, camera: THREE.Camera, targets: THREE.Object3D[], frames = 90) => {
    rig.setEquipped(true)
    for (let i = 0; i < frames; i++) rig.update(0.016, camera, targets)
  }

  it('exposes a ready promise for the async GLB model load', async () => {
    const rigReady = createLaserPointer()
    await expect(rigReady.ready).resolves.toBeUndefined()
    rigReady.dispose()
  })

  it('beam and dot are fully hidden while unequipped', () => {
    const { rig, camera, crate, wall } = makeScene()
    rig.setEquipped(false)
    for (let i = 0; i < 60; i++) rig.update(0.016, camera, [crate, wall])
    for (const child of rig.beamGroup.children) {
      if ((child as THREE.Light).isLight) continue // lights stay in-graph, dark
      expect(child.visible).toBe(false)
    }
    // The laser's red lights exist but are culled while unequipped.
    const lights = rig.beamGroup.children.filter(
      (c) => (c as THREE.Light).isLight
    ) as THREE.PointLight[]
    expect(lights.length).toBe(2)
    for (const l of lights) {
      expect(l.intensity).toBe(0)
      expect(l.visible).toBe(false)
    }
    expect(rig.update(0.016, camera, [crate, wall])).toBeNull()
    rig.dispose()
  })

  it('beam stays hidden during the equip ramp, then appears with the dot', () => {
    const { rig, camera, crate } = makeScene()
    rig.setEquipped(true)
    // First frame: staged equip delay + low equipped01 -> no beam yet.
    expect(rig.update(0.016, camera, [crate])).toBeNull()
    expect(beamOf(rig).visible).toBe(false)
    equip(rig, camera, [crate])
    expect(rig.equipped01).toBe(1)
    expect(beamOf(rig).visible).toBe(true)
    expect(glowOf(rig).visible).toBe(true)
    expect(spriteOf(rig).visible).toBe(true)
    for (const child of rig.beamGroup.children) {
      if ((child as THREE.Light).isLight) expect(child.visible).toBe(true)
    }
    rig.dispose()
  })

  it('beam runs from the pointer tip to the crate surface in WORLD space', () => {
    const { scene, rig, camera, crate } = makeScene()
    equip(rig, camera, [crate])
    const aim = rig.update(0.016, camera, [crate])
    expect(aim).not.toBeNull()
    expect(aim!.boxIndex).toBe(3)
    // Hit is the crate's camera-facing face (z = -1.75), not its center.
    expect(aim!.point.z).toBeCloseTo(-1.75, 2)
    expect(aim!.distance).toBeCloseTo(1.75, 2)
    // Beam origin = the tip anchor's WORLD position (camera child).
    const tip = rig.group.children.find((c) => c.type === 'Object3D')!
    const tipWorld = new THREE.Vector3()
    tip.getWorldPosition(tipWorld)
    expect(beamOf(rig).position.distanceTo(tipWorld)).toBeLessThan(1e-6)
    // Beam length spans tip -> hit (~1.66m), scaled on the cylinder axis.
    expect(beamOf(rig).scale.z).toBeGreaterThan(1.4)
    expect(beamOf(rig).scale.z).toBeLessThan(2.0)
    // The beam group is attached to the SCENE, not the camera.
    expect(rig.beamGroup.parent).toBe(scene)
    expect(rig.group.parent).toBe(camera)
    // Dot sits just off the struck surface, at the hit point.
    expect(spriteOf(rig).position.z).toBeCloseTo(-1.735, 2)
    rig.dispose()
  })

  it('dot enlarges on crates vs shell surfaces', () => {
    const { rig, camera, crate, wall } = makeScene()
    equip(rig, camera, [crate, wall])
    rig.update(0.016, camera, [crate])
    const onCrate = spriteOf(rig).scale.x
    rig.update(0.016, camera, [wall])
    const onWall = spriteOf(rig).scale.x
    expect(onCrate).toBeGreaterThan(onWall)
    rig.dispose()
  })

  it('hitting shell returns a null boxIndex but still draws the dot', () => {
    const { rig, camera, wall } = makeScene()
    equip(rig, camera, [wall])
    const aim = rig.update(0.016, camera, [wall])
    expect(aim).not.toBeNull()
    expect(aim!.boxIndex).toBeNull()
    expect(spriteOf(rig).visible).toBe(true)
    rig.dispose()
  })

  it('with nothing in range the beam runs its full range and no dot is drawn', () => {
    const { rig, camera } = makeScene()
    equip(rig, camera, [])
    const aim = rig.update(0.016, camera, [])
    expect(aim).toBeNull()
    expect(beamOf(rig).visible).toBe(true)
    expect(beamOf(rig).scale.z).toBeGreaterThan(27)
    expect(beamOf(rig).scale.z).toBeLessThan(29)
    expect(spriteOf(rig).visible).toBe(false)
    rig.dispose()
  })

  it('aims the device along the beam when looking steeply down', () => {
    const { scene, rig, camera } = makeScene()
    // Tilt the camera down and put a target low — the barrel must follow
    // the beam, not stay horizontal (the original alignment bug).
    camera.rotation.order = 'YXZ'
    camera.rotation.x = -0.55
    const low = new THREE.Mesh(
      new THREE.BoxGeometry(2, 0.5, 2),
      new THREE.MeshStandardMaterial({ color: 0x3d382f })
    )
    low.position.set(0, 0.2, -1.8)
    low.userData.boxIndex = 1
    scene.add(low)
    scene.updateMatrixWorld(true)
    equip(rig, camera, [low])
    const aim = rig.update(0.016, camera, [low])
    expect(aim).not.toBeNull()
    // Device forward (-z in world) vs the actual beam direction.
    const tip = rig.group.children.find((c) => c.type === 'Object3D')!
    const tipWorld = new THREE.Vector3()
    tip.getWorldPosition(tipWorld)
    const beamDir = aim!.point.clone().sub(tipWorld).normalize()
    const deviceForward = new THREE.Vector3(0, 0, -1)
      .applyQuaternion(rig.group.getWorldQuaternion(new THREE.Quaternion()))
    const angleDeg =
      (Math.acos(Math.min(1, Math.max(-1, deviceForward.dot(beamDir)))) * 180) / Math.PI
    expect(angleDeg).toBeLessThan(2)
    rig.dispose()
  })
})

describe('laser pointer (Low tier)', () => {
  it('runs a single impact light, Lambert viewmodel and cuts the light the instant it is unequipped', () => {
    setQualitySetting('low')
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera()
    camera.position.set(0, 1.55, 0)
    scene.add(camera)
    const rig = createLaserPointer()
    rig.mount(camera)
    scene.add(rig.beamGroup)
    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.5, 0.5),
      new THREE.MeshStandardMaterial({ color: 0x3d382f })
    )
    crate.position.set(0, 1.55, -2)
    crate.userData.boxIndex = 3
    scene.add(crate)
    scene.updateMatrixWorld(true)

    const lights = rig.beamGroup.children.filter(
      (c): c is THREE.PointLight => (c as THREE.Light).isLight
    )
    expect(lights).toHaveLength(1)
    expect(lights[0]!.visible).toBe(false)
    expect(lights[0]!.intensity).toBe(0)

    const deviceMeshes: THREE.Mesh[] = []
    rig.group.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) deviceMeshes.push(c as THREE.Mesh)
    })
    expect(deviceMeshes.length).toBeGreaterThan(0)
    for (const mesh of deviceMeshes) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      for (const mat of mats) expect(mat).toBeInstanceOf(THREE.MeshLambertMaterial)
    }

    rig.setEquipped(true)
    for (let i = 0; i < 90; i++) rig.update(0.016, camera, [crate])
    expect(rig.equipped01).toBe(1)
    rig.update(0.016, camera, [crate])
    expect(lights[0]!.visible).toBe(true)
    expect(lights[0]!.intensity).toBeGreaterThan(0)

    // Unequipping cuts the light immediately, even while the pointer is still
    // visibly lowering (equipped01 remains high for many frames).
    rig.setEquipped(false)
    rig.update(0.016, camera, [crate])
    expect(rig.equipped01).toBeGreaterThan(0.5)
    expect(lights[0]!.visible).toBe(false)
    for (let i = 0; i < 120; i++) rig.update(0.016, camera, [crate])
    expect(rig.equipped01).toBe(0)
    expect(lights[0]!.visible).toBe(false)
    expect(lights[0]!.intensity).toBe(0)

    rig.dispose()
  })
})
