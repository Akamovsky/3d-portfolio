<script setup lang="ts">
import { useTouchMode } from '~/composables/useTouchMode'
import { useFullscreen } from '~/composables/useFullscreen'

/**
 * Desktop-only fullscreen toggle: the same round glass disc as the help
 * button and the touch fullscreen button, pinned to the top-right corner
 * (help sits immediately left of it). Hidden on touch-only devices —
 * TouchControls owns fullscreen there because it also listens for rotate.
 */
const { touchOnly } = useTouchMode()
const { isFullscreen, toggleFullscreen } = useFullscreen()
</script>

<template>
  <button
    v-if="!touchOnly"
    type="button"
    class="hud-fs-btn"
    data-testid="desktop-fullscreen"
    :aria-pressed="isFullscreen"
    :aria-label="isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'"
    :title="isFullscreen ? 'Exit fullscreen' : 'Fullscreen'"
    @click="toggleFullscreen"
  >
    <svg
      v-if="!isFullscreen"
      class="fs-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="M8 3H5a2 2 0 0 0-2 2v3" />
      <path d="M16 3h3a2 2 0 0 1 2 2v3" />
      <path d="M8 21H5a2 2 0 0 1-2-2v-3" />
      <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
    </svg>
    <svg
      v-else
      class="fs-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="M8 3v3a2 2 0 0 1-2 2H3" />
      <path d="M21 8h-3a2 2 0 0 1-2-2V3" />
      <path d="M3 16h3a2 2 0 0 1 2 2v3" />
      <path d="M16 21v-3a2 2 0 0 1 2-2h3" />
    </svg>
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

.fs-icon {
  width: 1.15rem;
  height: 1.15rem;
  display: block;
}

/* Touch-only devices render their own fullscreen disc in TouchControls. */
@media (pointer: coarse) and (hover: none) {
  .hud-fs-btn {
    display: none;
  }
}
</style>
