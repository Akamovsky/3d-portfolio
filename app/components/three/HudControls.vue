<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { isMuted, toggleMuted } from '~/utils/audio/sfx'

/**
 * Minimal HUD: a mute toggle.
 *
 * The scene synthesizes footsteps, a flashlight click and neon ignition on the
 * first interaction, with no way to silence it. Autoplay-adjacent audio on a
 * portfolio is a liability, so this is the opt-out, and the choice persists.
 */
const muted = ref(false)

onMounted(() => {
  muted.value = isMuted()
})

function onClick() {
  muted.value = toggleMuted()
}
</script>

<template>
  <button
    class="mute-toggle"
    type="button"
    :aria-label="muted ? 'Unmute sound effects' : 'Mute sound effects'"
    :aria-pressed="muted"
    @click="onClick"
  >
    <span class="icon" aria-hidden="true">{{ muted ? '🔇' : '🔊' }}</span>
    <span class="label">{{ muted ? 'Muted' : 'Sound' }}</span>
  </button>
</template>

<style scoped>
.mute-toggle {
  position: fixed;
  top: calc(env(safe-area-inset-top, 0px) + 0.75rem);
  left: calc(env(safe-area-inset-left, 0px) + 0.9rem);
  z-index: 20;
  display: flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.28rem 0.6rem;
  background: rgba(8, 8, 10, 0.55);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 3px;
  color: rgba(216, 211, 200, 0.85);
  font-family: 'Courier New', monospace;
  font-size: 0.72rem;
  letter-spacing: 0.06em;
  cursor: pointer;
  transition: border-color 0.15s ease, color 0.15s ease;
}

.mute-toggle:hover {
  border-color: rgba(255, 255, 255, 0.28);
  color: #fff;
}

/* Touch keeps the screen minimal: no desktop HUD chrome on mobile. */
@media (pointer: coarse) {
  .mute-toggle {
    display: none;
  }
}

.icon {
  font-size: 0.85rem;
  line-height: 1;
}
</style>
