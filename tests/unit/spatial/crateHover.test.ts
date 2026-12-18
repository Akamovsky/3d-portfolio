import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { createRoomBoxes } from '~/utils/three/objects/props/createRoomBoxes'
import { createRoom } from '~/utils/three/objects/room/createRoom'
import { createStageEnvironment } from '~/utils/three/objects/stage/createStageEnvironment'
import { projectsConfig } from '~~/content/projects'

/**
 * Regression suite for the dead crate-hover bug: the rig's hover feedback
 * (glow + label + lift) was never driven by the app tick, and the crate
 * groups were missing userData.dynamic — so the stage's static matrix bake
 * froze the lift even once wired. These tests pin BOTH halves.
 */
describe('crate hover feedback', () => {
  function makeRig() {
    return createRoomBoxes(createRoom().bounds)
  }
  const settle = (rig: ReturnType<typeof makeRig>, frames = 120) => {
    for (let i = 0; i < frames; i++) rig.update(0.016)
  }

  it('flags every crate group dynamic so the static bake cannot freeze the lift', () => {
    const rig = makeRig()
    expect(rig.boxes.length).toBe(projectsConfig.length)
    for (const crate of rig.boxes) {
      expect(crate.group.userData.dynamic).toBe(true)
    }
    rig.dispose()
  })

  it('survives the stage static bake: crate groups keep matrixAutoUpdate', () => {
    const env = createStageEnvironment(new THREE.PerspectiveCamera())
    // Prove the bake actually ran: static scenery IS frozen...
    let frozen = 0
    env.root.traverse((o) => {
      if (!o.matrixAutoUpdate) frozen++
    })
    expect(frozen).toBeGreaterThan(0)
    // ...but every crate group is exempt (the hover lift animates it).
    for (const crate of env.roomBoxes.boxes) {
      expect(crate.group.matrixAutoUpdate).toBe(true)
    }
    env.dispose()
  })

  it('lifts the hovered crate ~6cm and settles it back on unhover', () => {
    const rig = makeRig()
    rig.setHovered(2)
    settle(rig)
    expect(rig.boxes[2].group.position.y).toBeGreaterThan(0.05)
    expect(rig.boxes[2].group.position.y).toBeCloseTo(0.06, 2)
    // Neighbours never move.
    for (const crate of rig.boxes) {
      if (crate.index !== 2) expect(crate.group.position.y).toBe(0)
    }
    rig.setHovered(null)
    settle(rig)
    expect(rig.boxes[2].group.position.y).toBeLessThan(0.001)
    rig.dispose()
  })

  it('brightens the hovered label from base toward hover and back', () => {
    const rig = makeRig()
    const labelMat = rig.boxes[1].label.material as THREE.MeshStandardMaterial
    const base = labelMat.emissiveIntensity
    expect(base).toBeCloseTo(0.32, 5)
    rig.setHovered(1)
    settle(rig)
    expect(labelMat.emissiveIntensity).toBeGreaterThan(0.8)
    expect(labelMat.emissiveIntensity).toBeCloseTo(1.15, 2)
    rig.setHovered(null)
    settle(rig)
    expect(labelMat.emissiveIntensity).toBeCloseTo(base, 2)
    rig.dispose()
  })

  it('moving the beam to another crate settles the previous one', () => {
    const rig = makeRig()
    rig.setHovered(0)
    settle(rig)
    expect(rig.boxes[0].group.position.y).toBeGreaterThan(0.05)
    rig.setHovered(3)
    settle(rig)
    expect(rig.boxes[0].group.position.y).toBeLessThan(0.001)
    expect(rig.boxes[0].hover01).toBeLessThan(0.001)
    expect(rig.boxes[3].group.position.y).toBeGreaterThan(0.05)
    rig.dispose()
  })

  it('the lift still moves the world matrix AFTER the stage bake (end-to-end)', () => {
    const env = createStageEnvironment(new THREE.PerspectiveCamera())
    env.roomBoxes.setHovered(1)
    for (let i = 0; i < 120; i++) env.roomBoxes.update(0.016)
    const group = env.roomBoxes.boxes[1].group
    expect(group.position.y).toBeGreaterThan(0.05)
    // The original bug: matrixAutoUpdate=false left matrixWorld stale no
    // matter what position.y said. With the dynamic flag the render matrix
    // must actually carry the lift.
    group.updateMatrixWorld(true)
    expect(group.matrixWorld.elements[13]).toBeCloseTo(group.position.y, 5)
    env.dispose()
  })

  it('reports animation activity so the tick can re-bake the frozen shadow map', () => {
    const rig = makeRig()
    // At rest nothing moves -> the lamp's shadow map stays cached.
    expect(rig.update(0.016)).toBe(false)
    // Hover starts the lift: the tick must re-bake while it moves.
    rig.setHovered(0)
    expect(rig.update(0.016)).toBe(true)
    settle(rig)
    expect(rig.update(0.016)).toBe(false)
    // Settling back down also counts as motion.
    rig.setHovered(null)
    expect(rig.update(0.016)).toBe(true)
    settle(rig)
    expect(rig.update(0.016)).toBe(false)
    rig.dispose()
  })

  it('hover01 stays bounded in [0, 1] through arbitrary hover switching', () => {
    const rig = makeRig()
    for (let i = 0; i < 200; i++) {
      rig.setHovered(i % 7 === 0 ? null : i % projectsConfig.length)
      rig.update(0.016)
      for (const crate of rig.boxes) {
        expect(crate.hover01).toBeGreaterThanOrEqual(0)
        expect(crate.hover01).toBeLessThanOrEqual(1)
      }
    }
    rig.dispose()
  })
})
