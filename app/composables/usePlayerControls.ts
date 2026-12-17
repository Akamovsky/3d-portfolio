import { onBeforeUnmount, onMounted, type Ref } from 'vue'
import { moveCommand, resetMoveCommand } from '~/utils/input/moveInput'
import { isTouchOnlyDevice } from '~/utils/input/touchControls'
import { updatePlayerLook } from '~/utils/three/player/look'
import { playerConfig } from '~/config/three/player.config'
import {
  toggleFlashlight,
  adjustFlashlightBrightness,
  suspendFlashlightForInspection,
  restoreFlashlightAfterInspection
} from '~/stores/flashlightState'
import { tryPickUpPaper, returnPaperToDesk, useInteractionState } from '~/stores/interactionState'
import { openBoxReader, closeBoxReader, useBoxReader } from '~/stores/boxReader'
import { useSocialLinkState } from '~/stores/socialLinkState'
import { useTvState } from '~/stores/tvState'
import { enabledSocialLinks, socialLinkUrl } from '~/config/content/socialLinks.config'
import { activateArrow1 } from '~/stores/neonState'
import { resumeAudio } from '~/utils/audio/sfx'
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
  /** Context action for the touch ACT button (reader > paper > primary). */
  contextAction: () => void
  /** The locked-pointer left-click branch (crate/social/flashlight). */
  primaryAction: () => void
  /** The E-key branch (close reader, else pick up / put back the paper). */
  interactAction: () => void
  /** Drag-to-look delta in px (touch look sensitivity applied). */
  lookBy: (dxPx: number, dyPx: number) => void
}

export function usePlayerControls(
  target: Ref<HTMLElement | null>,
  instance: Ref<ThreeSceneInstance | null>
): PlayerControlActions {
  let attached = false
  let tvScrollAccumulator = 0

  /**
   * The flashlight is holstered while the laser is in hand — its toggle
   * (left-click on empty space, or F) must be dead then: no invisible state
   * flip and, most importantly, no switch click sounding in the archive room.
   */
  function flashlightInHand(): boolean {
    return !instance.value?.laser.equipped
  }

  /** Locked left-click branch. POINTER LOCK STAYS ENGAGED throughout (the
   *  player keeps looking around while reading; E or another click closes
   *  the panel). Touch calls this with no lock at all — same outcomes. */
  /** TV link while standing in front of a window (Enter/E/click/ACT).
   *  Paper context wins — carrying/reaching the paper is never hijacked. */
  function openActiveTvLink(): boolean {
    if (useTvState().activeWindow.value === null) return false
    const { paper, interactable } = useInteractionState()
    if (paper.value === 'held' || interactable.value) return false
    const url = instance.value?.environment?.windows?.activeTvLink()
    if (!url) return false
    window.open(url, '_blank', 'noopener,noreferrer')
    return true
  }

  function scrollActiveTv(direction: 1 | -1): void {
    if (useTvState().activeWindow.value === null) return
    instance.value?.environment?.windows?.scrollActiveTvText(direction)
  }

  function activatePrimary(): void {
    const { paper } = useInteractionState()
    if (paper.value === 'held') return

    const { hovered, open } = useBoxReader()
    if (open.value !== null) {
      closeBoxReader()
      return
    }
    if (hovered.value !== null) {
      openBoxReader(hovered.value)
      return
    }

    // Social plaques: opening the URL stays inside the user gesture
    // (pointerdown on desktop, the ACT button press on touch).
    const social = useSocialLinkState()
    if (social.hovered.value !== null) {
      const url = socialLinkUrl(enabledSocialLinks()[social.hovered.value])
      if (url) window.open(url, '_blank', 'noopener,noreferrer')
      return
    }

    // TV cart buttons under the crosshair win over the flashlight toggle.
    if (openActiveTvLink()) return

    // Empty-space click: with the laser equipped the flashlight is holstered,
    // so this click must be silent and inert (it used to toggle the invisible
    // flashlight and play its switch sound in the archive room).
    if (!flashlightInHand()) return

    toggleFlashlight()
  }

  /** E-key branch, without its pointer-lock gate (handlers add that). */
  function activateInteract(): void {
    if (useBoxReader().open.value !== null) {
      closeBoxReader()
      return
    }
    if (openActiveTvLink()) return
    if (!tryPickUpPaper()) {
      if (returnPaperToDesk()) {
        restoreFlashlightAfterInspection()
        activateArrow1()
      }
    } else {
      suspendFlashlightForInspection()
    }
  }

  /** F-key branch, without its pointer-lock gate (handler adds that). */
  function activateDeviceToggle(): void {
    if (!flashlightInHand()) return
    const { paper } = useInteractionState()
    if (paper.value === 'held') return
    toggleFlashlight()
  }

  /**
   * The touch ACT button: one button, context decides. Priority mirrors
   * what a desktop player would press in each state — E for the paper
   * (click is dead while it is held), click for crates/plaques/light:
   * reader open > paper in reach or held > primary branch.
   */
  function activateContext(): void {
    resumeAudio()
    if (useBoxReader().open.value !== null) {
      closeBoxReader()
      return
    }
    const { paper, interactable } = useInteractionState()
    if (paper.value === 'held' || interactable.value) {
      activateInteract()
      return
    }
    activatePrimary()
  }

  function onKeyDown(event: KeyboardEvent) {
    resumeAudio()

    if (SPRINT_KEYS.has(event.code)) {
      moveCommand.sprint = true
    }

    const move = MOVE_KEYS[event.code]
    if (move) {
      moveCommand[move] = true
      return
    }

    // TV text scrolling / link while standing in front of a window.
    if (event.code === 'ArrowDown' || event.code === 'ArrowUp') {
      scrollActiveTv(event.code === 'ArrowDown' ? 1 : -1)
      return
    }
    if (event.code === 'Enter' && openActiveTvLink()) {
      return
    }

    if (event.code === 'KeyF' && !event.repeat) {
      if (document.pointerLockElement !== target.value) return
      activateDeviceToggle()
      return
    }

    if (event.code === playerConfig.interactKey && !event.repeat) {
      if (useBoxReader().open.value !== null) {
        closeBoxReader()
        return
      }
      if (document.pointerLockElement !== target.value) return
      activateInteract()
    }
  }

  function onKeyUp(event: KeyboardEvent) {
    if (SPRINT_KEYS.has(event.code)) {
      moveCommand.sprint = false
    }
    const move = MOVE_KEYS[event.code]
    if (move) moveCommand[move] = false
  }

  function onMouseMove(event: MouseEvent) {
    if (document.pointerLockElement !== target.value) return
    const ctx = instance.value
    if (!ctx) return
    updatePlayerLook(
      ctx.player.look,
      event.movementX * playerConfig.lookSensitivity,
      event.movementY * playerConfig.lookSensitivity
    )
  }

  function onPointerDown(event: PointerEvent) {
    resumeAudio()
    if (event.button !== 0) return
    // UI chrome inside the container (help button, sound toggle,
    // brightness slider…) must never fall through to scene clicks or
    // pointer lock — clicking a button would otherwise capture the
    // cursor for looking. Reader-panel clicks still pass (not buttons).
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

    activatePrimary()
  }

  function onPointerLockChange() {
    if (document.pointerLockElement !== target.value) {
      resetMoveCommand()
    }
  }

  function onWheel(event: WheelEvent) {
    if (document.pointerLockElement !== target.value) return
    // Only vertical wheel: one detent ≈ one brightness step.
    if (event.deltaY === 0) return
    event.preventDefault()
    adjustFlashlightBrightness(event.deltaY < 0 ? 1 : -1)
  }

  function attach(el: HTMLElement) {
    el.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('keyup', onKeyUp)
    document.addEventListener('mousemove', onMouseMove)
    document.addEventListener('wheel', onWheel, { passive: false })
    document.addEventListener('pointerlockchange', onPointerLockChange)
    attached = true
  }

  function detach() {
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
    contextAction: activateContext,
    primaryAction: activatePrimary,
    interactAction: activateInteract,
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
