import { describe, it, expect, beforeEach } from 'vitest'
import * as THREE from 'three'
import { windowItems, windowsLayoutConfig } from '~~/content/windows'
import { computeWindowLayout } from '~/utils/three/layout/windowLayout'
import { environmentConfig } from '~/config/three/environment.config'
import { createWindowSeries } from '~/utils/three/objects/windows/createWindows'
import { createRoom } from '~/utils/three/objects/room/createRoom'
import { createStageEnvironment } from '~/utils/three/objects/stage/createStageEnvironment'
import {
  setWindowZoneLock,
  isWindowZoneLock,
  toggleFlashlight,
  setFlashlightEnabled,
  suspendFlashlightForInspection,
  restoreFlashlightAfterInspection,
  useFlashlightState,
  resetFlashlightState
} from '~/stores/flashlightState'

describe('window series rig (frames + anti-glare glass, empty void behind)', () => {
  const rig = createWindowSeries()

  it('builds one framed window per data item', () => {
    expect(rig.windows).toHaveLength(windowItems.length)
    for (let i = 0; i < rig.windows.length; i++) {
      expect(rig.windows[i].item.id).toBe(windowItems[i].id)
      expect(rig.windows[i].center.x).toBeCloseTo(rig.layout.windowCentersX[i], 5)
    }
  })

  it('mounts windows on the north wall facing into the corridor', () => {
    // Hall2's north wall is flush with the main corridor's painting wall —
    // the single face every window element derives its depth from.
    const northWallZ = rig.layout.northWallFaceZ
    for (const win of rig.windows) {
      expect(win.center.z).toBeGreaterThan(northWallZ) // proud of the wall inner face
      expect(win.center.z).toBeLessThan(northWallZ + 0.05)
      expect(win.center.y).toBeCloseTo(rig.layout.centerY, 5)
    }
  })

  it('keeps glazing proportionally larger than the frame and matching config', () => {
    for (const win of rig.windows) {
      expect(win.glazing.width).toBe(windowsLayoutConfig.windowWidth)
      expect(win.glazing.height).toBe(windowsLayoutConfig.windowHeight)
    }
  })

  it('mounts a visible unlit glass pane that cannot blow out under the glow light', () => {
    for (const win of rig.windows) {
      const mat = win.glassMesh.material as THREE.MeshBasicMaterial
      // Unlit pane: even Lambert diffuse would catch the glow light sitting
      // centimetres in front of the glass and blow a radial blob over the TV.
      expect(mat.isMeshBasicMaterial).toBe(true)
      expect(mat.transparent).toBe(true)
      expect(mat.depthWrite).toBe(false)
      expect(mat.fog).toBe(false)
      // Visible glass: the pane carries a simple tint/bevel overlay instead
      // of being fully transparent (opacity 0).
      expect(mat.opacity).toBeGreaterThan(0.1)
      expect(mat.color.getHex()).not.toBe(0x000000)
      expect(win.glassMesh.renderOrder).toBeGreaterThanOrEqual(1)

      // A window group contains exactly 4 frame borders + 4 gray reveal
      // liners + 1 glass pane + 1 lit title plate — no backing wall, no
      // string-light bulbs and no view geometry behind the opening.
      const meshes = win.group.children.filter((c) => (c as THREE.Mesh).isMesh)
      expect(meshes).toHaveLength(10)
      expect(
        win.group.children.some((c) => (c as THREE.InstancedMesh).isInstancedMesh)
      ).toBe(false)
    }
  })

  it('lines the window reveal with a plain gray band that hides the wall texture', () => {
    for (const win of rig.windows) {
      const liners = win.group.children.filter(
        (c) =>
          (c as THREE.Mesh).isMesh &&
          c !== win.glassMesh &&
          c !== win.titlePlate &&
          (c as THREE.Mesh).material instanceof THREE.MeshLambertMaterial &&
          ((c as THREE.Mesh).material as THREE.MeshLambertMaterial).color.getHex() === 0x3d3f42
      ) as THREE.Mesh[]
      expect(liners).toHaveLength(4)
      for (const liner of liners) {
        expect(liner.castShadow).toBe(false)
        expect(liner.receiveShadow).toBe(true)
      }
    }
  })

  it('frames use the matte plaster trim tone so they blend into the wall', () => {
    for (const win of rig.windows) {
      const meshes = win.group.children.filter((c) => (c as THREE.Mesh).isMesh) as THREE.Mesh[]
      const borders = meshes.filter(
        (m) =>
          m !== win.glassMesh &&
          m !== win.titlePlate &&
          (m.material as THREE.MeshLambertMaterial).isMeshLambertMaterial &&
          (m.material as THREE.MeshLambertMaterial).color.getHex() === 0x242426
      )
      expect(borders).toHaveLength(4)
      for (const border of borders) {
        const mat = border.material as THREE.MeshLambertMaterial
        expect(mat.isMeshLambertMaterial).toBe(true) // zero specular lobe — no glare
        expect(mat.color.getHex()).toBe(0x242426) // identical to baseboard/crown trim
        expect(border.castShadow).toBe(false)
      }
    }
  })

  it('mounts a text-only luminous title decal above each window with the configured title', () => {
    rig.group.updateMatrixWorld(true)
    const world = new THREE.Vector3()
    for (let i = 0; i < rig.windows.length; i++) {
      const win = rig.windows[i]
      expect(win.item.title).toBe(windowItems[i].title)
      // Transparent unlit decal — no lit slab/background box may render over
      // the wall from oblique angles, and it must not write depth.
      const mat = win.titlePlate.material as THREE.MeshBasicMaterial
      expect(mat.isMeshBasicMaterial).toBe(true)
      expect(mat.transparent).toBe(true)
      expect(mat.depthWrite).toBe(false)
      expect(mat.toneMapped).toBe(false)
      // Plate world position sits above the window head, centered on the window
      win.titlePlate.getWorldPosition(world)
      expect(world.y).toBeGreaterThan(rig.layout.headY)
      expect(world.y).toBeLessThan(environmentConfig.room.height)
      expect(world.x).toBeCloseTo(rig.layout.windowCentersX[i], 4)
      expect(world.z).toBeGreaterThan(-environmentConfig.room.depth / 2) // proud of the wall face
    }
  })

  it('disposes cleanly without errors', () => {
    expect(() => rig.dispose()).not.toThrow()
  })
})

describe('flashlight zone lock at the window gallery', () => {
  beforeEach(() => resetFlashlightState())

  it('kills the flashlight inside the zone and bars every revival path', () => {
    const state = useFlashlightState()
    expect(state.enabled.value).toBe(true) // flashlight starts on

    setWindowZoneLock(true)
    expect(state.enabled.value).toBe(false)
    expect(isWindowZoneLock()).toBe(true)

    toggleFlashlight()
    expect(state.enabled.value).toBe(false)
    setFlashlightEnabled(true)
    expect(state.enabled.value).toBe(false)
  })

  it('restores the previous light state on exiting the zone', () => {
    const state = useFlashlightState()
    // Player entered with the light on
    setWindowZoneLock(true)
    expect(state.enabled.value).toBe(false)

    // Exit — backward or forward, the lock releases either way
    setWindowZoneLock(false)
    expect(isWindowZoneLock()).toBe(false)
    expect(state.enabled.value).toBe(true) // returned to normal

    // Player re-enters with the light off: exiting restores "off"
    toggleFlashlight() // now off
    setWindowZoneLock(true)
    expect(state.enabled.value).toBe(false)
    setWindowZoneLock(false)
    expect(state.enabled.value).toBe(false)
  })

  it('inspection restore does not resurrect the flashlight while in the zone', () => {
    setWindowZoneLock(true)
    suspendFlashlightForInspection()
    restoreFlashlightAfterInspection()
    expect(useFlashlightState().enabled.value).toBe(false)
    expect(isWindowZoneLock()).toBe(true)
    setWindowZoneLock(false)
  })
})

describe('room integration for the window corridor', () => {
  it('extends the hallway floor and ceiling to the window-driven length', () => {
    const room = createRoom()
    const hall2West = room.group.getObjectByName('hall2-west') as THREE.Group
    const hall2Floor = hall2West.children.find(
      (c) =>
        (c as THREE.Mesh).isMesh &&
        (c as THREE.Mesh).rotation.x === -Math.PI / 2 &&
        (c as THREE.Mesh).position.x < -2
    ) as THREE.Mesh
    expect(hall2Floor).toBeDefined()

    const layout = computeWindowLayout(windowItems, windowsLayoutConfig)
    const box = new THREE.Box3().setFromObject(hall2Floor)
    expect(box.max.x - box.min.x).toBeCloseTo(layout.corridorLength, 4)
    expect(box.min.x).toBeCloseTo(layout.westEndX, 4)
  })

  it('generates a collision strip covering the whole window zone', () => {
    const room = createRoom()
    const layout = computeWindowLayout(windowItems, windowsLayoutConfig)
    // The zone strip lives on hall2's flush north boundary
    const face = layout.northWallFaceZ
    const zoneBox = room.collisionBoxes.find(
      (b) =>
        b.maxX === layout.zoneStartX &&
        b.minX === layout.zoneEndX &&
        b.minZ === face - environmentConfig.room.wallThickness &&
        b.maxZ === face
    )
    expect(zoneBox).toBeDefined()
  })

  it('keeps the window-zone wall segments flush with the north wall face', () => {
    const room = createRoom()
    const layout = computeWindowLayout(windowItems, windowsLayoutConfig)
    const t = environmentConfig.room.wallThickness
    const face = layout.northWallFaceZ
    const subgroup = room.group.getObjectByName('hall2-window-walls') as THREE.Group
    expect(subgroup).toBeDefined()
    expect(subgroup.children.length).toBeGreaterThan(0)
    for (const child of subgroup.children) {
      const mesh = child as THREE.Mesh
      // Box centers sit half a wall thickness behind the flush corridor face
      // (regression: an earlier refactor placed them a full thickness back,
      // leaving the window wall visibly recessed out of position).
      expect(mesh.position.z).toBeCloseTo(face - t / 2, 5)
      const depth = ((mesh.geometry as THREE.BoxGeometry).parameters?.depth as number | undefined) ?? t
      expect(mesh.position.z + depth / 2).toBeCloseTo(face, 5)
    }
  })

  it('builds sill, lintel and pier segments nested in a named subgroup', () => {
    const room = createRoom()
    const subgroup = room.group.getObjectByName('hall2-window-walls') as THREE.Group
    expect(subgroup).toBeDefined()

    // 1 sill + 1 lintel + (count + 1) piers
    const meshes = subgroup.children.filter((c) => (c as THREE.Mesh).isMesh)
    expect(meshes.length).toBe(2 + layoutExpectedPiers())
  })

  it('composes the full stage with the window series baked and disposed cleanly', () => {
    const stage = createStageEnvironment(new THREE.PerspectiveCamera())
    expect(stage.windows).toBeDefined()
    expect(stage.windows.windows).toHaveLength(windowItems.length)
    expect(stage.root.getObjectByName('windows')).not.toBeUndefined()
    expect(() => stage.dispose()).not.toThrow()
  })
})

function layoutExpectedPiers(): number {
  const layout = computeWindowLayout(windowItems, windowsLayoutConfig)
  return layout.count > 0 ? layout.count + 1 : 0
}
