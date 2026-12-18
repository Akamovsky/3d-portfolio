<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import GlassPanel from '~/components/three/overlays/GlassPanel.vue'
import { useTouchMode } from '~/composables/useTouchMode'

/**
 * The one general help affordance (top-right, desktop + touch): a glass
 * "?" button opening a GlassPanel popup with the controls for the current
 * device class. Graphics quality and sound live in the separate Settings
 * popup (gear disc immediately left of this one).
 */
const { touchOnly } = useTouchMode()
const open = ref(false)

onMounted(() => {
  document.addEventListener('keydown', onKeyDown)
})

onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKeyDown)
})

function onKeyDown(event: KeyboardEvent): void {
  if (event.key === 'Escape') open.value = false
}
</script>

<template>
  <button
    type="button"
    class="help-btn"
    data-testid="help-button"
    :aria-expanded="open"
    :aria-label="open ? 'Close help' : 'Open help'"
    @click="open = !open"
  >
    ?
  </button>

  <GlassPanel v-if="open" backdrop class="help-panel">
    <h2 class="help-title">How to play</h2>

    <ul v-if="touchOnly" class="help-list">
      <li>Left stick — move (walk). Push to the edge for full speed.</li>
      <li>RUN — toggle sprint on/off.</li>
      <li>Drag anywhere — look around.</li>
      <li>ACT button — its label is the action (pick up, open, visit…).</li>
      <li>Small slider (top-left) — flashlight brightness.</li>
      <li>Gear button (top-right) — graphics quality and sound.</li>
      <li>Rotate the phone to landscape to play.</li>
    </ul>
    <ul v-else class="help-list">
      <li>W A S D — move. Shift — sprint.</li>
      <li>Mouse — look (click the scene to capture the cursor).</li>
      <li>E or left click — interact. The prompt names the exact action.</li>
      <li>F — flashlight on/off. Mouse wheel — flashlight brightness.</li>
      <li>Fullscreen — the corner disc beside ? (or F11).</li>
      <li>Gear button — graphics quality and sound.</li>
      <li>Esc — release the cursor. Press Esc again to leave fullscreen.</li>
    </ul>

    <p class="help-note">
      {{ touchOnly ? 'Tap ? again to close.' : 'Press Esc or ? again to close.' }}
    </p>
  </GlassPanel>
</template>

<style scoped>
.help-btn {
  position: fixed;
  top: var(--hud-edge-top);
  /* Between settings (left) and fullscreen (right): desktop owns the
     fullscreen disc in HudFullscreen, touch owns one in TouchControls —
     same corner grid. */
  right: calc(var(--hud-edge-right) + var(--hud-btn-size) + var(--hud-btn-gap));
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
  font-size: 1.15rem;
  font-weight: 700;
  cursor: pointer;
  pointer-events: auto;
  touch-action: none;
  transition:
    background 0.12s ease,
    border-color 0.12s ease,
    transform 0.12s ease;
}

.help-btn:hover {
  border-color: rgba(232, 222, 200, 0.38);
  background: rgba(22, 25, 31, 0.72);
}

.help-btn:active {
  transform: scale(0.95);
  background: rgba(255, 190, 90, 0.22);
  border-color: rgba(255, 190, 90, 0.75);
}

.help-title {
  margin: 0 0 0.8rem;
  font-size: 1.15rem;
  font-weight: normal;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #fff;
}

.help-list {
  margin: 0;
  padding-left: 1.15rem;
  font-size: 0.92rem;
  line-height: 1.5;
}

.help-list li {
  margin: 0.3rem 0;
}

.help-note {
  margin: 0.8rem 0 0;
  font-size: 0.8rem;
  color: rgba(216, 211, 200, 0.65);
  text-align: center;
}
</style>
