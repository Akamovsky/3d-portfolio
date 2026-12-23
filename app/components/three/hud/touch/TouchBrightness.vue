<script setup lang="ts">
import { useDeviceState } from '~/stores/deviceState'
import { useFlashlightState, setFlashlightBrightness } from '~/stores/flashlightState'
import { flashlightConfig } from '~/config/three/flashlight.config'

import { resumeAudio } from '~/utils/audio/sfx'
import { useI18n } from '~/composables/useI18n'

/**
 * Tiny brightness pill (top-left) while the flashlight is in hand: the wheel's
 * touch equivalent. Hidden once the laser has replaced the flashlight.
 */
const { laserEquipped } = useDeviceState()
const { brightness } = useFlashlightState()

function onInput(event: Event): void {
  resumeAudio()
  setFlashlightBrightness(Number((event.target as HTMLInputElement).value))
}
const { t } = useI18n()
</script>

<template>
  <div
    v-if="!laserEquipped"
    class="brightness-control"
    data-testid="touch-brightness-control"
  >
    <svg
      class="brightness-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
    <input
      class="brightness-slider"
      data-testid="touch-brightness"
      type="range"
      :min="flashlightConfig.brightness.min"
      :max="flashlightConfig.brightness.max"
      step="0.05"
      :value="brightness"
      :aria-label="t('touch.brightnessAria')"
      @input="onInput"
    />
  </div>
</template>

<style scoped>
.brightness-control {
  position: absolute;
  top: var(--hud-edge-top);
  left: var(--hud-edge-left);
  z-index: 16;
  display: flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.4rem 0.6rem;
  border-radius: 999px;
  background: var(--glass-bg);
  -webkit-backdrop-filter: blur(8px) saturate(1.25);
  backdrop-filter: blur(8px) saturate(1.25);
  border: 1px solid var(--glass-border);
  color: #e8dec8;
  pointer-events: auto;
}

.brightness-icon {
  width: 1rem;
  height: 1rem;
  flex: none;
}

.brightness-slider {
  width: 5.5rem;
  accent-color: #ffbe5a;
  margin: 0;
}

@media (max-height: 430px) {
  .brightness-slider {
    width: 4.5rem;
  }
}
</style>
