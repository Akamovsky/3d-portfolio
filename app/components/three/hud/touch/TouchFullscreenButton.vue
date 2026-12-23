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
  border: 1px solid var(--glass-border);
  background: var(--glass-bg);
  -webkit-backdrop-filter: blur(8px) saturate(1.25);
  backdrop-filter: blur(8px) saturate(1.25);
  color: #e8dec8;
  cursor: pointer;
  transition: background 0.12s ease, transform 0.12s ease, border-color 0.12s ease;
}

.touch-btn:active {
  transform: scale(0.95);
  background: rgba(255, 190, 90, 0.25);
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
