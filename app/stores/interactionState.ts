import { ref, type Ref } from 'vue'

export type PaperInteractionState = 'onDesk' | 'held'

interface InteractionState {
  paper: Ref<PaperInteractionState>
  interactable: Ref<boolean>
}

let state: InteractionState | null = null

export function useInteractionState(): InteractionState {
  if (!state) {
    state = {
      paper: ref<PaperInteractionState>('onDesk'),
      interactable: ref(false)
    }
  }
  return state
}

export function setPaperState(next: PaperInteractionState): void {
  useInteractionState().paper.value = next
}

export function setPaperInteractable(interactable: boolean): void {
  const s = useInteractionState()
  const next = interactable && s.paper.value === 'onDesk'
  if (s.interactable.value !== next) {
    s.interactable.value = next
  }
}

export function tryPickUpPaper(): boolean {
  const s = useInteractionState()
  if (s.paper.value !== 'onDesk' || !s.interactable.value) return false
  s.paper.value = 'held'
  s.interactable.value = false
  return true
}

export function returnPaperToDesk(): boolean {
  const s = useInteractionState()
  if (s.paper.value !== 'held') return false
  s.paper.value = 'onDesk'
  return true
}

export function resetInteractionState(): void {
  state = null
}
