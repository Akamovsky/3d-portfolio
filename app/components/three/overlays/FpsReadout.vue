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
  height: 2.15rem;
  padding: 0 0.82rem 0 0.68rem;
  border-radius: 999px;
  background: var(--glass-bg);
  -webkit-backdrop-filter: blur(10px) saturate(1.25);
  backdrop-filter: blur(10px) saturate(1.25);
  border: 1px solid rgba(255, 221, 170, 0.22);
  box-shadow:
    inset 0 1px 0 rgba(255, 247, 232, 0.2),
    inset 0 -1px 0 rgba(0, 0, 0, 0.62),
    0 3px 0 -1px rgba(5, 7, 11, 0.9),
    0 8px 18px rgba(0, 0, 0, 0.4);
  color: rgba(232, 222, 200, 0.72);
  font-family: 'Courier New', Courier, monospace;
  font-size: 0.7rem;
  letter-spacing: 0.08em;
  line-height: 1;
  pointer-events: none;
  user-select: none;
}

.fps-dot {
  width: 0.42rem;
  height: 0.42rem;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, #fff6d8 0%, #ffbe5a 55%, #a45f17 100%);
  box-shadow:
    0 0 10px rgba(255, 190, 90, 0.75),
    inset 0 1px 1px rgba(255, 255, 255, 0.7);
}

.fps-value {
  font-weight: 700;
  font-size: 0.78rem;
  color: #fff6e6;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.5);
}

/* The FPS readout is desktop debug chrome — never on touch screens. */
@media (pointer: coarse), (hover: none) {
  .fps-readout {
    display: none;
  }
}
</style>
