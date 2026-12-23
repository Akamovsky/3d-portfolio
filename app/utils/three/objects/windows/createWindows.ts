import * as THREE from 'three'
import {
  windowsLayoutConfig,
  type WindowItem
} from '~~/content/windows'
import { getWindowItems, type ContentLocale } from '~~/content/localized'
import { activeContentLocale } from '~/utils/contentLocale'
import { computeWindowLayout, type WindowLayout } from '~/utils/three/layout/windowLayout'
import { createBroadcastCart, CART_WHEEL_RADIUS } from './createBroadcastCart'
import { createCartRail, CART_Z_OFF } from './cartRail'
import {
  BULB_EMISSIVE,
  GLOW_LIGHT_COLOR,
  GLOW_LIGHT_DISTANCE,
  GLOW_LIGHT_IDLE_FLOOR,
  GLOW_LIGHT_INTENSITY,
  GLOW_LIGHT_Z_OFF
} from './constants'
import { createStaticFrames } from './staticFrames'
import { createTitleTexture } from './titleTexture'
import { createTvContentScreen } from './tvContentTexture'
import { createTvScreenController, type ScreenState } from './tvScreenState'
import { createWindowFrames, type WindowInstance } from './windowFrames'
import { isLowGraphics } from '~/utils/three/materialQuality'
import { isWindowGlowInRange } from '~/utils/three/tickDecisions'

export interface WindowSeriesRig {
  group: THREE.Group
  layout: WindowLayout
  windows: WindowInstance[]
  update: (playerX: number, time: number, dt: number) => void
  readonly screenState: ScreenState
  readonly cartX: number
  readonly activeIndex: number
  /** The single pooled window light, repositioned to whichever window is active. */
  readonly glowLight: THREE.PointLight
  /** Scrolls the active window's TV text by one step (3 lines). */
  scrollActiveTvText: (direction: 1 | -1) => void
  /** Company link of the active window, if any. */
  activeTvLink: () => string | null
  dispose: () => void
}

const CART_LAMBDA = 3.0 // damping rate of the cart-follow animation
const SETTLE_EPSILON = 0.05
const ACTIVATION_RADIUS = 1.05 // |playerX - window center| trigger distance

/**
 * Data-driven window gallery: framed openings along the second hallway's
 * north wall, each with a text-only title decal, plus a CRT monitor on a
 * walnut cart that rolls along a rail mounted in the void behind the windows.
 *
 * The cart's TV displays analog static by default. When the player stands in
 * front of a window, the cart glides into position in front of it and the
 * screen tunes from static into that window's content through a glitch
 * transition. All content is read from `windowItems`.
 *
 * Pieces live next to this orchestrator in `objects/windows/`:
 * - `windowFrames.ts` window geometry, glass, title decals and string lights
 * - `tvContentTexture.ts` article texture drawing, wrapping and scrolling
 * - `staticFrames.ts` analog static frames
 * - `titleTexture.ts` transparent signage decal texture
 * - `tvScreenState.ts` static → transition → content state machine
 * - `cartRail.ts` rail + ties; `createBroadcastCart.ts` cart/CRT geometry
 */
export function createWindowSeries(
  items: WindowItem[] = getWindowItems(activeContentLocale()),
  locale: ContentLocale = activeContentLocale()
): WindowSeriesRig {
  const layout = computeWindowLayout(items, windowsLayoutConfig)
  const group = new THREE.Group()
  group.name = 'windows'

  const disposables: Array<{ dispose: () => void }> = []

  // -------------------------------------------------------------------------
  // Materials — everything tuned to blend into the dark environment.
  // Frames use the exact matte plaster tone of the baseboard/crown family so
  // they read as part of the wall architecture instead of dropped-in metal.
  // -------------------------------------------------------------------------
  const low = isLowGraphics()
  const frameMaterial = new THREE.MeshLambertMaterial({ color: 0x242426 })
  const railMaterial = low
    ? new THREE.MeshLambertMaterial({ color: 0x111318 })
    : new THREE.MeshStandardMaterial({
        color: 0x111318,
        roughness: 0.55,
        metalness: 0.65
      })
  const tieMaterial = new THREE.MeshLambertMaterial({ color: 0x141519 })
  const screenMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff })
  const glassMaterial = new THREE.MeshBasicMaterial({
    // Optically clear pane — the anti-glare contract. Fully unlit and fully
    // transparent: the window glow light sits 3.5cm in front of this glass at
    // its center, and decay-2 irradiance at that range is enormous, so any
    // lit material would render a blown radial blob over the TV. Fog is off
    // too: MeshBasicMaterial defaults to fog: true, which tinted the pane
    // blue-grey against the black starfield behind it and read as a visible
    // sheet of glass over the sky. The mesh stays in the scene for structure.
    color: 0x000000,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false
  })

  disposables.push(frameMaterial, railMaterial, tieMaterial, screenMaterial, glassMaterial)

  // -------------------------------------------------------------------------
  // Screen textures: shared analog-static frames + per-window content screens
  // + per-window signage decal textures. Canvas work is null-guarded for
  // headless/jsdom test environments.
  // -------------------------------------------------------------------------
  const staticFrames = createStaticFrames()
  const screens = items.map((item, i) => createTvContentScreen(item.content, i, locale))
  const titleTextures = items.map((item) =>
    createTitleTexture(item.title, item.content.accentColor, locale)
  )

  const screenController = createTvScreenController({
    staticFrames,
    screens,
    screenMaterial
  })

  // -------------------------------------------------------------------------
  // Window groups: matte plaster frames + clear glass + title decals + string
  // lights, built per configured item.
  // -------------------------------------------------------------------------
  const windows = createWindowFrames({
    layout,
    items,
    group,
    frameMaterial,
    glassMaterial,
    titleTextures,
    disposables
  })

  // -------------------------------------------------------------------------
  // Pooled window glow light.
  //
  // Only the window the player stands in front of is ever lit (the update loop
  // ramps one glow value to 1; the rest stay 0). One light repositioned to the
  // active window gives identical visuals for a fixed per-fragment light cost
  // regardless of how many windows exist.
  // -------------------------------------------------------------------------
  const face = layout.northWallFaceZ
  const glowLight = new THREE.PointLight(
    GLOW_LIGHT_COLOR,
    GLOW_LIGHT_INTENSITY * GLOW_LIGHT_IDLE_FLOOR,
    GLOW_LIGHT_DISTANCE,
    2
  )
  // Initial parking spot: the first window's center — NEVER x=0, where the
  // main corridor's skill-poster gallery hangs on the same wall plane. An
  // idle glow light parked there bleeds warm light out from behind the
  // picture frames.
  glowLight.position.set(
    layout.windowCentersX[0] ?? layout.zoneStartX,
    layout.centerY,
    face + GLOW_LIGHT_Z_OFF
  )
  glowLight.castShadow = false
  // Low hides the glow outside the gallery range (see update) to keep its
  // point-light slot out of the corridor/room fragment loops.
  glowLight.visible = !low
  // Moves every frame (rides the cart) — must be flagged dynamic so the
  // stage's static matrix bake leaves matrixAutoUpdate enabled. Without this
  // flag its matrixWorld freezes at the bake pose and every per-frame position
  // write is silently discarded (the light never follows the TV).
  glowLight.userData.dynamic = true
  group.add(glowLight)
  for (const win of windows) win.glowLight = glowLight

  // Twin rail + cross ties in the void behind the wall.
  const railGroup = createCartRail(layout, face, railMaterial, tieMaterial, disposables)
  group.add(railGroup)

  // -------------------------------------------------------------------------
  // The broadcast monitor cart: a walnut plinth with a CRT-style broadcast
  // monitor on casters. Marked dynamic so the stage's static matrix bake
  // leaves it transform-animated.
  // -------------------------------------------------------------------------
  const cartRig = createBroadcastCart(screenMaterial, locale)
  const cartRoot = cartRig.root
  group.add(cartRoot)
  disposables.push(cartRig)
  const wheels = cartRig.wheels

  const initialCartX = layout.windowCentersX[0] ?? 0
  cartRoot.position.set(initialCartX, 0, face + CART_Z_OFF)

  // -------------------------------------------------------------------------
  // Animation state
  // -------------------------------------------------------------------------
  let activeIndex = -1
  let cartX = initialCartX
  let wheelSpin = 0
  const windowGlow = windows.map(() => 0)

  /**
   * Per-frame driver: proximity detection → cart-follow animation →
   * screen state machine (delegated) → per-window string-light glow and the
   * pooled backlight riding the cart.
   */
  function update(playerX: number, _time: number, dt: number): void {
    if (layout.count === 0) return

    // 1. Nearest window within the activation radius
    let nearest = -1
    let nearestDist = Infinity
    for (let i = 0; i < layout.count; i++) {
      const centerX = layout.windowCentersX[i]
      if (centerX === undefined) continue
      const d = Math.abs(playerX - centerX)
      if (d <= ACTIVATION_RADIUS && d < nearestDist) {
        nearestDist = d
        nearest = i
      }
    }
    activeIndex = nearest
    const nearestX = nearest >= 0 ? layout.windowCentersX[nearest] : undefined

    // 2. Cart glides toward the active window (damped, frame-rate independent)
    const prevX = cartX
    if (nearestX !== undefined) {
      cartX = THREE.MathUtils.damp(cartX, nearestX, CART_LAMBDA, dt)
      if (Math.abs(cartX - nearestX) < SETTLE_EPSILON) {
        cartX = nearestX
      }
    }
    cartRoot.position.x = cartX
    wheelSpin += (cartX - prevX) / CART_WHEEL_RADIUS
    for (const wheel of wheels) wheel.rotation.z = wheelSpin

    const settled = nearestX !== undefined && Math.abs(cartX - nearestX) < SETTLE_EPSILON

    // 3. Screen state machine
    screenController.update(nearest, settled, dt)

    // 4. Recessed string lighting: the bulb emissive fades in per window (that
    // is a material property, so it stays per-window), while the actual point
    // light is a single pooled instance that follows the active window.
    for (let i = 0; i < layout.count; i++) {
      const win = windows[i]
      const glow = windowGlow[i]
      if (!win || glow === undefined) continue
      const target = i === nearest ? 1 : 0
      const nextGlow = THREE.MathUtils.damp(glow, target, 5, dt)
      windowGlow[i] = nextGlow
      win.bulbMaterial.emissiveIntensity = BULB_EMISSIVE * nextGlow
    }

    // The pooled light is the TV's backlight, so it is HARD-ATTACHED to the
    // cart: it rides the rail with the TV itself — mid-glide, parked, idle —
    // instead of sitting on a window the cart has already left. Only the
    // intensity is window-driven: idle floor, ramping to full at the active.
    let brightestGlow = 0
    for (let i = 0; i < layout.count; i++) {
      const glow = windowGlow[i]
      if (glow !== undefined && glow > brightestGlow) brightestGlow = glow
    }
    glowLight.position.x = cartX
    glowLight.intensity = GLOW_LIGHT_INTENSITY * Math.max(GLOW_LIGHT_IDLE_FLOOR, brightestGlow)
    if (low) {
      glowLight.visible = isWindowGlowInRange(playerX, layout.zoneStartX, layout.zoneEndX)
    }
  }

  function activeTvLink(): string | null {
    const i = screenController.activeIndex
    return i >= 0 ? (items[i]?.link ?? null) : null
  }

  function dispose(): void {
    for (const tex of staticFrames) tex.dispose()
    for (const screen of screens) screen.texture?.dispose()
    for (const tex of titleTextures) tex?.dispose()
    for (const d of disposables) d.dispose()
  }

  return {
    group,
    layout,
    windows,
    update,
    get screenState(): ScreenState {
      return screenController.screenState
    },
    get cartX(): number {
      return cartX
    },
    get activeIndex(): number {
      return activeIndex
    },
    get glowLight(): THREE.PointLight {
      return glowLight
    },
    scrollActiveTvText: screenController.scrollActiveTvText,
    activeTvLink,
    dispose
  }
}
