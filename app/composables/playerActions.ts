import type { Ref } from 'vue'
import type { ThreeSceneInstance } from '~/composables/useThreeScene'
import { toggleFlashlight, adjustFlashlightBrightness } from '~/stores/flashlightState'
import { tryPickUpPaper, returnPaperToDesk, useInteractionState } from '~/stores/interactionState'
import { openBoxReader, closeBoxReader, useBoxReader } from '~/stores/boxReader'
import { useSocialLinkState } from '~/stores/socialLinkState'
import { useLocaleState } from '~/stores/localeState'
import { useTvState } from '~/stores/tvState'
import { getProjects } from '~~/content/localized'
import { enabledSocialLinks, socialLinkUrl } from '~~/content/social'
import { activateArrow1 } from '~/stores/neonState'
import { resumeAudio } from '~/utils/audio/sfx'
import {
  suspendFlashlightForInspection,
  restoreFlashlightAfterInspection
} from '~/stores/flashlightState'

/**
 * Shared player action semantics for desktop (click/E/F) and touch (ACT).
 * One implementation per action so touch ACT can never drift from the
 * pointer/keyboard handlers.
 */
export interface PlayerActions {
  /** The flashlight is holstered while the laser is equipped. */
  flashlightInHand: () => boolean
  /** TV link while standing in front of a window (Enter/E/click/ACT). */
  openActiveTvLink: () => boolean
  /**
   * Project link while a crate is open: Enter on desktop or the compact touch
   * link pill. The dossier sheet lives in the 3D world; this opens its
   * outbound URL without bringing back a 2D panel.
   */
  openActiveProjectLink: () => boolean
  scrollActiveTv: (direction: 1 | -1) => void
  activatePrimary: () => void
  activateInteract: () => void
  activateDeviceToggle: () => void
  activateContext: () => void
  adjustBrightness: (direction: 1 | -1) => void
}

export function createPlayerActions(instance: Ref<ThreeSceneInstance | null>): PlayerActions {
  function flashlightInHand(): boolean {
    return !instance.value?.laser.equipped
  }

  function openActiveTvLink(): boolean {
    if (useTvState().activeWindow.value === null) return false
    const { paper, interactable } = useInteractionState()
    if (paper.value === 'held' || interactable.value) return false
    const url = instance.value?.environment?.windows?.activeTvLink()
    if (!url) return false
    window.open(url, '_blank', 'noopener,noreferrer')
    return true
  }

  function openActiveProjectLink(): boolean {
    const index = useBoxReader().open.value
    if (index === null) return false
    const project = getProjects(useLocaleState().locale.value)[index]
    if (!project?.link) return false
    window.open(project.link, '_blank', 'noopener,noreferrer')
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

  function activateInteract(): void {
    const { open, hovered } = useBoxReader()
    if (open.value !== null) {
      closeBoxReader()
      return
    }
    // E mirrors left-click on a crate under the laser: open it in place.
    if (hovered.value !== null) {
      openBoxReader(hovered.value)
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

  function activateDeviceToggle(): void {
    if (!flashlightInHand()) return
    const { paper } = useInteractionState()
    if (paper.value === 'held') return
    toggleFlashlight()
  }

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

  return {
    flashlightInHand,
    openActiveTvLink,
    openActiveProjectLink,
    scrollActiveTv,
    activatePrimary,
    activateInteract,
    activateDeviceToggle,
    activateContext,
    adjustBrightness: adjustFlashlightBrightness
  }
}
