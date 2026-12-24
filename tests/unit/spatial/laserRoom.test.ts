import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { createRoomBoxes } from '~/utils/three/objects/props/createRoomBoxes'
import { createLaserPointer } from '~/utils/three/player/createLaserPointer'
import { collectLaserTargets } from '~/utils/three/player/laserTargets'
import { createFlashlight } from '~/utils/three/player/flashlight'
import { flashlightConfig } from '~/config/three/flashlight.config'
import { createRoom } from '~/utils/three/objects/room/createRoom'
import { createStageEnvironment } from '~/utils/three/objects/stage/createStageEnvironment'
import { projectsConfig } from '~~/content/projects'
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
      // Bake contract: the group AND every child mesh are dynamic, so the
      // stage bake cannot freeze a child's matrixWorld behind the lift.
      expect(crate.group.userData.dynamic).toBe(true)
      expect(crate.group.children.every((c) => c.userData.dynamic === true)).toBe(true)
      // The crates are group-wrapped (hover lift) — read the group placement.
      const p = crate.group.position
      expect(p.x).toBeGreaterThan(layout.xWest)
      expect(p.x).toBeLessThan(layout.xEast)
      expect(p.z).toBeGreaterThan(layout.zMin)
      expect(p.z).toBeLessThan(layout.zMax)
      // Side-by-side: every crate sits on the floor at the same height.
      expect(crate.baseY).toBe(0)
    })
    // Tight run: crates spaced at crate depth + one gap, no overlaps.
    const zs = rig.boxes.map((b) => b.group.position.z).sort((a, b) => a - b)
    for (let i = 1; i < zs.length; i++) {
      expect(zs[i] - zs[i - 1]).toBeCloseTo(0.7, 3)
    }
    // Six raycastable meshes per crate — hollow body, dark interior liner,
    // lid (the visible top), label plate, label and the dossier sheet face —
    // so the beam stops on whatever surface of the crate is actually seen.
    expect(rig.pickTargets).toHaveLength(projectsConfig.length * 6)
    rig.dispose()
  })

  it('keeps the crate body untinted and unlit — no color, not even on hover', () => {
    const rig = createRoomBoxes(layout)
    rig.setHovered(1)
    for (let i = 0; i < 120; i++) rig.update(0.016)
    // The wood texture alone carries the color: every crate shares a plain
    // white multiplier (no per-crate tint) and the body never glows — not
    // even while hovered. Hover feedback is the label glow + lift only.
    for (const crate of rig.boxes) {
      const mat = crate.mesh.material as THREE.MeshStandardMaterial
      expect(mat.color.r).toBe(1)
      expect(mat.color.g).toBe(1)
      expect(mat.color.b).toBe(1)
      expect(mat.emissiveIntensity).toBe(0)
      expect(mat.emissive.getHex()).toBe(0x000000)
    }
    // The label still brightens on hover (lift is pinned in crateHover.test.ts).
    const labelMat = rig.boxes[1].label.material as THREE.MeshStandardMaterial
    expect(labelMat.emissiveIntensity).toBeGreaterThan(0.8)
    rig.setHovered(null)
    for (let i = 0; i < 120; i++) rig.update(0.016)
    expect(labelMat.emissiveIntensity).toBeCloseTo(0.32, 2)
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
    // Beam core + halo meshes and the impact dot all stay hidden while
    // unequipped (the rig's frame update forces them off below 60% equip).
    const beamMeshes = rig.beamGroup.children.filter((c) => (c as THREE.Mesh).isMesh)
    expect(beamMeshes.length).toBeGreaterThan(0)
    expect(beamMeshes.every((m) => !m.visible)).toBe(true)
    const dots = rig.beamGroup.children.filter((c) => (c as THREE.Sprite).isSprite)
    expect(dots.length).toBeGreaterThan(0)
    expect(dots.every((d) => !d.visible)).toBe(true)
    rig.dispose()
  })

  it('raycasts the crosshair onto crates: hover index + beam to the hit', () => {
    const { camera, rig, crate } = makeScene()
    rig.setEquipped(true)
    for (let i = 0; i < 90; i++) rig.update(0.016, camera, [crate])
    const aim = rig.update(0.016, camera, [crate])
    expect(aim).not.toBeNull()
    expect(aim!.boxIndex).toBe(3)
    // Beam stretches from the pointer tip to the crate (~2m): both layers
    // visible with scale.z spanning tip->hit, dot parked on the aim point.
    const beamMeshes = rig.beamGroup.children.filter(
      (c) => (c as THREE.Mesh).isMesh
    ) as THREE.Mesh[]
    expect(beamMeshes.length).toBeGreaterThan(0)
    expect(beamMeshes.every((m) => m.visible)).toBe(true)
    for (const m of beamMeshes) {
      expect(m.scale.z).toBeGreaterThan(1.2)
      expect(m.scale.z).toBeLessThan(2.2)
    }
    const dot = rig.beamGroup.children.find(
      (c) => (c as THREE.Sprite).isSprite
    ) as THREE.Sprite
    expect(dot.visible).toBe(true)
    expect(dot.position.distanceTo(aim!.point)).toBeLessThan(0.1)
    expect(rig.equipped01).toBe(1)
    rig.dispose()
  })

  it('reading mode suppresses beam, dot and red spill but still resolves the hovered crate', () => {
    const { camera, rig, crate } = makeScene()
    rig.setEquipped(true)
    for (let i = 0; i < 90; i++) rig.update(0.016, camera, [crate])
    const aim = rig.update(0.016, camera, [crate], true)
    expect(aim?.boxIndex).toBe(3)
    const beamMeshes = rig.beamGroup.children.filter((c) => (c as THREE.Mesh).isMesh) as THREE.Mesh[]
    expect(beamMeshes.length).toBeGreaterThan(0)
    expect(beamMeshes.every((m) => m.visible === false)).toBe(true)
    const dots = rig.beamGroup.children.filter((c) => (c as THREE.Sprite).isSprite) as THREE.Sprite[]
    expect(dots.every((d) => d.visible === false)).toBe(true)
    const lights = rig.beamGroup.children.filter(
      (c) => (c as THREE.Light).isLight
    ) as THREE.PointLight[]
    expect(lights.length).toBeGreaterThan(0)
    expect(lights.every((l) => l.intensity === 0)).toBe(true)
    // The lights stay in the visible set so the shader light count is stable.
    expect(lights.every((l) => l.visible === true)).toBe(true)

    // Leaving reading mode restores the beam + dot on the next update.
    const normal = rig.update(0.016, camera, [crate], false)
    expect(normal?.boxIndex).toBe(3)
    expect(beamMeshes.every((m) => m.visible === true)).toBe(true)
    expect(lights.some((l) => l.intensity > 0)).toBe(true)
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

describe('laser beam vs the corridor shell', () => {
  it('stops on the wall the hall door is set into (no pass-through)', () => {
    const camera = new THREE.PerspectiveCamera()
    const env = createStageEnvironment(camera)
    const scene = new THREE.Scene()
    scene.add(env.root)
    scene.add(camera)
    // Same target set the app builds: every solid stage mesh, clear films and
    // the paper sheet excluded.
    const targets = collectLaserTargets(env.root, new Set([env.paper.mesh]))
    const laser = createLaserPointer()
    laser.mount(camera)
    scene.add(laser.beamGroup)

    // Stand inside the bright room, off the doorway axis, facing the east
    // wall (the wall the door is set into) — not the doorway hole.
    const b = env.room.bounds
    camera.position.set(b.xEast - 1.5, 1.55, b.zMin + 1.2)
    camera.rotation.order = 'YXZ'
    camera.rotation.y = -Math.PI / 2 // forward = +x
    camera.updateMatrixWorld(true)
    scene.updateMatrixWorld(true)

    laser.setEquipped(true)
    let aim: ReturnType<typeof laser.update> = null
    for (let i = 0; i < 90; i++) aim = laser.update(0.016, camera, targets)
    expect(aim).not.toBeNull()
    // The beam must terminate on the wall (~1.5m), NOT run its full range
    // through the wall into the corridor.
    expect(aim!.distance).toBeLessThan(4)
    expect(aim!.boxIndex).toBeNull()
    const beam = laser.beamGroup.children[0] as THREE.Mesh
    expect(beam.scale.z).toBeLessThan(4)
    env.dispose()
    laser.dispose()
  })

  it('aims back into the gallery corridor from the doorway: floor and ceiling catch the beam + dot', () => {
    const camera = new THREE.PerspectiveCamera()
    const env = createStageEnvironment(camera)
    const scene = new THREE.Scene()
    scene.add(env.root)
    scene.add(camera)
    const targets = collectLaserTargets(env.root, new Set([env.paper.mesh]))
    const laser = createLaserPointer()
    laser.mount(camera)
    scene.add(laser.beamGroup)

    // Doorway band: inside the room (laser equipped) while the door is still
    // open — the player turns around and aims down the gallery corridor.
    const doorZ = (env.room.bounds.zMin + env.room.bounds.zMax) / 2
    const x = env.room.roomEnterX - 0.25
    for (let i = 0; i < 80; i++) {
      env.hallDoor.update(x, doorZ, 0.016)
      env.room.update(x, 0.016, env.hallDoor.sealed)
      env.updateSections(x, true)
    }
    expect(env.hallDoor.sealed).toBe(false)
    expect(x).toBeLessThan(env.room.roomEnterX)

    camera.position.set(x, 1.65, doorZ)
    camera.rotation.order = 'YXZ'
    camera.rotation.y = -Math.PI / 2 // forward = +x (east, back to the corridor)
    scene.updateMatrixWorld(true)

    const dot = laser.beamGroup.children.find((c) => (c as THREE.Sprite).isSprite) as THREE.Sprite
    laser.setEquipped(true)

    // Slightly down -> hall2 floor (lives in the streamed hall2 section).
    camera.rotation.x = -0.22
    camera.updateMatrixWorld(true)
    let aim: ReturnType<typeof laser.update> = null
    for (let i = 0; i < 90; i++) aim = laser.update(0.016, camera, targets)
    expect(aim).not.toBeNull()
    expect(aim!.point.y).toBeCloseTo(0, 1)
    expect(aim!.point.x).toBeGreaterThan(env.room.bounds.xEast)
    expect(aim!.distance).toBeGreaterThan(4)
    expect(aim!.distance).toBeLessThan(8.5)
    expect(dot.visible).toBe(true)
    expect(dot.position.distanceTo(aim!.point)).toBeLessThan(0.1)

    // Slightly up -> hall2 ceiling (same section group).
    camera.rotation.x = 0.22
    camera.updateMatrixWorld(true)
    aim = laser.update(0.016, camera, targets)
    expect(aim).not.toBeNull()
    expect(aim!.point.y).toBeCloseTo(environmentConfig.room.height, 1)
    expect(aim!.distance).toBeLessThan(8.5)
    expect(dot.visible).toBe(true)

    // Level shot straight down the corridor -> the far wall at the end of the
    // main corridor (~25 m) must still catch the beam within its range.
    camera.rotation.x = 0
    camera.updateMatrixWorld(true)
    aim = laser.update(0.016, camera, targets)
    expect(aim).not.toBeNull()
    expect(aim!.distance).toBeGreaterThan(18)
    expect(aim!.distance).toBeLessThan(28)
    expect(dot.visible).toBe(true)

    env.dispose()
    laser.dispose()
  })

  it('skips clear glass / decals and the excluded paper sheet', () => {
    const env = createStageEnvironment(new THREE.PerspectiveCamera())
    const targets = collectLaserTargets(env.root, new Set([env.paper.mesh]))
    expect(targets).not.toContain(env.paper.mesh)
    expect(targets.length).toBeGreaterThan(50)
    for (const mesh of targets) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      for (const raw of mats) {
        const mat = raw as THREE.Material & { transparent?: boolean; depthWrite?: boolean }
        // No invisible film or depthWrite-off decal may stop the beam.
        if (mat.transparent === true) expect(mat.depthWrite).not.toBe(false)
      }
    }
    // The crates and social plaques are still in the list.
    for (const t of env.roomBoxes.pickTargets) expect(targets).toContain(t)
    for (const t of env.socialSigns.pickTargets) expect(targets).toContain(t)
    env.dispose()
  })
})

describe('flashlight <-> laser strict XOR swap', () => {
  it('entering the room removes the flashlight from the graph entirely; exiting restores it after the laser settles', () => {
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera()
    camera.position.set(-24.5, 1.55, -7.33)
    const env = createStageEnvironment(camera)
    scene.add(env.root)
    scene.add(camera)

    const laser = createLaserPointer()
    laser.mount(camera)
    scene.add(laser.beamGroup)
    const flashlight = createFlashlight()
    camera.add(flashlight.lightGroup)
    flashlight.mount(camera)

    const driveTo = (x: number, frames: number) => {
      for (let i = 0; i < frames; i++) {
        env.hallDoor.update(x, 0.016)
        env.room.update(x, 0.016, env.hallDoor.sealed)
        env.updateSections(x, true)
        const insideRoom = x < env.room.roomEnterX
        if (insideRoom) flashlight.unmount()
        else flashlight.scheduleMount(camera, 0.7)
        flashlight.setHolstered(insideRoom)
        flashlight.update('on', i * 0.016, 0.016)
        if (insideRoom) {
          if (laser.group.parent !== camera) laser.mount(camera)
          laser.setEquipped(true)
        } else {
          laser.setEquipped(false)
        }
        laser.update(0.016, camera, [])
      }
    }

    // Inside the room: the flashlight is REMOVED from the scene graph.
    driveTo(env.room.roomEnterX - 2, 180)
    expect(flashlight.group.parent).toBeNull()
    expect(laser.group.parent).not.toBeNull()
    expect(laser.equipped01).toBe(1)

    // Back out into the gallery: the laser lowers, self-unmounts once it has
    // settled below view, and the flashlight re-mounts. Never both attached.
    driveTo(env.room.bounds.xEast + 2.5, 240)
    expect(laser.group.parent).toBeNull()
    expect(flashlight.group.parent).not.toBeNull()
    env.dispose()
  })
})

describe('flashlight <-> laser exclusivity', () => {
  it('never renders both devices: holstering removes the flashlight from the render entirely', () => {
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera()
    camera.position.set(-24.5, 1.55, -7.33)
    const env = createStageEnvironment(camera)
    scene.add(env.root)
    scene.add(camera)

    const laser = createLaserPointer()
    camera.add(laser.group)
    scene.add(laser.beamGroup)
    const flashlight = createFlashlight()
    camera.add(flashlight.group)
    flashlight.group.position.set(
      flashlightConfig.handOffset.x,
      flashlightConfig.handOffset.y,
      flashlightConfig.handOffset.z
    )

    const playerX = env.room.roomEnterX - 1.5
    const insideRoom = playerX < env.room.roomEnterX
    const laserTargets: THREE.Object3D[] = [...env.roomBoxes.pickTargets]
    const shell = env.root.getObjectByName('bright-room-shell')
    if (shell) shell.traverse((o) => { if ((o as THREE.Mesh).isMesh) laserTargets.push(o as THREE.Mesh) })

    for (let i = 0; i < 90; i++) {
      env.hallDoor.update(playerX, 0.016)
      env.room.update(playerX, 0.016, env.hallDoor.sealed)
      env.updateSections(playerX, true)
      flashlight.setHolstered(insideRoom)
      flashlight.update('on', i * 0.016, 0.016)
      laser.setEquipped(insideRoom)
      laser.update(0.016, camera, laserTargets)
    }

    // Laser equipped: the flashlight's holder is invisible — zero meshes
    // participate in the render. The two devices can never co-exist.
    expect(laser.equipped01).toBe(1)
    const holder = flashlight.group.getObjectByName('flashlight-holder')
    expect(holder!.visible).toBe(false)
    let renderable = 0
    flashlight.group.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh) return
      let vis = true
      o.traverseAncestors((a) => { vis = vis && a.visible })
      if (m.visible && vis) renderable++
    })
    expect(renderable).toBe(0)

    // The beam renders in world space inside the room.
    const beam = laser.beamGroup.children[0] as THREE.Mesh
    expect(beam.visible).toBe(true)

    env.dispose()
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
