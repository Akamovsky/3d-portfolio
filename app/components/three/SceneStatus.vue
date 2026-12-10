<script setup lang="ts">
import { computed } from 'vue'
import { useRendererState } from '~/stores/rendererState'

/**
 * Surfaces renderer state to the player.
 *
 * Before this existed, `rendererState` was written by the scene but read by
 * nothing: a WebGL init failure set status='error' and the visitor got a black
 * screen with no explanation. This is the only place that reads it.
 */
const { status, errorMessage, fps } = useRendererState()

const visible = computed(() => status.value !== 'ready')
const isError = computed(() => status.value === 'error')

const errorDetail = computed(() => {
  const raw = errorMessage.value ?? ''
  // WebGL context creation is the overwhelmingly common failure; name it plainly.
  if (/webgl|context/i.test(raw)) {
    return 'This experience needs WebGL 2. Your browser or graphics driver did not provide it.'
  }
  return raw || 'The 3D scene could not start.'
})
</script>

<template>
  <Transition name="status-fade">
    <div v-if="visible" class="status-overlay" :class="{ 'is-error': isError }">
      <div class="status-card">
        <template v-if="isError">
          <h1>Can't render the scene</h1>
          <p>{{ errorDetail }}</p>
          <p class="hint">
            Try a current version of Chrome, Edge, Firefox or Safari, and make sure
            hardware acceleration is enabled in your browser settings.
          </p>
        </template>
        <template v-else>
          <div class="spinner" aria-hidden="true" />
          <p class="loading">Building the room…</p>
        </template>
      </div>
    </div>
  </Transition>

  <!-- Frame rate readout: only meaningful once the scene is live. -->
  <div v-if="status === 'ready' && fps > 0" class="fps-readout">
    {{ fps }} FPS
  </div>
</template>

<style scoped>
.status-overlay {
  position: fixed;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 1rem;
  background: #0b0d12;
  z-index: 50;
}

.status-card {
  width: min(30rem, 92vw);
  box-sizing: border-box;
  padding: clamp(1.25rem, 6vw, 2rem);
  text-align: center;
  font-family: Georgia, 'Times New Roman', serif;
  color: #d8d3c8;
}

.status-card h1 {
  margin: 0 0 0.75rem;
  font-size: clamp(1.1rem, 5vw, 1.35rem);
  font-weight: normal;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #fff;
}

.status-card p {
  margin: 0 0 0.75rem;
  font-size: 0.95rem;
  line-height: 1.6;
}

.status-card .hint {
  opacity: 0.6;
  font-size: 0.85rem;
}

.loading {
  letter-spacing: 0.08em;
  opacity: 0.75;
}

.spinner {
  width: 1.6rem;
  height: 1.6rem;
  margin: 0 auto 1.25rem;
  border: 2px solid rgba(255, 255, 255, 0.15);
  border-top-color: rgba(255, 255, 255, 0.75);
  border-radius: 50%;
  animation: spin 0.9s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.fps-readout {
  position: fixed;
  top: calc(env(safe-area-inset-top, 0px) + 0.75rem);
  right: calc(env(safe-area-inset-right, 0px) + 0.9rem);
  z-index: 20;
  padding: 0.2rem 0.5rem;
  background: rgba(8, 8, 10, 0.55);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 3px;
  color: rgba(216, 211, 200, 0.75);
  font-family: 'Courier New', monospace;
  font-size: 0.72rem;
  letter-spacing: 0.06em;
  pointer-events: none;
  user-select: none;
}

/* The FPS readout is desktop debug chrome — never on touch screens. */
@media (pointer: coarse) {
  .fps-readout {
    display: none;
  }
}

.status-fade-leave-active {
  transition: opacity 0.4s ease;
}

.status-fade-leave-to {
  opacity: 0;
}
</style>
