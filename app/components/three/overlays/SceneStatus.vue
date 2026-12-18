<script setup lang="ts">
import { computed } from 'vue'
import { useRendererState } from '~/stores/rendererState'
import LoadingScreen from '~/components/three/overlays/LoadingScreen.vue'
import SceneError from '~/components/three/overlays/SceneError.vue'
import FpsReadout from '~/components/three/overlays/FpsReadout.vue'

/**
 * Orchestrates the full-page loading/error screen (loader content in
 * LoadingScreen.vue, error state in SceneError.vue) and the live FPS pill.
 */
const { status, errorMessage, loading } = useRendererState()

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
  text-align: center;
  color: #d8d3c8;
  font-family: Georgia, 'Times New Roman', serif;
  background:
    radial-gradient(120% 90% at 50% 28%, #12161f 0%, #07090d 55%, #04060a 100%);
}

.status-fade-leave-active {
  transition: opacity 0.4s ease;
}

.status-fade-leave-to {
  opacity: 0;
}
</style>
