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
import { enabledSocialLinks } from '~/config/content/socialLinks.config'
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
  /** The F-key branch (flashlight toggle, gated to flashlight-in-hand). */
  deviceToggleAction: () => void
  /** Flashlight brightness step (the wheel branch, touch-gated the same). */
  brightnessAction: (direction: 1 | -1) => void
  /** Drag-to-look delta in px (touch look sensitivity applied). */
  lookBy: (dxPx: number, dyPx: number) => void
}

export function usePlayerControls(
  target: Ref<HTMLElement | null>,
  instance: Ref<ThreeSceneInstance | null>
): PlayerControlActions {
  let attached = false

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
      const link = enabledSocialLinks()[social.hovered.value]
      if (link) window.open(link.url, '_blank', 'noopener,noreferrer')
      return
    }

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
    deviceToggleAction: activateDeviceToggle,
    brightnessAction: (direction: 1 | -1) => {
      if (!flashlightInHand()) return
      adjustFlashlightBrightness(direction)
    },
    lookBy: (dxPx: number, dyPx: number) => {
      const ctx = instance.value
      if (!ctx) return
      const sensitivity = playerConfig.touch.lookSensitivity
      updatePlayerLook(ctx.player.look, dxPx * sensitivity, dyPx * sensitivity)
    }
  }
}
