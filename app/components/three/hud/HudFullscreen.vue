<script setup lang="ts">
import { useTouchMode } from '~/composables/useTouchMode'
import { useFullscreen } from '~/composables/useFullscreen'
import FullscreenIcon from '~/components/three/hud/FullscreenIcon.vue'
import { useI18n } from '~/composables/useI18n'

/**
 * Desktop-only fullscreen toggle: the same round glass disc as the help
 * button and the touch fullscreen button, pinned to the top-right corner
 * (help sits immediately left of it). Hidden on touch-only devices —
 * TouchControls owns fullscreen there because it also listens for rotate.
 */
const { touchOnly } = useTouchMode()
const { isFullscreen, toggleFullscreen } = useFullscreen()
const { t } = useI18n()
</script>

<template>
  <button
    v-if="!touchOnly"
    type="button"
    class="hud-fs-btn"
    data-testid="desktop-fullscreen"
    :aria-pressed="isFullscreen"
    :aria-label="isFullscreen ? t('fullscreen.exitAria') : t('fullscreen.enterAria')"
    :title="isFullscreen ? t('fullscreen.exitTitle') : t('fullscreen.enterTitle')"
    @click="toggleFullscreen"
  >
    <FullscreenIcon :active="isFullscreen" />
  </button>
</template>

<style scoped>
.hud-fs-btn {
  position: fixed;
  top: var(--hud-edge-top);
  right: var(--hud-edge-right);
  z-index: 45;
  width: var(--hud-btn-size);
  height: var(--hud-btn-size);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border-radius: 999px;
  border: 1px solid var(--glass-border);
  background: var(--glass-bg);
  -webkit-backdrop-filter: blur(var(--glass-blur)) saturate(1.25);
  backdrop-filter: blur(var(--glass-blur)) saturate(1.25);
  color: #e8dec8;
  font-family: Georgia, 'Times New Roman', serif;
  cursor: pointer;
  pointer-events: auto;
  touch-action: none;
  transition:
    background 0.12s ease,
    border-color 0.12s ease,
    transform 0.12s ease;
}

.hud-fs-btn:hover {
  border-color: rgba(232, 222, 200, 0.38);
  background: rgba(22, 25, 31, 0.72);
}

.hud-fs-btn:active {
  transform: scale(0.95);
  background: rgba(255, 190, 90, 0.22);
  border-color: rgba(255, 190, 90, 0.75);
}


/* Touch-only devices render their own fullscreen disc in TouchControls. */
@media (pointer: coarse) and (hover: none) {
  .hud-fs-btn {
    display: none;
  }
}
</style>
