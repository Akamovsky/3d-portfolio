import { describe, it, expect, beforeEach } from 'vitest'
import * as THREE from 'three'
import { windowItems, windowsLayoutConfig } from '~/config/content/windows.config'
import { computeWindowLayout } from '~/utils/three/objects/windowLayout'
import { createWindowSeries } from '~/utils/three/objects/createWindows'
import { createRoom } from '~/utils/three/objects/createRoom'
import { createStageEnvironment } from '~/utils/three/objects/createStageEnvironment'
import { environmentConfig } from '~/config/three/environment.config'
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

describe('window series layout math (data-driven corridor extension)', () => {
  it('derives the corridor length from the number of windows', () => {
    const four = computeWindowLayout(windowItems, windowsLayoutConfig)
    expect(four.count).toBe(4)
    // Base length × the one-third hallway extension + the far-end vestibule
    const base =
      windowsLayoutConfig.startAfterJunction -
      2 +
      4 * windowsLayoutConfig.pitch +
      windowsLayoutConfig.westMargin
    expect(four.corridorLength).toBeCloseTo(base * (4 / 3) + windowsLayoutConfig.endExtension, 4)
    expect(four.westEndX).toBe(-(2 + four.corridorLength))

    // The vestibule extends the tail only — the window zone stays put
    const noVestibule = { ...windowsLayoutConfig, endExtension: 0 }
    const baseline = computeWindowLayout(windowItems, noVestibule)
    expect(four.zoneStartX).toBeCloseTo(baseline.zoneStartX, 6)
    expect(four.zoneEndX).toBeCloseTo(baseline.zoneEndX, 6)
    expect(four.westEndX).toBeLessThan(baseline.westEndX)

    // More windows → longer corridor
    const eight = computeWindowLayout(
      [...windowItems, ...windowItems.map((w, i) => ({ id: `${w.id}-extra-${i}` }))],
      windowsLayoutConfig
    )
    expect(eight.count).toBe(8)
    expect(eight.corridorLength).toBeGreaterThan(four.corridorLength)
    expect(eight.westEndX).toBeLessThan(four.westEndX)
  })

  it('preserves the base corridor when no windows are configured', () => {
    const empty = computeWindowLayout([], windowsLayoutConfig)
    expect(empty.count).toBe(0)
    expect(empty.corridorLength).toBeCloseTo((7 * 4) / 3 + windowsLayoutConfig.endExtension, 5)
    expect(empty.westEndX).toBeCloseTo(-(2 + (7 * 4) / 3 + windowsLayoutConfig.endExtension), 5)
    expect(empty.windowCentersX).toHaveLength(0)
  })

  it('places the window zone a little after the second arrow, spaced by pitch', () => {
    const layout = computeWindowLayout(windowItems, windowsLayoutConfig)
    // Second arrow tail reaches ~x = -2.85, tip ~x = -3.85; zone starts further west
    expect(layout.zoneStartX).toBeLessThan(-4.5)

    expect(layout.windowCentersX).toHaveLength(layout.count)
    for (let i = 1; i < layout.windowCentersX.length; i++) {
      const spacing = layout.windowCentersX[i - 1] - layout.windowCentersX[i]
      expect(spacing).toBeCloseTo(windowsLayoutConfig.pitch, 5)
    }
    // Zone spans exactly count × pitch
    expect(layout.zoneStartX - layout.zoneEndX).toBeCloseTo(layout.count * windowsLayoutConfig.pitch, 5)
    // Glazing vertical placement
    expect(layout.sillY).toBe(windowsLayoutConfig.sillHeight)
    expect(layout.headY).toBe(windowsLayoutConfig.sillHeight + windowsLayoutConfig.windowHeight)
    expect(layout.centerY).toBeCloseTo((layout.sillY + layout.headY) / 2, 5)
  })
})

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

  it('uses optically clear anti-glare glass so no pane film shows over the sky', () => {
    for (const win of rig.windows) {
      const mat = win.glassMesh.material as THREE.MeshBasicMaterial
      // Fully unlit pane: even Lambert diffuse would catch the glow light that
      // sits centimeters in front of the glass and blow a radial blob over the TV.
      expect(mat.isMeshBasicMaterial).toBe(true)
      expect(mat.transparent).toBe(true)
      expect(mat.depthWrite).toBe(false)
      // No tint and no fog: a faint grey MeshBasic pane picks up the scene fog
      // and reads as a visible blue-grey sheet laid over the black starfield.
      expect(mat.opacity).toBe(0)
      expect(mat.color.getHex()).toBe(0x000000)
      expect(mat.fog).toBe(false)

      // A window group contains exactly 4 frame borders + 1 glass pane +
      // 1 lit title plate + 1 wire + 1 string of bulbs — no backing wall, no
      // view geometry behind the opening.
      const meshes = win.group.children.filter((c) => (c as THREE.Mesh).isMesh)
      expect(meshes).toHaveLength(8)
    }
  })

  it('frames use the matte plaster trim tone so they blend into the wall', () => {
    for (const win of rig.windows) {
      const meshes = win.group.children.filter((c) => (c as THREE.Mesh).isMesh) as THREE.Mesh[]
      const borders = meshes.filter(
        (m) =>
          m !== win.glassMesh &&
          m !== win.titlePlate &&
          (m.material as THREE.MeshLambertMaterial).isMeshLambertMaterial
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

describe('broadcast cart & rail behind the windows', () => {
  const rig = createWindowSeries()
  const step = (times: number, playerX: number, dt = 0.016) => {
    for (let i = 0; i < times; i++) rig.update(playerX, i * dt, dt)
  }

  it('spans the rail from the first to the last window with end margins', () => {
    const railGroup = rig.group.children.find((c) => c.name === 'rail') as THREE.Group
    expect(railGroup).toBeDefined()

    const rails = railGroup.children.filter(
      (c) => (c as THREE.Mesh).isMesh && (c as THREE.Mesh).geometry instanceof THREE.BoxGeometry
    ) as THREE.Mesh[]
    expect(rails.length).toBeGreaterThanOrEqual(2) // 2 rails + ties

    const railSpan = rails[0].geometry.parameters.width
    const expectedSpan =
      rig.layout.windowCentersX[0] -
      rig.layout.windowCentersX[rig.layout.count - 1] +
      2 * 1.2
    expect(railSpan).toBeCloseTo(expectedSpan, 4)
  })

  it('mounts the broadcast cart as a dynamic walnut plinth + CRT TV the bake does not freeze', () => {
    const cart = rig.group.children.find((c) => c.name === 'tv-cart') as THREE.Group
    expect(cart).toBeDefined()
    expect(cart.userData.dynamic).toBe(true)
    expect(cart.matrixAutoUpdate).toBe(true)

    const meshes: THREE.Mesh[] = []
    cart.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) meshes.push(c as THREE.Mesh)
    })
    // 1 plinth + 4 legs + 4 caster forks + 4 wheels + 4 hubs + pedestal (base,
    // neck) + cabinet + rear tube hump + bezel + screen + 2 rotary knobs (3
    // parts each) + 6 speaker slats + badge + LED = 37
    expect(meshes.length).toBe(37)

    // One solid walnut plinth (no stacked tiers) and a deep extruded CRT
    // cabinet with a rear tube hump instead of a paper-thin floating slab.
    const woodHex = 0x7d5738
    const plinths = meshes.filter(
      (m) =>
        m.geometry instanceof THREE.BoxGeometry &&
        (m.geometry as THREE.BoxGeometry).parameters.width === 1.32
    )
    expect(plinths).toHaveLength(1)
    expect((plinths[0]!.material as THREE.MeshStandardMaterial).color.getHex()).toBe(woodHex)

    // Nothing sticks out beside the TV any more: every mesh stays inside the
    // plinth footprint (the old push handle post sat proud at x = 0.6).
    for (const mesh of meshes) {
      mesh.geometry.computeBoundingBox()
      const bb = mesh.geometry.boundingBox!
      expect(mesh.position.x + Math.max(Math.abs(bb.min.x), Math.abs(bb.max.x))).toBeLessThanOrEqual(
        0.67
      )
    }

    const extrusions = meshes.filter((m) => m.geometry instanceof THREE.ExtrudeGeometry)
    expect(extrusions.length).toBe(3) // cabinet, tube hump, bezel
    const cabinet = extrusions.find(
      (m) => (m.material as THREE.MeshStandardMaterial).color.getHex() === woodHex
    )!
    expect(cabinet).toBeDefined()
    cabinet.geometry.computeBoundingBox()
    const cabDepth = cabinet.geometry.boundingBox!.max.z - cabinet.geometry.boundingBox!.min.z
    expect(cabDepth).toBeGreaterThan(0.3) // CRT depth, not a 4.5cm board

    // Screen is self-lit (visible in the dark void), below the bloom threshold,
    // and recessed behind the bezel's front face so the bezel actually frames it.
    const screen = meshes.find(
      (m) => m.geometry instanceof THREE.PlaneGeometry && (m.geometry as THREE.PlaneGeometry).parameters.width > 1
    )!
    expect(screen).toBeDefined()
    const screenMat = screen.material as THREE.MeshBasicMaterial
    expect(screenMat.isMeshBasicMaterial).toBe(true)
    expect(screenMat.color.r).toBeLessThanOrEqual(1)
    expect(screenMat.blending).not.toBe(THREE.AdditiveBlending)

    const bezel = extrusions.find(
      (m) => (m.material as THREE.MeshStandardMaterial).color.getHex() === 0x282c33
    )!
    expect(bezel).toBeDefined()
    bezel.geometry.computeBoundingBox()
    const bezelFront = bezel.position.z + bezel.geometry.boundingBox!.max.z
    expect(screen.position.z).toBeLessThan(bezelFront - 0.03)
  })

  it('grounds the TV on the cart and the cart on the rails', () => {
    const root = createWindowSeries()
    const cart = root.group.children.find((c) => c.name === 'tv-cart') as THREE.Group
    const railGroup = root.group.children.find((c) => c.name === 'rail') as THREE.Group
    root.group.updateMatrixWorld(true)

    const world = new THREE.Vector3()
    const wheelMeshes = cart.children.filter(
      (c) =>
        (c as THREE.Mesh).isMesh &&
        (c as THREE.Mesh).geometry instanceof THREE.CylinderGeometry &&
        ((c as THREE.Mesh).material as THREE.MeshStandardMaterial).color.getHex() === 0x131417
    ) as THREE.Mesh[]
    expect(wheelMeshes).toHaveLength(4)

    // Rails: two long boxes; wheel centers must line up with the rail pair
    // and the wheel bottoms must rest on the rail tops.
    const rails = railGroup.children.filter(
      (c) =>
        (c as THREE.Mesh).isMesh && (c as THREE.Mesh).geometry instanceof THREE.BoxGeometry
    ) as THREE.Mesh[]
    const longRails = rails.filter(
      (r) => (r.geometry as THREE.BoxGeometry).parameters.width > 1
    )
    expect(longRails).toHaveLength(2)
    const railZs = longRails.map((r) => r.position.z).sort((a, b) => a - b)
    const railTop = longRails[0]!.position.y + (longRails[0]!.geometry as THREE.BoxGeometry).parameters.height / 2
    const wheelRadius = (wheelMeshes[0]!.geometry as THREE.CylinderGeometry).parameters.radiusTop
    const wheelZs: number[] = []
    for (const wheel of wheelMeshes) {
      wheel.getWorldPosition(world)
      wheelZs.push(world.z)
      expect(world.y - wheelRadius).toBeCloseTo(railTop, 5)
    }
    const uniqueWheelZs = [...new Set(wheelZs.map((z) => z.toFixed(4)))]
      .map(Number)
      .sort((a, b) => a - b)
    expect(uniqueWheelZs).toHaveLength(2)
    for (let i = 0; i < 2; i++) {
      expect(uniqueWheelZs[i]!).toBeCloseTo(railZs[i]!, 3)
    }

    // The pedestal neck bridges the top shelf and the cabinet bottom (no gap).
    const neck = cart.children.find(
      (c) =>
        (c as THREE.Mesh).isMesh &&
        (c as THREE.Mesh).geometry instanceof THREE.BoxGeometry &&
        (c as THREE.Mesh).geometry.parameters.width === 0.44
    ) as THREE.Mesh
    expect(neck).toBeDefined()
    const neckH = (neck.geometry as THREE.BoxGeometry).parameters.height
    const neckWorldY = cart.position.y + neck.position.y
    const cabinet = cart.children.find(
      (c) =>
        (c as THREE.Mesh).isMesh &&
        (c as THREE.Mesh).geometry instanceof THREE.ExtrudeGeometry &&
        ((c as THREE.Mesh).material as THREE.MeshStandardMaterial).color.getHex() === 0x7d5738
    ) as THREE.Mesh
    expect(cabinet).toBeDefined()
    cabinet.geometry.computeBoundingBox()
    const cabBottom = cabinet.position.y + cabinet.geometry.boundingBox!.min.y
    const cabTop = cabinet.position.y + cabinet.geometry.boundingBox!.max.y
    expect(neckWorldY + neckH / 2).toBeGreaterThan(cabBottom) // reaches into cabinet
    // pedestal base sits on the top shelf (surface y = 1.14) and is 0.05 tall
    expect(neckWorldY - neckH / 2).toBeLessThan(1.19) // reaches into pedestal base
    expect(neckWorldY - neckH / 2).toBeGreaterThan(1.14) // stays above the shelf
    expect(cabTop).toBeGreaterThan(2.0)

    root.dispose()
  })

  it('TV text scrolls via the keyboard/touch API and exposes the company link', () => {
    const localRig = createWindowSeries()
    const centerX = localRig.layout.windowCentersX[0]!
    for (let i = 0; i < 240; i++) localRig.update(centerX, i * 0.016, 0.016)
    expect(localRig.activeIndex).toBe(0)
    expect(localRig.activeTvLink()).toBe(windowItems[0]!.link)
    expect(() => localRig.scrollActiveTvText(1)).not.toThrow()
    expect(() => localRig.scrollActiveTvText(-1)).not.toThrow()
    expect(localRig.activeTvLink()).toBe(windowItems[0]!.link)
    localRig.dispose()
  })

  it('separates the TV from the night sky without any halo gimmick', () => {
    const cart = rig.group.children.find((c) => c.name === 'tv-cart') as THREE.Group
    // No additive halo planes — separation comes from the self-lit screen and
    // the warm-lit walnut/steel furniture around it.
    cart.traverse((c) => {
      const mesh = c as THREE.Mesh
      if (
        mesh.isMesh &&
        mesh.material instanceof THREE.MeshBasicMaterial &&
        mesh.material.map === null
      ) {
        expect(mesh.material.blending).not.toBe(THREE.AdditiveBlending)
      }
    })

    // The steel cart frame stays dark and neutral — no warm cast that could
    // bloom into a hotspot over the screen text.
    const frameMats = new Set<THREE.MeshStandardMaterial>()
    cart.traverse((c) => {
      const mesh = c as THREE.Mesh
      if (
        mesh.isMesh &&
        mesh.material instanceof THREE.MeshStandardMaterial &&
        mesh.material.color.getHex() === 0x59606b
      ) {
        frameMats.add(mesh.material)
      }
    })
    expect(frameMats.size).toBe(1)
    for (const barMat of frameMats) {
      const lum = 0.2126 * barMat.color.r + 0.7152 * barMat.color.g + 0.0722 * barMat.color.b
      expect(lum).toBeLessThan(0.25)
      // No warm cast: red channel must not exceed blue
      expect(barMat.color.r).toBeLessThanOrEqual(barMat.color.b)
    }
  })

  it('dims the recessed string light in when standing in front of a window', () => {
    const localRig = createWindowSeries() // fresh rig — keeps the shared one untouched
    const cx0 = localRig.layout.windowCentersX[0]

    // Before approach: bulbs dark, light at its idle floor so the cart stays
    // readable from anywhere in the gallery (it used to be fully off).
    expect(localRig.windows[0].bulbMaterial.emissiveIntensity).toBeCloseTo(0, 2)
    expect(localRig.glowLight.intensity).toBeGreaterThan(0)
    expect(localRig.glowLight.intensity).toBeLessThan(1.0)

    for (let i = 0; i < 200; i++) localRig.update(cx0, i * 0.016, 0.016) // ~3.2s approach
    expect(localRig.windows[0].bulbMaterial.emissiveIntensity).toBeGreaterThan(1.9)
    expect(localRig.glowLight.intensity).toBeGreaterThan(3.0)
    // Wide range + room-side placement so the glow wraps the TV frame corners
    expect(localRig.glowLight.distance).toBeGreaterThanOrEqual(5.0)
    // The pooled light follows the active window rather than each window owning one
    expect(localRig.glowLight.position.x).toBeCloseTo(cx0, 3)

    // Bulbs are recessed INSIDE the window opening (behind the glass plane)
    localRig.group.updateMatrixWorld(true)
    const world = new THREE.Vector3()
    const bulbMatrix = new THREE.Matrix4()
    for (const win of localRig.windows) {
      win.glassMesh.getWorldPosition(world)
      const glassZ = world.z
      const bulbs = win.group.children.find(
        (c) => (c as THREE.InstancedMesh).isInstancedMesh
      ) as THREE.InstancedMesh
      expect(bulbs).toBeDefined()
      bulbs.getMatrixAt(0, bulbMatrix)
      const p = new THREE.Vector3().setFromMatrixPosition(bulbMatrix)
      win.group.localToWorld(p)
      expect(p.z).toBeLessThan(glassZ) // behind the glass
      expect(p.z).toBeGreaterThan(-environmentConfig.room.depth / 2 - 0.2) // within the reveal
    }

    // Other windows stay dark
    expect(localRig.windows[1].bulbMaterial.emissiveIntensity).toBeLessThan(0.05)
    localRig.dispose()
  })

  it('never parks the idle glow light over the poster gallery', () => {
    const localRig = createWindowSeries()
    // Player stands in the main corridor, far from every window: every window
    // glow damps to zero, so the pooled light must park beside the cart
    // INSIDE the window zone — never back at x≈0, where the skill-poster
    // gallery hangs on the same wall plane (it would backlight the frames).
    for (let i = 0; i < 300; i++) localRig.update(2, i * 0.016, 0.016) // ~4.8s away
    expect(localRig.glowLight.position.x).toBeLessThanOrEqual(localRig.layout.zoneStartX + 1e-3)
    expect(localRig.glowLight.position.x).toBeGreaterThanOrEqual(localRig.layout.zoneEndX - 1e-3)
    // still carrying its idle floor so the parked cart stays readable
    expect(localRig.glowLight.intensity).toBeGreaterThan(0)
    expect(localRig.glowLight.intensity).toBeLessThan(1.0)
    localRig.dispose()
  })

  it('rides the rail with the TV cart (backlight hard-attached to the cart)', () => {
    const localRig = createWindowSeries()
    const cx0 = localRig.layout.windowCentersX[0]
    const cx1 = localRig.layout.windowCentersX[1]
    // Stand at window 1 just long enough for the cart to start gliding west:
    // mid-glide, it has left window 0 but not yet settled at window 1.
    for (let i = 0; i < 24; i++) localRig.update(cx1, i * 0.016, 0.016) // ~0.38s
    expect(Math.abs(localRig.cartX - cx0)).toBeGreaterThan(0.2)
    expect(Math.abs(localRig.cartX - cx1)).toBeGreaterThan(0.2)
    // The backlight rides WITH the cart, wherever it is on the rail
    expect(localRig.glowLight.position.x).toBeCloseTo(localRig.cartX, 6)
    // The stage's static matrix bake must never freeze the light: it moves
    // every frame, so it must be flagged dynamic (matrixAutoUpdate stays on).
    expect(localRig.glowLight.userData.dynamic).toBe(true)
    expect(localRig.glowLight.matrixAutoUpdate).toBe(true)
    localRig.dispose()
  })

  it('starts parked at the first window displaying static', () => {
    expect(rig.screenState).toBe('static')
    expect(rig.activeIndex).toBe(-1)
    expect(rig.cartX).toBeCloseTo(rig.layout.windowCentersX[0], 5)
  })

  it('tunes the TV from static to the window content when the player arrives', () => {
    const cx0 = rig.layout.windowCentersX[0]
    step(240, cx0) // ~3.8s: travel is already settled → transition → content
    expect(rig.activeIndex).toBe(0)
    expect(rig.cartX).toBeCloseTo(cx0, 3)
    expect(rig.screenState).toBe('content')
  })

  it('rolls the cart to the next window with static while traveling, then content', () => {
    const cx1 = rig.layout.windowCentersX[1]
    step(4, cx1) // first frames of travel
    expect(rig.screenState).toBe('static') // static during travel
    expect(rig.cartX).not.toBeCloseTo(cx1, 2) // still gliding

    step(300, cx1) // plenty of time to settle + tune in
    expect(rig.activeIndex).toBe(1)
    expect(rig.cartX).toBeCloseTo(cx1, 3)
    expect(rig.screenState).toBe('content')
  })

  it('returns to static when the player walks away', () => {
    step(30, rig.layout.windowCentersX[1] + 5)
    expect(rig.activeIndex).toBe(-1)
    expect(rig.screenState).toBe('static')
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
