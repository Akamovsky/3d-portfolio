import { describe, it, expect, beforeEach } from 'vitest'
import {
  resetZoneHintState,
  setZoneHint,
  useZoneHintState
} from '~/stores/zoneHintState'

describe('zoneHintState', () => {
  beforeEach(() => {
    resetZoneHintState()
  })

  it('starts empty and updates when the nearby zone changes', () => {
    const s = useZoneHintState()
    expect(s.zone.value).toBeNull()
    setZoneHint('skills')
    expect(useZoneHintState().zone.value).toBe('skills')
    setZoneHint('skills')
    expect(s.zone.value).toBe('skills')
    setZoneHint(null)
    expect(s.zone.value).toBeNull()
  })
})
