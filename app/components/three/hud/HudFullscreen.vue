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
  border: 1px solid rgba(255, 221, 170, 0.24);
  background: var(--glass-disc-bg);
  -webkit-backdrop-filter: blur(var(--glass-blur)) saturate(1.25);
  backdrop-filter: blur(var(--glass-blur)) saturate(1.25);
  color: #f0e6d2;
  font-family: Georgia, 'Times New Roman', serif;
  cursor: pointer;
  pointer-events: auto;
  touch-action: none;
  box-shadow:
    inset 0 1px 0 rgba(255, 247, 232, 0.32),
    inset 0 -2px 4px rgba(0, 0, 0, 0.55),
    0 4px 0 rgba(5, 7, 11, 0.95),
    0 8px 0 -2px rgba(5, 7, 11, 0.42),
    0 14px 24px rgba(0, 0, 0, 0.48),
    0 0 18px rgba(255, 190, 90, 0.07);
  transition:
    transform 0.16s var(--ui-ease),
    box-shadow 0.16s var(--ui-ease),
    background 0.12s ease,
    border-color 0.12s ease,
    color 0.12s ease;
}

.hud-fs-btn:hover {
  border-color: rgba(255, 205, 135, 0.5);
  color: #fff2dc;
  transform: translateY(-2px);
  box-shadow:
    inset 0 1px 0 rgba(255, 247, 232, 0.36),
    inset 0 -2px 4px rgba(0, 0, 0, 0.5),
    0 6px 0 rgba(5, 7, 11, 0.95),
    0 10px 0 -2px rgba(5, 7, 11, 0.42),
    0 18px 28px rgba(0, 0, 0, 0.5),
    0 0 24px rgba(255, 190, 90, 0.16);
}

.hud-fs-btn:active {
  transform: translateY(2px) scale(0.97);
  color: #ffd28a;
  border-color: rgba(255, 190, 90, 0.78);
  background:
    radial-gradient(circle at 50% 120%, rgba(255, 190, 90, 0.28), transparent 58%),
    linear-gradient(155deg, #232c3d 0%, #111621 60%, #090c12 100%);
  box-shadow:
    inset 0 2px 5px rgba(0, 0, 0, 0.58),
    0 1px 0 rgba(5, 7, 11, 0.95),
    0 4px 10px rgba(0, 0, 0, 0.38),
    0 0 20px rgba(255, 190, 90, 0.16);
}


/* Touch-only devices render their own fullscreen disc in TouchControls. */
@media (pointer: coarse) and (hover: none) {
  .hud-fs-btn {
    display: none;
  }
}
</style>
