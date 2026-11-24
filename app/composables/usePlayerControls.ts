import { onBeforeUnmount, onMounted, type Ref } from 'vue'
import { moveCommand, resetMoveCommand } from '~/utils/input/moveInput'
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

export function usePlayerControls(
  target: Ref<HTMLElement | null>,
  instance: Ref<ThreeSceneInstance | null>
): void {
  let attached = false

  /**
   * The flashlight is holstered while the laser is in hand — its toggle
   * (left-click on empty space, or F) must be dead then: no invisible state
   * flip and, most importantly, no switch click sounding in the archive room.
   */
  function flashlightInHand(): boolean {
    return !instance.value?.laser.equipped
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
      if (!flashlightInHand()) return
      const { paper } = useInteractionState()
      if (paper.value === 'held') return
      toggleFlashlight()
      return
    }

    if (event.code === playerConfig.interactKey && !event.repeat) {
      if (useBoxReader().open.value !== null) {
        closeBoxReader()
        return
      }
      if (document.pointerLockElement !== target.value) return
      if (!tryPickUpPaper()) {
        if (returnPaperToDesk()) {
          restoreFlashlightAfterInspection()
          activateArrow1()
        }
      } else {
        suspendFlashlightForInspection()
      }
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
      el.requestPointerLock()
      return
    }

    const { paper } = useInteractionState()
    if (paper.value === 'held') return

    // Laser pointer: clicking a targeted crate opens its reader panel.
    // POINTER LOCK STAYS ENGAGED — the player keeps looking around while
    // reading; E (or another click) closes the panel.
    const { hovered, open } = useBoxReader()
    if (open.value !== null) {
      closeBoxReader()
      return
    }
    if (hovered.value !== null) {
      openBoxReader(hovered.value)
      return
    }

    // Social plaques: a click while the beam rests on one opens its URL in a
    // NEW tab. window.open stays inside the user gesture (pointerdown).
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
}
