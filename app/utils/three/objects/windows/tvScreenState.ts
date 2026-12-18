import * as THREE from 'three'
import { CONTENT_VISIBLE_LINES, type TvContentScreen } from './tvContentTexture'

export type ScreenState = 'static' | 'transition' | 'content'

const TRANSITION_DURATION = 0.45
const STATIC_CYCLE_INTERVAL = 0.085

export interface TvScreenController {
  /** Advances the static → transition → content state machine one frame. */
  update: (nearest: number, settled: boolean, dt: number) => void
  /** Scrolls the active channel's texture by one step (3 lines). */
  scrollActiveTvText: (direction: 1 | -1) => void
  readonly screenState: ScreenState
  readonly activeIndex: number
}

/**
 * Screen state machine for the gallery CRT: analog static while the cart
 * travels / nobody is in front, a glitch tune-in transition when the cart
 * settles on a window, then that window's scrollable content texture.
 */
export function createTvScreenController(options: {
  staticFrames: THREE.CanvasTexture[]
  screens: TvContentScreen[]
  screenMaterial: THREE.MeshBasicMaterial
}): TvScreenController {
  const { staticFrames, screens, screenMaterial } = options

  // The screen always keeps a texture assigned (never null → no shader
  // program swaps mid-frame). Fallback: the first static frame.
  const firstStaticFrame = staticFrames[0]
  if (firstStaticFrame) {
    screenMaterial.map = firstStaticFrame
    screenMaterial.needsUpdate = true
  }

  let state: ScreenState = 'static'
  let activeIndex = -1
  let transitionT = 0
  let transitionWindow = -1
  let staticCycleT = 0
  let staticIdx = 0
  let glitchSwapT = 0
  let glitchShowContent = false
  const scrollOffsets: number[] = screens.map(() => 0)

  function contentTexOf(index: number): THREE.Texture | null {
    return screens[index]?.texture ?? staticFrames[0] ?? null
  }

  function setScreenMap(tex: THREE.Texture | null): void {
    if (tex === screenMaterial.map) return
    const wasNull = screenMaterial.map === null
    screenMaterial.map = tex
    if (wasNull !== (tex === null)) screenMaterial.needsUpdate = true
  }

  function update(nearest: number, settled: boolean, dt: number): void {
    activeIndex = nearest

    if (nearest >= 0 && settled) {
      if (state === 'content' && transitionWindow === nearest) {
        // Holding steady on this window's content.
        return
      }
      // Tune in: static burst → alternating roll → content settles.
      if (transitionWindow !== nearest) {
        transitionT = 0
        transitionWindow = nearest
        glitchSwapT = 0
        glitchShowContent = false
      }
      state = 'transition'
      transitionT += dt
      const content = contentTexOf(nearest)

      if (transitionT < 0.18) {
        // Phase 1 — rapid static burst with horizontal jitter
        glitchSwapT += dt
        if (staticFrames.length && glitchSwapT > 0.045) {
          glitchSwapT = 0
          staticIdx = (staticIdx + 1) % staticFrames.length
          setScreenMap(staticFrames[staticIdx] ?? null)
        }
        if (screenMaterial.map) screenMaterial.map.offset.x = (Math.random() - 0.5) * 0.05
      } else if (transitionT < TRANSITION_DURATION - 0.12) {
        // Phase 2 — alternating content/static roll-in
        glitchSwapT += dt
        if (glitchSwapT > 0.05) {
          glitchSwapT = 0
          glitchShowContent = !glitchShowContent
        }
        const tex = glitchShowContent && content ? content : staticFrames[staticIdx] ?? content
        setScreenMap(tex)
        if (screenMaterial.map) screenMaterial.map.offset.x = (Math.random() - 0.5) * 0.03
      } else {
        // Phase 3 — content locked with a vertical roll settling
        if (content) {
          setScreenMap(content)
          const roll = Math.max(0, (TRANSITION_DURATION - transitionT) / 0.12)
          content.offset.y = roll * 1.5
        } else if (staticFrames.length) {
          setScreenMap(staticFrames[staticIdx] ?? null)
        }
      }

      if (transitionT >= TRANSITION_DURATION) {
        state = 'content'
        if (content) content.offset.set(0, 0)
        setScreenMap(content)
      }
      return
    }

    // Traveling between windows or nobody in front → analog static.
    if (state !== 'static') {
      state = 'static'
      transitionWindow = -1
    }
    staticCycleT += dt
    if (staticCycleT >= STATIC_CYCLE_INTERVAL) {
      staticCycleT = 0
      if (staticFrames.length) {
        staticIdx = (staticIdx + 1) % staticFrames.length
        const tex = staticFrames[staticIdx]
        if (tex) {
          tex.offset.x = 0
          setScreenMap(tex)
        }
      }
    }
  }

  function scrollActiveTvText(direction: 1 | -1): void {
    const i = activeIndex
    if (i < 0) return
    const screen = screens[i]
    if (!screen || !screen.texture) return
    const total = screen.totalLines()
    const maxOffset = Math.max(0, total - CONTENT_VISIBLE_LINES)
    const current = scrollOffsets[i] ?? 0
    scrollOffsets[i] = Math.min(maxOffset, Math.max(0, current + direction * 3))
    screen.redraw(scrollOffsets[i] ?? 0)
  }

  return {
    update,
    scrollActiveTvText,
    get screenState(): ScreenState {
      return state
    },
    get activeIndex(): number {
      return activeIndex
    }
  }
}
