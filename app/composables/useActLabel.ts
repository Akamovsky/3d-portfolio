import { computed, type ComputedRef } from 'vue'
import { touchActionLabel } from '~/utils/input/touchControls'
import { useBoxReader } from '~/stores/boxReader'
import { useSocialLinkState } from '~/stores/socialLinkState'
import { useInteractionState } from '~/stores/interactionState'
import { useDeviceState } from '~/stores/deviceState'
import { useTvState } from '~/stores/tvState'
import { enabledSocialLinks, socialLinkUrl } from '~~/content/social'
import { useI18n } from '~/composables/useI18n'
import type { MessageKey } from '~/i18n/messages'

/**
 * The touch ACT button's current label, shared by the button itself and
 * every HUD prompt that tells the player to tap it — so prompt text can
 * never name a different button than the one on screen (prompts render
 * "Tap PICK UP", "Tap VIEW", … with this exact value).
 */
export function useActLabel(): ComputedRef<string> {
  const { t } = useI18n()
  const { open, hovered: boxHovered } = useBoxReader()
  const { hovered: socialHovered } = useSocialLinkState()
  const { paper, interactable } = useInteractionState()
  const { laserEquipped } = useDeviceState()
  const { activeWindow } = useTvState()

  return computed(() => {
    const hovered = socialHovered.value
    const socialAvailable =
      hovered === null ? true : socialLinkUrl(enabledSocialLinks()[hovered]) !== null
    const code = touchActionLabel({
      readerOpen: open.value !== null,
      paperHeld: paper.value === 'held',
      paperInteractable: interactable.value,
      tvActive: activeWindow.value !== null,
      boxHovered: boxHovered.value !== null,
      socialHovered: hovered !== null,
      socialAvailable,
      laserEquipped: laserEquipped.value
    })
    return t(`actions.${code}` as MessageKey)
  })
}
