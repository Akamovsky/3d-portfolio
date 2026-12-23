import { ref, type Ref } from 'vue'

export const ONBOARDED_STORAGE_KEY = 'portfolio:onboarded:v1'

interface OnboardingState {
  visible: Ref<boolean>
}

let state: OnboardingState | null = null

function readCompleted(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return window.localStorage.getItem(ONBOARDED_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

export function useOnboardingState(): OnboardingState {
  if (!state) {
    state = { visible: ref(!readCompleted()) }
  }
  return state
}

export function completeOnboarding(): void {
  const s = useOnboardingState()
  s.visible.value = false
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(ONBOARDED_STORAGE_KEY, '1')
  } catch {
    // Private mode — panel reappears next visit, acceptable.
  }
}

export function reopenOnboarding(): void {
  useOnboardingState().visible.value = true
}

export function resetOnboardingState(): void {
  state = null
}
