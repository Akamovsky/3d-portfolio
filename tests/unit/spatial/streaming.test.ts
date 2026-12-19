import { describe, it, expect, vi, afterEach } from 'vitest'
import * as THREE from 'three'
import { createStageEnvironment } from '~/utils/three/objects/stage/createStageEnvironment'
import { computeWindowLayout, DOOR_WIDTH } from '~/utils/three/layout/windowLayout'
import { windowItems, windowsLayoutConfig } from '~~/content/windows'
import { environmentConfig } from '~/config/three/environment.config'

const layout = computeWindowLayout(windowItems, windowsLayoutConfig)
const roomEnterX = layout.westEndX - 0.2 - 0.4 // doorway wall band center - gate

function driveTo(env: ReturnType<typeof createStageEnvironment>, x: number, frames = 60): void {
  for (let i = 0; i < frames; i++) {
    // Constant dt per frame — passing i * 0.016 would replay cumulative time
    // (24 frames = 4.4 simulated seconds), snapping the swing shut instantly.
    env.hallDoor.update(x, layout.northWallFaceZ + environmentConfig.room.width / 2, 0.016)
    env.room.update(x, 0.016)
    env.updateSections(x, true)
  }
}

function meshVisible(section: { group: THREE.Group }): boolean | undefined {
  let visible: boolean | undefined
  section.group.traverse((o) => {
    const m = o as THREE.Mesh
    if (visible === undefined && m.isMesh) visible = m.visible
  })
  return visible
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('dynamic section streaming', () => {
  it('resolves its async asset readiness promise (models, portraits, textures)', async () => {
    const env = createStageEnvironment(new THREE.PerspectiveCamera())
    await expect(env.ready).resolves.toBeUndefined()
    env.dispose()
  })

  it('starts with every section shown', () => {
    const env = createStageEnvironment(new THREE.PerspectiveCamera())
    for (const key of Object.keys(env.sections) as (keyof typeof env.sections)[]) {
      expect(env.sections[key].shown).toBe(true)
      expect(meshVisible(env.sections[key])).toBe(true)
    }
    env.dispose()
  })

  it('hides hall2 (visibility-only, buffers resident) only inside the sealed room', () => {
    const env = createStageEnvironment(new THREE.PerspectiveCamera())
    const geoSpy = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose')

    // Standing in the doorway with the door OPEN: hall2 must stay shown.
    driveTo(env, layout.westEndX - 0.3)
    expect(env.hallDoor.openTarget).toBe(true)
    expect(env.sections.hall2.shown).toBe(true)

    // Deep inside the room, door shut behind: hall2 unloads from the scene.
    driveTo(env, layout.westEndX - 3, 180)
    expect(env.hallDoor.sealed).toBe(true)
    expect(env.sections.hall2.shown).toBe(false)
    expect(meshVisible(env.sections.hall2)).toBe(false)
    // Visibility-only: no synchronous GPU dispose/re-upload at the doorway.
    expect(geoSpy).not.toHaveBeenCalled()

    // Collision follows: no hall2 boxes while unloaded.
    const roomSideBoxes = env.collisionBoxes.filter((b) => b.section === 'hall2')
    expect(roomSideBoxes).toHaveLength(0)

    env.dispose()
  })

  it('re-shows hall2 the moment the door swings open from inside', () => {
    const env = createStageEnvironment(new THREE.PerspectiveCamera())
    driveTo(env, layout.westEndX - 3, 180)
    expect(env.sections.hall2.shown).toBe(false)

    // The player approaches the door from inside: target flips to open —
    // the reload happens synchronously while the gap is still zero.
    driveTo(env, layout.westEndX - 0.5, 30)
    expect(env.sections.hall2.shown).toBe(true)
    expect(meshVisible(env.sections.hall2)).toBe(true)
    env.dispose()
  })

  it('unloads the first corridor once its contents are occluded in hall2', () => {
    const env = createStageEnvironment(new THREE.PerspectiveCamera())
    const deskBoxCount = env.collisionBoxes.filter((b) => b.section === 'hall1Deep').length
    expect(deskBoxCount).toBeGreaterThan(0)

    // Mid-gallery (past the second window): the desk/paper are occluded by
    // the mouth geometry — hall1Deep unloads.
    driveTo(env, layout.zoneStartX - 4, 60)
    expect(env.sections.hall1Deep.shown).toBe(false)
    expect(env.collisionBoxes.filter((b) => b.section === 'hall1Deep')).toHaveLength(0)

    // The vista (frames + arrow) is still visible through the mouth — shown.
    expect(env.sections.hall1Vista.shown).toBe(true)

    // Heading back east past the hide threshold (-8): the desk is still
    // occluded by the mouth geometry from here, so the reload is invisible.
    driveTo(env, -7.5, 60)
    expect(env.sections.hall1Deep.shown).toBe(true)
    expect(env.collisionBoxes.filter((b) => b.section === 'hall1Deep')).toHaveLength(deskBoxCount)
    env.dispose()
  })

  it('never hides hall1Deep while the player carries the paper', () => {
    const env = createStageEnvironment(new THREE.PerspectiveCamera())
    driveTo(env, layout.zoneStartX - 4, 60)
    // Same spot, but the paper is in the player's hands: stays shown.
    env.updateSections(layout.zoneStartX - 4, false)
    expect(env.sections.hall1Deep.shown).toBe(true)
    env.dispose()
  })

  it('keeps the paper homed in the hall1Deep section across pickup and return', () => {
    const camera = new THREE.PerspectiveCamera()
    const env = createStageEnvironment(camera)
    const home = env.sections.hall1Deep.group
    // Born in the streamed section, not the stage root.
    expect(env.paper.mesh.parent).toBe(home)
    // Held: follows the camera so it crosses section boundaries with the player.
    env.paper.update('held', 1 / 60)
    expect(env.paper.mesh.parent).toBe(camera)
    // Returned: back in its section — hide()/show() keep reaching it.
    for (let i = 0; i < 300; i++) {
      if (!env.paper.update('onDesk', 1 / 60)) break
    }
    expect(env.paper.mesh.parent).toBe(home)
    env.dispose()
  })

  it('keeps hall2 visible while the door is mid-close-swing behind the player', () => {
    const env = createStageEnvironment(new THREE.PerspectiveCamera())
    // Open the door from inside, then walk deep: the target flips to close
    // and the leaf is mid-swing (not yet sealed).
    driveTo(env, layout.westEndX - 0.3, 120)
    driveTo(env, layout.westEndX - 2.5, 24) // ~0.4s into the closing swing
    expect(env.hallDoor.openTarget).toBe(false)
    expect(env.hallDoor.swingAnimating).toBe(true)
    // The doorway is still open — hall2 must remain visible until sealed.
    expect(env.sections.hall2.shown).toBe(true)
    expect(env.sections.hall1Vista.shown).toBe(true)
    expect(env.sections.room.shown).toBe(true)

    // Once the leaf seals the frame: hall2 + the vista unload behind it.
    // The room itself stays shown — the player is standing inside it.
    driveTo(env, layout.westEndX - 2.5, 150)
    expect(env.hallDoor.sealed).toBe(true)
    expect(env.sections.hall2.shown).toBe(false)
    expect(env.sections.hall1Vista.shown).toBe(false)
    expect(env.sections.room.shown).toBe(true)
    env.dispose()
  })

  it('unloads the bright room while the player is out in the gallery', () => {
    const env = createStageEnvironment(new THREE.PerspectiveCamera())
    driveTo(env, layout.westEndX - 3, 120) // inside the room first
    driveTo(env, layout.westEndX + 2.0, 180) // walk clear of the trigger band, door shuts
    expect(env.hallDoor.sealed).toBe(true)
    expect(env.sections.room.shown).toBe(false)
    expect(meshVisible(env.sections.room)).toBe(false)

    // Walking up to the door again: the room reloads behind the sealed leaf.
    driveTo(env, layout.westEndX - 0.5, 30)
    expect(env.sections.room.shown).toBe(true)
    env.dispose()
  })

  it('keeps the doorway wall, door leaf and room lamp in the core (never streamed)', () => {
    const env = createStageEnvironment(new THREE.PerspectiveCamera())
    driveTo(env, layout.westEndX - 3, 180) // room entered, hall2 hidden
    // The door leaf still stands in the sealed doorway.
    const leafPivot = env.hallDoor.group.children.find(
      (c) => (c as THREE.Object3D).userData.dynamic === true
    ) as THREE.Group
    const slab = leafPivot.children[0] as THREE.Mesh
    expect(slab.visible).toBe(true)
    // The room lamp stays in the graph (constant light count) — gated, not streamed.
    expect(env.room.roomLamp.visible).toBe(true)
    // Lit vs off is the contract (flicker makes the exact level random).
    expect(env.room.roomLamp.intensity).toBeGreaterThan(10)
    env.dispose()
  })

  it('streaming never changes the scene light count', () => {
    const env = createStageEnvironment(new THREE.PerspectiveCamera())
    const countLights = () => {
      let n = 0
      env.root.traverse((o) => {
        if ((o as THREE.Light).isLight) n++
      })
      return n
    }
    const before = countLights()
    driveTo(env, layout.westEndX - 3, 180)
    driveTo(env, 2, 180)
    driveTo(env, layout.westEndX - 3, 180)
    expect(countLights()).toBe(before)
    env.dispose()
  })

  it('doorway dimensions stay consistent with the streaming boundaries', () => {
    expect(DOOR_WIDTH).toBeGreaterThan(0.8)
    expect(roomEnterX).toBeLessThan(layout.westEndX)
  })
})
