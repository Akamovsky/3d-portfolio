<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref } from 'vue'
import { useThreeScene } from '~/composables/useThreeScene'
import { usePlayerControls } from '~/composables/usePlayerControls'
import { initAudio } from '~/utils/audio/sfx'
import InteractionPrompt from '~/components/three/InteractionPrompt.vue'
import SceneStatus from '~/components/three/SceneStatus.vue'
import HudControls from '~/components/three/HudControls.vue'
import TouchNotice from '~/components/three/TouchNotice.vue'
import BoxReader from '~/components/three/BoxReader.vue'
import BoxHint from '~/components/three/BoxHint.vue'
import SocialHint from '~/components/three/SocialHint.vue'

const containerRef = ref<HTMLElement | null>(null)
const canvasRef = ref<HTMLCanvasElement | null>(null)
const { instance, init, dispose } = useThreeScene()
usePlayerControls(containerRef, instance)

onMounted(() => {
  initAudio()
  if (containerRef.value && canvasRef.value) {
    init(containerRef.value, canvasRef.value)
  }
})

onBeforeUnmount(dispose)
</script>

<template>
  <div ref="containerRef" class="three-canvas">
    <canvas ref="canvasRef" />
    <BoxHint />
    <SocialHint />
    <BoxReader />
    <InteractionPrompt />
    <SceneStatus />
    <HudControls />
    <TouchNotice />
  </div>
</template>

<style scoped>
.three-canvas {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  cursor: crosshair;
}

.three-canvas canvas {
  display: block;
  width: 100%;
  height: 100%;
}
</style>
