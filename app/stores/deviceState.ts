import { ref, type Ref } from 'vue'

/**
 * Reactive mirror of the in-hand device for HUD layers (the touch LIGHT
 * button needs to know whether the flashlight or the laser is equipped).
 * The tick is the single writer: it stamps the same value it reads from
 * `laser.equipped` every frame, so this can never drift from the 3D rig —
 * and the guard in `flashlightInHand()` stays the authority for logic.
 * Low-level input paths read the rig directly; this store is display-only.
 */
interface DeviceState {
  laserEquipped: Ref<boolean>
}

let state: DeviceState | null = null

export function useDeviceState(): DeviceState {
  if (!state) {
    state = { laserEquipped: ref(false) }
  }
  return state
}

export function setLaserEquipped(equipped: boolean): void {
  const s = useDeviceState()
  if (s.laserEquipped.value !== equipped) {
    s.laserEquipped.value = equipped
  }
}

export function resetDeviceState(): void {
  state = null
}
