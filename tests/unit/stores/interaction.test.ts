import { describe, it, expect, beforeEach } from 'vitest'
import {
  useInteractionState,
  setPaperState,
  setPaperInteractable,
  setPaperFirstHint,
  tryPickUpPaper,
  returnPaperToDesk,
  resetInteractionState
} from '~/stores/interactionState'
import { interactKeyLabel, isWithinInteractionRange } from '~/utils/three/interaction'
import { playerConfig } from '~/config/three/player.config'

describe('interaction state machine', () => {
  beforeEach(() => {
    resetInteractionState()
  })

  it('starts with paper on the desk and not interactable', () => {
    const s = useInteractionState()
    expect(s.paper.value).toBe('onDesk')
    expect(s.interactable.value).toBe(false)
  })

  it('interactable flag only applies while paper is on the desk', () => {
    setPaperInteractable(true)
    expect(useInteractionState().interactable.value).toBe(true)

    setPaperState('held')
    setPaperInteractable(true)
    expect(useInteractionState().interactable.value).toBe(false)
  })

  it('pickup requires interactable state (no cross-room pickup)', () => {
    expect(tryPickUpPaper()).toBe(false)
    expect(useInteractionState().paper.value).toBe('onDesk')

    setPaperInteractable(true)
    expect(tryPickUpPaper()).toBe(true)
    expect(useInteractionState().paper.value).toBe('held')
  })

  it('cannot pick up twice or while already held', () => {
    setPaperInteractable(true)
    tryPickUpPaper()

    setPaperInteractable(true)
    expect(useInteractionState().interactable.value).toBe(false)
    expect(tryPickUpPaper()).toBe(false)
    expect(useInteractionState().paper.value).toBe('held')
  })

  it('returning works only while held, restores on-desk state', () => {
    expect(returnPaperToDesk()).toBe(false)

    setPaperInteractable(true)
    tryPickUpPaper()
    expect(returnPaperToDesk()).toBe(true)
    expect(useInteractionState().paper.value).toBe('onDesk')
    expect(useInteractionState().interactable.value).toBe(false)
  })

  it('is a singleton', () => {
    expect(useInteractionState()).toBe(useInteractionState())
  })

  it('tracks the first pickup and keeps it after the sheet is returned', () => {
    const s = useInteractionState()
    expect(s.paperEverPicked.value).toBe(false)

    setPaperInteractable(true)
    tryPickUpPaper()
    expect(s.paperEverPicked.value).toBe(true)

    returnPaperToDesk()
    expect(s.paper.value).toBe('onDesk')
    expect(s.paperEverPicked.value).toBe(true)

    resetInteractionState()
    expect(useInteractionState().paperEverPicked.value).toBe(false)
  })

  it('paper-first hint hides on pickup and resets with the store', () => {
    const s = useInteractionState()
    setPaperFirstHint(true)
    expect(s.paperFirstHint.value).toBe(true)

    setPaperInteractable(true)
    tryPickUpPaper()
    expect(s.paperFirstHint.value).toBe(false)

    setPaperFirstHint(true)
    resetInteractionState()
    expect(useInteractionState().paperFirstHint.value).toBe(false)
  })
})

describe('interaction helpers', () => {
  it('exposes the configured interact key label', () => {
    expect(interactKeyLabel()).toBe(playerConfig.interactKey.replace(/^Key/, ''))
  })

  it('range check helper guards invalid ranges', () => {
    expect(isWithinInteractionRange(0, 0, 0, 0, 0)).toBe(false)
    expect(isWithinInteractionRange(0, 0, 0, 0, -1)).toBe(false)
    expect(isWithinInteractionRange(0, 0, 3, 4, 5)).toBe(true)
  })
})
