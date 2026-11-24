import { ref, type Ref } from 'vue'

/**
 * Social plaque hover: index into `enabledSocialLinks()` of the plaque the
 * laser beam currently rests on (null when not aiming at one).
 */
interface SocialLinkState {
  hovered: Ref<number | null>
}

let state: SocialLinkState | null = null

export function useSocialLinkState(): SocialLinkState {
  if (!state) {
    state = { hovered: ref<number | null>(null) }
  }
  return state
}

export function setSocialLinkHovered(index: number | null): void {
  useSocialLinkState().hovered.value = index
}
