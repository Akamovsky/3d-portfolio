import { afterEach, describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { windowItems } from '~~/content/windows'
import { environmentConfig } from '~/config/three/environment.config'
import { QUALITY_STORAGE_KEY } from '~/config/three/quality.config'
import { createWindowSeries } from '~/utils/three/objects/windows/createWindows'
import { resetQualityState, setQualitySetting } from '~/stores/qualityState'

afterEach(() => {
  try {
    window.localStorage.removeItem(QUALITY_STORAGE_KEY)
  } catch {
    // jsdom storage may be unavailable
  }
  resetQualityState()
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

describe('window gallery (Low tier)', () => {
  it('uses a Lambert rail and culls the pooled glow light outside the gallery range', () => {
    setQualitySetting('low')
    const localRig = createWindowSeries()
    const railGroup = localRig.group.children.find((c) => c.name === 'rail') as THREE.Group
    const railMesh = railGroup.children.find(
      (c) =>
        (c as THREE.Mesh).isMesh &&
        (c as THREE.Mesh).geometry instanceof THREE.BoxGeometry &&
        ((c as THREE.Mesh).geometry as THREE.BoxGeometry).parameters.width > 1
    ) as THREE.Mesh
    expect(railMesh).toBeDefined()
    expect(railMesh.material instanceof THREE.MeshLambertMaterial).toBe(true)
    // Low hides the pooled light until the player approaches the gallery.
    expect(localRig.glowLight.visible).toBe(false)

    let frame = 0
    const update = (playerX: number) =>
      localRig.update(playerX, frame++ * 0.016, 0.016)
    update(2) // main corridor / spawn
    expect(localRig.glowLight.visible).toBe(false)

    update(localRig.layout.windowCentersX[0]!) // standing at the first window
    expect(localRig.glowLight.visible).toBe(true)

    update(localRig.layout.zoneEndX - 3) // deep in the archive room
    expect(localRig.glowLight.visible).toBe(false)

    update(localRig.layout.windowCentersX[0]!)
    expect(localRig.glowLight.visible).toBe(true)
    localRig.dispose()
  })
})
