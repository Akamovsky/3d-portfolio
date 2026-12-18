import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { createPaper } from '~/utils/three/objects/props/createPaper'
import { environmentConfig } from '~/config/three/environment.config'
import { playerConfig } from '~/config/three/player.config'

const DT = 1 / 60
const cfg = environmentConfig.paper

function makeRig() {
  const scene = new THREE.Scene()
  const home = new THREE.Group()
  home.name = 'section-hall1-deep'
  const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 100)
  camera.position.set(
    environmentConfig.spawn.position.x,
    playerConfig.eyeHeight,
    environmentConfig.spawn.position.z
  )
  camera.rotation.order = 'YXZ'
  camera.rotation.y = THREE.MathUtils.degToRad(environmentConfig.spawn.yawDeg)
  scene.add(home, camera)
  scene.updateMatrixWorld(true)
  const paper = createPaper(home, camera)
  return { scene, home, camera, paper, mesh: paper.mesh }
}

const deskPos = () => new THREE.Vector3(cfg.position.x, cfg.position.y, cfg.position.z)
const readingPos = () =>
  new THREE.Vector3(cfg.readingPose.position.x, cfg.readingPose.position.y, cfg.readingPose.position.z)

describe('paper pickup / return motion', () => {
  it('starts resting exactly on the desk and reports a one-frame settle', () => {
    const { home, paper, mesh } = makeRig()
    expect(mesh.parent).toBe(home)
    // First update snaps from the constructor pose (already at rest) once,
    // then idle frames stop reporting motion so the shadow map is not
    // re-baked for a sheet that is not moving.
    expect(paper.update('onDesk', DT)).toBe(true)
    expect(paper.update('onDesk', DT)).toBe(false)
    expect(mesh.position.distanceTo(deskPos())).toBe(0)
  })

  it('re-parents to the camera while held and converges to the reading pose', () => {
    const { camera, paper, mesh } = makeRig()
    paper.update('onDesk', DT)
    expect(paper.update('held', DT)).toBe(true)
    expect(mesh.parent).toBe(camera)

    let movingFrames = 0
    while (paper.update('held', DT) && movingFrames < 300) movingFrames++
    // It animated over many frames (not snapped) and then settled.
    expect(movingFrames).toBeGreaterThan(10)
    expect(movingFrames).toBeLessThan(200)
    expect(mesh.parent).toBe(camera)
    expect(mesh.position.distanceTo(readingPos())).toBe(0)
    expect(mesh.quaternion.angleTo(new THREE.Quaternion())).toBeLessThan(1e-6)
    // Idle while held: camera motion is what drives the shadow bake then.
    expect(paper.update('held', DT)).toBe(false)
  })

  it('keeps reporting motion for the whole return flight and lands on the desk', () => {
    const { home, paper, mesh } = makeRig()
    paper.update('onDesk', DT)
    paper.update('held', DT)
    while (paper.update('held', DT)) {
      /* settle in the reading pose */
    }
    expect(mesh.parent).not.toBe(home)

    const worldBefore = mesh.getWorldPosition(new THREE.Vector3())
    // State flips to 'onDesk' on the key press — the flight takes many
    // frames, and EVERY one of them must report motion so the flashlight
    // shadow map re-bakes instead of freezing mid-air.
    let moved = paper.update('onDesk', DT)
    expect(moved).toBe(true)
    expect(mesh.parent).toBe(home)
    const worldAfter = mesh.getWorldPosition(new THREE.Vector3())
    // World pose is preserved across the re-parent before the step starts.
    expect(worldBefore.distanceTo(worldAfter)).toBeLessThan(0.35)

    let frames = 1
    let sawMidFlight = false
    while (moved && frames < 300) {
      const d = mesh.position.distanceTo(deskPos())
      if (d > 0.05 && d < 1.0) sawMidFlight = true
      moved = paper.update('onDesk', DT)
      frames++
    }
    expect(sawMidFlight).toBe(true)
    expect(moved).toBe(false)
    expect(frames).toBeGreaterThan(10)
    expect(frames).toBeLessThan(250)
    expect(mesh.parent).toBe(home)
    expect(mesh.position.distanceTo(deskPos())).toBe(0)
  })
})
