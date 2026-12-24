<script setup lang="ts">
import { resumeAudio } from '~/utils/audio/sfx'
import { useFullscreen } from '~/composables/useFullscreen'
import FullscreenIcon from '~/components/three/hud/FullscreenIcon.vue'
import { useI18n } from '~/composables/useI18n'

/** Touch-corner fullscreen disc (same round glass chrome as the desktop one). */
const { isFullscreen, toggleFullscreen } = useFullscreen()
const { t } = useI18n()

function onPress(event: PointerEvent): void {
  event.preventDefault()
  resumeAudio()
  void toggleFullscreen()
}
</script>

<template>
  <button
    type="button"
    class="touch-btn fullscreen-btn"
    data-testid="touch-fullscreen"
    :aria-pressed="isFullscreen"
    :aria-label="isFullscreen ? t('fullscreen.exitAria') : t('fullscreen.enterAria')"
    @pointerdown="onPress"
  >
    <FullscreenIcon :active="isFullscreen" />
  </button>
</template>

<style scoped>
.touch-btn {
  pointer-events: auto;
  touch-action: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  border: 1px solid rgba(255, 221, 170, 0.24);
  background: var(--glass-disc-bg);
  -webkit-backdrop-filter: blur(8px) saturate(1.25);
  backdrop-filter: blur(8px) saturate(1.25);
  color: #f0e6d2;
  cursor: pointer;
  box-shadow:
    inset 0 1px 0 rgba(255, 247, 232, 0.32),
    inset 0 -2px 4px rgba(0, 0, 0, 0.55),
    0 4px 0 rgba(5, 7, 11, 0.95),
    0 8px 0 -2px rgba(5, 7, 11, 0.42),
    0 14px 24px rgba(0, 0, 0, 0.48);
  transition:
    transform 0.15s var(--ui-ease),
    box-shadow 0.15s var(--ui-ease),
    color 0.12s ease,
    border-color 0.12s ease;
}

.touch-btn:active {
  transform: translateY(2px) scale(0.96);
  color: #ffd28a;
  border-color: rgba(255, 190, 90, 0.78);
  box-shadow:
    inset 0 2px 5px rgba(0, 0, 0, 0.58),
    0 1px 0 rgba(5, 7, 11, 0.95),
    0 4px 10px rgba(0, 0, 0, 0.38),
    0 0 20px rgba(255, 190, 90, 0.18);
}

.fullscreen-btn {
  position: absolute;
  top: var(--hud-edge-top);
  right: var(--hud-edge-right);
  z-index: 16;
  width: var(--hud-btn-size);
  height: var(--hud-btn-size);
}
</style>
