<script setup lang="ts">
import { computed } from 'vue'
import { useRendererState, LOADING_STAGES } from '~/stores/rendererState'

/**
 * Surfaces renderer state to the player.
 *
 * Before this existed, `rendererState` was written by the scene but read by
 * nothing: a WebGL init failure set status='error' and the visitor got a
 * black screen with no explanation. Loading is a FULL PAGE (not a boxed
 * card): logo, step-by-step stage list driven by the staged async init,
 * progress bar and remaining percentage.
 */
const { status, errorMessage, fps, loading } = useRendererState()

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

function stepState(index: number): 'done' | 'active' | 'pending' {
  if (index < loading.value.stage) return 'done'
  if (index === loading.value.stage) {
    return loading.value.percent >= 100 ? 'done' : 'active'
  }
  return 'pending'
}
</script>

<template>
  <Transition name="status-fade">
    <div v-if="visible" class="loader-page" :class="{ 'is-error': isError }">
      <template v-if="isError">
        <div class="loader-logo is-error" aria-hidden="true">
          <span class="loader-logo-core" />
        </div>
        <h1 class="loader-title">Can't render the scene</h1>
        <p class="loader-text">{{ errorDetail }}</p>
        <p class="loader-text loader-hint">
          Try a current version of Chrome, Edge, Firefox or Safari, and make sure
          hardware acceleration is enabled in your browser settings.
        </p>
      </template>

      <template v-else>
        <div class="loader-logo" aria-hidden="true">
          <span class="loader-logo-core" />
        </div>
        <h1 class="loader-title">3D Portfolio</h1>
        <p class="loader-sub">Walking in…</p>

        <div class="loader-steps">
          <div
            v-for="(label, i) in LOADING_STAGES"
            :key="label"
            class="loader-step"
            :class="`is-${stepState(i)}`"
          >
            <span class="step-icon" aria-hidden="true">
              <span v-if="stepState(i) === 'done'">✓</span>
            </span>
            <span>{{ label }}</span>
          </div>
        </div>

        <div class="loader-bar">
          <div class="loader-fill" :style="{ width: `${loading.percent}%` }" />
        </div>
        <div class="loader-meta">
          <span>{{ loading.percent }}% loaded</span>
          <span>{{ 100 - loading.percent }}% remaining</span>
        </div>
      </template>
    </div>
  </Transition>

  <!-- Frame rate readout: desktop telemetry pill in the top-left corner
       (same glass material and safe-area edge as every other HUD control).
       Only meaningful once the scene is live. -->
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
.loader-page {
  position: fixed;
  inset: 0;
  z-index: 50;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0;
  padding: 2rem 1.5rem;
  text-align: center;
  color: #d8d3c8;
  font-family: Georgia, 'Times New Roman', serif;
  background:
    radial-gradient(120% 90% at 50% 28%, #12161f 0%, #07090d 55%, #04060a 100%);
}

.loader-logo {
  position: relative;
  width: 3.4rem;
  height: 3.4rem;
  margin-bottom: 1.4rem;
  border: 1px solid rgba(255, 190, 90, 0.55);
  border-radius: 0.9rem;
  transform: rotate(45deg);
  animation: loader-pulse 2.2s ease-in-out infinite;
}

.loader-logo.is-error {
  border-color: rgba(229, 83, 75, 0.7);
}

.loader-logo-core {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 0.7rem;
  height: 0.7rem;
  margin: -0.35rem 0 0 -0.35rem;
  border-radius: 50%;
  background: #ffbe5a;
}

.loader-page.is-error .loader-logo-core {
  background: #e5534b;
}

@keyframes loader-pulse {
  0%,
  100% {
    opacity: 0.75;
  }
  50% {
    opacity: 1;
  }
}

.loader-title {
  margin: 0;
  font-size: clamp(1.5rem, 6vw, 2.3rem);
  font-weight: normal;
  letter-spacing: 0.34em;
  text-transform: uppercase;
  color: #fff;
}

.loader-sub {
  margin: 0.6rem 0 0;
  font-size: 0.75rem;
  letter-spacing: 0.24em;
  text-transform: uppercase;
  color: rgba(216, 211, 200, 0.6);
}

.loader-steps {
  width: min(22rem, 88vw);
  margin-top: 1.8rem;
  display: grid;
  gap: 0.55rem;
  text-align: left;
}

.loader-step {
  display: flex;
  align-items: center;
  gap: 0.7rem;
  font-size: 0.95rem;
  color: rgba(216, 211, 200, 0.42);
}

.loader-step.is-done {
  color: #e8dec8;
}

.loader-step.is-active {
  color: #fff;
}

.step-icon {
  flex: none;
  width: 1.4rem;
  height: 1.4rem;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.18);
  display: grid;
  place-items: center;
  font-size: 0.72rem;
  line-height: 1;
}

.loader-step.is-done .step-icon {
  border-color: rgba(255, 190, 90, 0.85);
  color: #ffbe5a;
}

.loader-step.is-active .step-icon {
  border-color: rgba(255, 255, 255, 0.18);
  border-top-color: #ffbe5a;
  animation: loader-spin 0.9s linear infinite;
}

@keyframes loader-spin {
  to {
    transform: rotate(360deg);
  }
}

.loader-bar {
  width: min(22rem, 88vw);
  height: 6px;
  margin-top: 1.6rem;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.1);
  overflow: hidden;
}

.loader-fill {
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, #ffbe5a, #ff8a3d);
  transition: width 0.45s ease;
}

.loader-meta {
  width: min(22rem, 88vw);
  margin-top: 0.55rem;
  display: flex;
  justify-content: space-between;
  font-family: 'Courier New', monospace;
  font-size: 0.75rem;
  color: rgba(216, 211, 200, 0.75);
}

.loader-text {
  max-width: 26rem;
  margin: 1rem 0 0;
  font-size: clamp(0.9rem, 3.5vw, 1rem);
  line-height: 1.6;
}

.loader-hint {
  opacity: 0.65;
  font-size: 0.85rem;
}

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

.status-fade-leave-active {
  transition: opacity 0.4s ease;
}

.status-fade-leave-to {
  opacity: 0;
}
</style>
