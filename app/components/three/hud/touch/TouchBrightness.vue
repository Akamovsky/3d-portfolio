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
  gap: 0.42rem;
  padding: 0.42rem 0.72rem 0.46rem 0.62rem;
  border-radius: 16px;
  background: var(--glass-bg);
  -webkit-backdrop-filter: blur(8px) saturate(1.25);
  backdrop-filter: blur(8px) saturate(1.25);
  border: 1px solid rgba(255, 221, 170, 0.24);
  color: var(--ui-ink);
  pointer-events: auto;
  box-shadow:
    inset 0 1px 0 rgba(255, 247, 232, 0.2),
    inset 0 -1px 0 rgba(0, 0, 0, 0.6),
    0 4px 0 -1px rgba(5, 7, 11, 0.9),
    0 9px 18px rgba(0, 0, 0, 0.42);
}

.brightness-icon {
  width: 1.05rem;
  height: 1.05rem;
  flex: none;
  color: #ffd391;
  filter: drop-shadow(0 0 6px rgba(255, 190, 90, 0.45));
}

.brightness-slider {
  -webkit-appearance: none;
  appearance: none;
  width: 5.5rem;
  height: 1.2rem;
  margin: 0;
  background: transparent;
  cursor: pointer;
  touch-action: none;
}

.brightness-slider::-webkit-slider-runnable-track {
  height: 0.34rem;
  border-radius: 999px;
  background: linear-gradient(90deg, #ffcf82 0%, #d58b34 55%, rgba(255, 255, 255, 0.14) 100%);
  box-shadow:
    inset 0 1px 3px rgba(0, 0, 0, 0.72),
    0 1px 0 rgba(255, 247, 230, 0.1);
}

.brightness-slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 1.02rem;
  height: 1.02rem;
  margin-top: -0.34rem;
  border-radius: 50%;
  border: 1px solid rgba(255, 240, 205, 0.85);
  background: radial-gradient(circle at 34% 28%, #fff6dd 0%, #ffcb76 42%, #b56a20 100%);
  box-shadow:
    0 2px 0 #684014,
    0 4px 8px rgba(0, 0, 0, 0.45),
    0 0 10px rgba(255, 190, 90, 0.28);
}

.brightness-slider::-moz-range-track {
  height: 0.34rem;
  border-radius: 999px;
  background: linear-gradient(90deg, #ffcf82 0%, #d58b34 55%, rgba(255, 255, 255, 0.14) 100%);
  box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.72);
}

.brightness-slider::-moz-range-thumb {
  width: 1.02rem;
  height: 1.02rem;
  border-radius: 50%;
  border: 1px solid rgba(255, 240, 205, 0.85);
  background: radial-gradient(circle at 34% 28%, #fff6dd 0%, #ffcb76 42%, #b56a20 100%);
  box-shadow:
    0 2px 0 #684014,
    0 4px 8px rgba(0, 0, 0, 0.45);
}

@media (max-height: 430px) {
  .brightness-control {
    padding: 0.32rem 0.58rem 0.36rem 0.5rem;
  }
  .brightness-slider {
    width: 4.5rem;
  }
}
</style>
