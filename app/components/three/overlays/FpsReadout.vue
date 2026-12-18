<script setup lang="ts">
import { useRendererState } from '~/stores/rendererState'

/**
 * Frame-rate telemetry pill (top-left glass disc): only meaningful once the
 * scene is live and never shown on touch screens.
 */
const { status, fps } = useRendererState()
</script>

<template>
  <div
    v-if="status === 'ready' && fps > 0"
    class="fps-readout"
    data-testid="fps-readout"
    aria-label="Frames per second"
  >
    <span class="fps-dot" aria-hidden="true" />
    <span class="fps-value">{{ fps }}</span>
    <span class="fps-label">FPS</span>
  </div>
</template>

<style scoped>
.fps-readout {
  position: fixed;
  top: var(--hud-edge-top);
  left: var(--hud-edge-left);
  z-index: 20;
  display: inline-flex;
  align-items: center;
  gap: 0.42rem;
  height: 2.1rem;
  padding: 0 0.8rem 0 0.66rem;
  border-radius: 999px;
  background: var(--glass-bg);
  -webkit-backdrop-filter: blur(10px) saturate(1.25);
  backdrop-filter: blur(10px) saturate(1.25);
  border: 1px solid var(--glass-border);
  color: rgba(216, 211, 200, 0.72);
  font-family: 'Courier New', Courier, monospace;
  font-size: 0.7rem;
  letter-spacing: 0.08em;
  line-height: 1;
  pointer-events: none;
  user-select: none;
}

.fps-dot {
  width: 0.4rem;
  height: 0.4rem;
  border-radius: 50%;
  background: #ffbe5a;
  box-shadow: 0 0 8px rgba(255, 190, 90, 0.7);
}

.fps-value {
  font-weight: 700;
  font-size: 0.76rem;
  color: #fff;
}

/* The FPS readout is desktop debug chrome — never on touch screens. */
@media (pointer: coarse), (hover: none) {
  .fps-readout {
    display: none;
  }
}
</style>
