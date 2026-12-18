<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import GlassPanel from '~/components/three/overlays/GlassPanel.vue'
import { useTouchMode } from '~/composables/useTouchMode'
import { isMuted, toggleMuted } from '~/utils/audio/sfx'

/**
 * The one general help affordance (top-right, desktop + touch): a glass
 * "?" button opening a GlassPanel popup with the controls for the
 * current device class and the sound toggle (the old standalone mute
 * button is gone — sound lives here, in the shared design).
 */
const { touchOnly } = useTouchMode()
const open = ref(false)
const muted = ref(false)

onMounted(() => {
  muted.value = isMuted()
  document.addEventListener('keydown', onKeyDown)
})

onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKeyDown)
})

function onKeyDown(event: KeyboardEvent): void {
  if (event.key === 'Escape') open.value = false
}

function onToggleSound(): void {
  muted.value = toggleMuted()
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
      <li>Rotate the phone to landscape to play.</li>
    </ul>
    <ul v-else class="help-list">
      <li>W A S D — move. Shift — sprint.</li>
      <li>Mouse — look (click the scene to capture the cursor).</li>
      <li>E or left click — interact. The prompt names the exact action.</li>
      <li>F — flashlight on/off. Mouse wheel — flashlight brightness.</li>
      <li>Fullscreen — the corner button beside ? (or F11).</li>
      <li>Esc — release the cursor. Press Esc again to leave fullscreen.</li>
    </ul>

    <div class="help-sound">
      <span>Sound effects</span>
      <button
        type="button"
        class="sound-toggle"
        data-testid="help-sound-toggle"
        :aria-pressed="muted"
        @click="onToggleSound"
      >
        {{ muted ? 'Off' : 'On' }}
      </button>
    </div>

    <p class="help-note">
      {{ touchOnly ? 'Tap ? again to close.' : 'Press Esc or ? again to close.' }}
    </p>
  </GlassPanel>
</template>

<style scoped>
.help-btn {
  position: fixed;
  top: var(--hud-edge-top);
  /* Always sits immediately left of the fullscreen disc: desktop owns one
     in HudFullscreen, touch owns one in TouchControls — same corner grid. */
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

.help-sound {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  margin-top: 1rem;
  padding-top: 0.9rem;
  border-top: 1px solid rgba(255, 255, 255, 0.12);
  font-size: 0.92rem;
}

.sound-toggle {
  min-width: 3.4rem;
  padding: 0.35rem 0.9rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 190, 90, 0.8);
  background: rgba(70, 48, 18, 0.5);
  color: #ffbe5a;
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 0.82rem;
  letter-spacing: 0.06em;
  cursor: pointer;
  touch-action: none;
}

.sound-toggle[aria-pressed='true'] {
  border-color: var(--glass-border);
  background: transparent;
  color: #c9c4b8;
}

.help-note {
  margin: 0.8rem 0 0;
  font-size: 0.8rem;
  color: rgba(216, 211, 200, 0.65);
  text-align: center;
}
</style>
