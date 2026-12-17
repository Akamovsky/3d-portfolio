import { ref, type Ref } from 'vue'

export type PaperInteractionState = 'onDesk' | 'held'

interface InteractionState {
  paper: Ref<PaperInteractionState>
  interactable: Ref<boolean>
  /** True once the paper has been picked up at least once this session. */
  paperEverPicked: Ref<boolean>
  /** Near the skills wall before the paper has ever been picked up. */
  paperFirstHint: Ref<boolean>
}

let state: InteractionState | null = null

export function useInteractionState(): InteractionState {
  if (!state) {
    state = {
      paper: ref<PaperInteractionState>('onDesk'),
      interactable: ref(false),
      paperEverPicked: ref(false),
      paperFirstHint: ref(false)
    }
  }
  return state
}

export function setPaperFirstHint(visible: boolean): void {
  const s = useInteractionState()
  if (s.paperFirstHint.value !== visible) {
    s.paperFirstHint.value = visible
  }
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
  s.paperEverPicked.value = true
  s.paperFirstHint.value = false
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
