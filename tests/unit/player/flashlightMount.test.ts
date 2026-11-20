import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { createFlashlight, type FlashlightRig } from '~/utils/three/player/flashlight'

/**
 * Mount/unmount + staged re-mount contract of the flashlight rig — the
 * mechanism behind the strict flashlight/laser XOR swap. scheduleMount is
 * called EVERY frame by the tick while the player is outside the room, so
 * it must arm its countdown exactly once, not restart it per call.
 */
describe('flashlight mount lifecycle', () => {
  function makeRig(): { rig: FlashlightRig; camera: THREE.PerspectiveCamera } {
    const rig = createFlashlight()
    const camera = new THREE.PerspectiveCamera()
    return { rig, camera }
  }
  const frames = (rig: FlashlightRig, n: number, start = 0) => {
    for (let i = 0; i < n; i++) rig.update('off', start + i / 60, 1 / 60)
  }

  it('exposes scheduleMount on the typed rig interface', () => {
    const { rig } = makeRig()
    expect(typeof rig.scheduleMount).toBe('function')
    rig.dispose()
  })

  it('mount attaches immediately; unmount removes from the graph', () => {
    const { rig, camera } = makeRig()
    rig.mount(camera)
    expect(rig.group.parent).toBe(camera)
    rig.unmount()
    expect(rig.group.parent).toBeNull()
    rig.dispose()
  })

  it('scheduleMount waits out the delay before re-attaching', () => {
    const { rig, camera } = makeRig()
    rig.mount(camera)
    rig.unmount()
    rig.scheduleMount(camera, 0.5)
    expect(rig.group.parent).toBeNull() // not immediate
    frames(rig, 20) // 0.33s — still waiting
    expect(rig.group.parent).toBeNull()
    frames(rig, 15, 20 / 60) // total 0.58s — delay elapsed
    expect(rig.group.parent).toBe(camera)
    rig.dispose()
  })

  it('arms ONCE: per-frame scheduleMount calls do not postpone the re-mount', () => {
    const { rig, camera } = makeRig()
    rig.mount(camera)
    rig.unmount()
    rig.scheduleMount(camera, 0.3)
    // Simulate the tick: every frame re-calls scheduleMount with a huge
    // delay. A naive implementation would reset the countdown forever.
    for (let i = 0; i < 60; i++) {
      rig.scheduleMount(camera, 99)
      rig.update('off', i / 60, 1 / 60)
      if (i >= 25) {
        // 0.42s > the original 0.3s arm — must be mounted by now.
        expect(rig.group.parent).toBe(camera)
      }
    }
    rig.dispose()
  })

  it('mount() during a pending staged re-mount does not attach early', () => {
    const { rig, camera } = makeRig()
    rig.mount(camera)
    rig.unmount()
    rig.scheduleMount(camera, 5)
    rig.mount(camera) // explicit mount must respect the pending delay
    expect(rig.group.parent).toBeNull()
    frames(rig, 310) // > 5s
    expect(rig.group.parent).toBe(camera)
    rig.dispose()
  })

  it('un-holstering keeps the device down for the laser settle delay, then raises', () => {
    const { rig, camera } = makeRig()
    rig.mount(camera)
    rig.setHolstered(true)
    frames(rig, 120)
    const holder = rig.group.getObjectByName('flashlight-holder')!
    expect(holder.visible).toBe(false)
    rig.setHolstered(false)
    rig.update('off', 2, 1 / 60) // one frame — re-equip delay still running
    expect(holder.visible).toBe(false)
    frames(rig, 60, 2) // 1s > 0.28s settle delay
    expect(holder.visible).toBe(true)
    rig.dispose()
  })
})
