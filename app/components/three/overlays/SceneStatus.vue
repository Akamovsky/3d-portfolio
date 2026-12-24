<script setup lang="ts">
import { computed } from 'vue'
import { useRendererState } from '~/stores/rendererState'
import { useI18n } from '~/composables/useI18n'
import LoadingScreen from '~/components/three/overlays/LoadingScreen.vue'
import SceneError from '~/components/three/overlays/SceneError.vue'
import FpsReadout from '~/components/three/overlays/FpsReadout.vue'

/**
 * Orchestrates the full-page loading/error screen (loader content in
 * LoadingScreen.vue, error state in SceneError.vue) and the live FPS pill.
 */
const { status, errorMessage, loading } = useRendererState()
const { t } = useI18n()

const visible = computed(() => status.value !== 'ready')
const isError = computed(() => status.value === 'error')

const errorDetail = computed(() => {
  const raw = errorMessage.value ?? ''
  // WebGL context creation is the overwhelmingly common failure; name it plainly.
  if (/webgl|context/i.test(raw)) {
    return t('error.webgl')
  }
  return raw || t('error.generic')
})
</script>

<template>
  <Transition name="status-fade">
    <div v-if="visible" class="loader-page">
      <SceneError v-if="isError" :message="errorDetail" />
      <LoadingScreen v-else :stage="loading.stage" :percent="loading.percent" />
    </div>
  </Transition>

  <FpsReadout />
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
  overflow: hidden;
  isolation: isolate;
  text-align: center;
  color: var(--ui-ink);
  font-family: Georgia, 'Times New Roman', serif;
  background:
    radial-gradient(95% 72% at 50% 16%, rgba(42, 58, 84, 0.72) 0%, transparent 64%),
    radial-gradient(108% 92% at 50% 50%, #111722 0%, #070a10 56%, #04060a 100%);
}

/* Receding archive floor grid: ties the pre-boot screen to the 3D room. */
.loader-page::before {
  content: '';
  position: absolute;
  left: -30%;
  right: -30%;
  top: 48%;
  bottom: -40%;
  z-index: -2;
  pointer-events: none;
  background-image:
    linear-gradient(rgba(255, 190, 90, 0.17) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255, 190, 90, 0.17) 1px, transparent 1px);
  background-size: 68px 68px;
  transform: perspective(620px) rotateX(64deg);
  transform-origin: 50% 0%;
  -webkit-mask-image: linear-gradient(
    to bottom,
    transparent 0%,
    rgba(0, 0, 0, 0.22) 24%,
    #000 70%,
    transparent 100%
  );
  mask-image: linear-gradient(
    to bottom,
    transparent 0%,
    rgba(0, 0, 0, 0.22) 24%,
    #000 70%,
    transparent 100%
  );
  opacity: 0.48;
}

.loader-page::after {
  content: '';
  position: absolute;
  left: 50%;
  top: 48%;
  z-index: -1;
  width: min(62rem, 105vw);
  height: min(26rem, 58vh);
  transform: translate(-50%, -50%);
  pointer-events: none;
  background: radial-gradient(
    ellipse at center,
    rgba(255, 176, 72, 0.14) 0%,
    rgba(255, 140, 50, 0.045) 40%,
    transparent 70%
  );
  filter: blur(4px);
}

@media (max-height: 500px) {
  .loader-page {
    padding: 0.5rem 1rem;
  }
}

.status-fade-leave-active {
  transition: opacity 0.4s ease;
}

.status-fade-leave-to {
  opacity: 0;
}
</style>
