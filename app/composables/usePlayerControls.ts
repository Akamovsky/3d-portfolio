import { onBeforeUnmount, onMounted, type Ref } from 'vue'
import { moveCommand, resetMoveCommand } from '~/utils/input/moveInput'
import { isTouchOnlyDevice } from '~/utils/input/touchControls'
import { updatePlayerLook } from '~/utils/three/player/look'
import { playerConfig } from '~/config/three/player.config'
import { useTvState } from '~/stores/tvState'
import { resumeAudio } from '~/utils/audio/sfx'
import { createPlayerActions } from '~/composables/playerActions'
import type { ThreeSceneInstance } from '~/composables/useThreeScene'

const MOVE_KEYS: Record<string, 'forward' | 'backward' | 'left' | 'right'> = {
  KeyW: 'forward',
  KeyS: 'backward',
  KeyA: 'left',
  KeyD: 'right'
}

const SPRINT_KEYS = new Set(['ShiftLeft', 'ShiftRight'])

/**
 * Action surface shared by the desktop handlers and the touch controls.
 * One implementation per gesture, so the touch ACT button can never drift
 * from click/E semantics (the "tests green but nothing in app" class):
 * the pointer handlers add their pointer-lock gates on top of these.
 */
export interface PlayerControlActions {
  /** Context action for the touch ACT button (crate open > paper > primary). */
  contextAction: () => void
  /** The locked-pointer left-click branch (crate/social/flashlight). */
  primaryAction: () => void
  /** The E-key branch (close crate, else pick up / put back the paper). */
  interactAction: () => void
  /** Open the open crate's project link (touch link pill). */
  openBoxLink: () => void
  /** Drag-to-look delta in px (touch look sensitivity applied). */
  lookBy: (dxPx: number, dyPx: number) => void
  /** Scroll the active window's TV text (touch TV buttons). */
  scrollTv: (direction: 1 | -1) => void
  /** Open the active window's company link (touch TV Visit button). */
  openTvLink: () => void
}

/**
 * DOM input wiring for desktop pointer-lock/keyboard and the touch look
 * surface. Action semantics live in `playerActions.ts`; this file owns only
 * event listeners, pointer-lock gating and touch drag look/scroll gestures.
 */
export function usePlayerControls(
  target: Ref<HTMLElement | null>,
  instance: Ref<ThreeSceneInstance | null>
): PlayerControlActions {
  const actions = createPlayerActions(instance)
  let attached = false
  let tvScrollAccumulator = 0

  function onKeyDown(event: KeyboardEvent): void {
    resumeAudio()

    if (SPRINT_KEYS.has(event.code)) {
      moveCommand.sprint = true
    }

    const move = MOVE_KEYS[event.code]
    if (move) {
      moveCommand[move] = true
      return
    }

    // Project link while a crate is open, or TV text scrolling / link while
    // standing in front of a window.
    if (event.code === 'ArrowDown' || event.code === 'ArrowUp') {
      actions.scrollActiveTv(event.code === 'ArrowDown' ? 1 : -1)
      return
    }
    if (event.code === 'Enter') {
      if (actions.openActiveProjectLink()) return
      if (actions.openActiveTvLink()) return
      return
    }

    if (event.code === 'KeyF' && !event.repeat) {
      if (document.pointerLockElement !== target.value) return
      actions.activateDeviceToggle()
      return
    }

    if (event.code === playerConfig.interactKey && !event.repeat) {
      if (document.pointerLockElement !== target.value) return
      actions.activateInteract()
    }
  }

  function onKeyUp(event: KeyboardEvent): void {
    if (SPRINT_KEYS.has(event.code)) {
      moveCommand.sprint = false
    }
    const move = MOVE_KEYS[event.code]
    if (move) moveCommand[move] = false
  }

  function onMouseMove(event: MouseEvent): void {
    if (document.pointerLockElement !== target.value) return
    const ctx = instance.value
    if (!ctx) return
    updatePlayerLook(
      ctx.player.look,
      event.movementX * playerConfig.lookSensitivity,
      event.movementY * playerConfig.lookSensitivity
    )
  }

  function onPointerDown(event: PointerEvent): void {
    resumeAudio()
    if (event.button !== 0) return
    // UI chrome inside the container (help button, sound toggle,
    // brightness slider…) must never fall through to scene clicks or
    // pointer lock — clicking a button would otherwise capture the
    // cursor for looking.
    const eventTarget = event.target as Element | null
    if (eventTarget?.closest?.('button, input, select, textarea, a')) return
    const el = target.value
    if (!el) return
    event.preventDefault()

    if (document.pointerLockElement !== el) {
      // Touch devices have no pointer lock to take — and must never try:
      // the touch layer owns the gesture, this handler stays desktop-only.
      // The request can also reject asynchronously (re-lock cooldown), so
      // swallow both sync throws and promise rejections.
      if (!isTouchOnlyDevice()) {
        try {
          const pending = el.requestPointerLock() as unknown
          if (pending instanceof Promise) pending.catch(() => {})
        } catch {
          // Not locked; the next click retries.
        }
      }
      return
    }

    actions.activatePrimary()
  }

  function onPointerLockChange(): void {
    if (document.pointerLockElement !== target.value) {
      resetMoveCommand()
    }
  }

  function onWheel(event: WheelEvent): void {
    if (document.pointerLockElement !== target.value) return
    // Only vertical wheel: one detent ≈ one brightness step.
    if (event.deltaY === 0) return
    event.preventDefault()
    actions.adjustBrightness(event.deltaY < 0 ? 1 : -1)
  }

  function attach(el: HTMLElement): void {
    el.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('keyup', onKeyUp)
    document.addEventListener('mousemove', onMouseMove)
    document.addEventListener('wheel', onWheel, { passive: false })
    document.addEventListener('pointerlockchange', onPointerLockChange)
    attached = true
  }

  function detach(): void {
    if (!attached) return
    if (target.value) target.value.removeEventListener('pointerdown', onPointerDown)
    document.removeEventListener('keydown', onKeyDown)
    document.removeEventListener('keyup', onKeyUp)
    document.removeEventListener('mousemove', onMouseMove)
    document.removeEventListener('wheel', onWheel)
    document.removeEventListener('pointerlockchange', onPointerLockChange)
    attached = false
    resetMoveCommand()
  }

  onMounted(() => {
    if (target.value) attach(target.value)
  })

  onBeforeUnmount(detach)

  return {
    contextAction: actions.activateContext,
    primaryAction: actions.activatePrimary,
    interactAction: actions.activateInteract,
    openBoxLink: () => {
      actions.openActiveProjectLink()
    },
    scrollTv: actions.scrollActiveTv,
    openTvLink: () => {
      actions.openActiveTvLink()
    },
    lookBy: (dxPx: number, dyPx: number) => {
      const ctx = instance.value
      if (!ctx) return
      // Mostly-vertical drags in front of a window scroll the TV text
      // instead of pitching the view (the screen is at eye height there).
      if (
        useTvState().activeWindow.value !== null &&
        Math.abs(dyPx) > Math.abs(dxPx) * 1.5
      ) {
        tvScrollAccumulator += dyPx
        while (tvScrollAccumulator <= -40) {
          ctx.environment.windows.scrollActiveTvText(1)
          tvScrollAccumulator += 40
        }
        while (tvScrollAccumulator >= 40) {
          ctx.environment.windows.scrollActiveTvText(-1)
          tvScrollAccumulator -= 40
        }
        return
      }
      tvScrollAccumulator = 0
      const sensitivity = playerConfig.touch.lookSensitivity
      updatePlayerLook(ctx.player.look, dxPx * sensitivity, dyPx * sensitivity)
    }
  }
}
