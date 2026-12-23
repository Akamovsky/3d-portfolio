<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref, watch } from 'vue'
import { useThreeScene } from '~/composables/useThreeScene'
import { usePlayerControls } from '~/composables/usePlayerControls'
import { initAudio } from '~/utils/audio/sfx'
import { useOnboardingState } from '~/stores/onboardingState'
import InteractionPrompt from '~/components/three/hud/hints/InteractionPrompt.vue'
import PaperFirstHint from '~/components/three/hud/hints/PaperFirstHint.vue'
import ZoneHint from '~/components/three/hud/ZoneHint.vue'
import SceneStatus from '~/components/three/overlays/SceneStatus.vue'
import HudHelp from '~/components/three/hud/HudHelp.vue'
import HudSettings from '~/components/three/hud/HudSettings.vue'
import HudFullscreen from '~/components/three/hud/HudFullscreen.vue'
import TvTip from '~/components/three/hud/hints/TvTip.vue'
import TouchControls from '~/components/three/hud/TouchControls.vue'
import BoxReader from '~/components/three/overlays/BoxReader.vue'
import BoxHint from '~/components/three/hud/hints/BoxHint.vue'
import SocialHint from '~/components/three/hud/hints/SocialHint.vue'

const containerRef = ref<HTMLElement | null>(null)
const canvasRef = ref<HTMLCanvasElement | null>(null)
const { instance, init, dispose } = useThreeScene()
const controls = usePlayerControls(containerRef, instance)
const { visible: onboardingVisible } = useOnboardingState()

// First-visit onboarding panel comes BEFORE the heavy 3D bootstrap so the
// language picker and guide are instant and never frozen by shader warm-up.
let mounted = false
let sceneStarted = false

function maybeStartScene(): void {
  if (sceneStarted || !mounted || onboardingVisible.value) return
  if (!containerRef.value || !canvasRef.value) return
  sceneStarted = true
  init(containerRef.value, canvasRef.value)
}

onMounted(() => {
  mounted = true
  initAudio()
  maybeStartScene()
})

watch(onboardingVisible, () => maybeStartScene())

onBeforeUnmount(dispose)
</script>

<template>
  <div ref="containerRef" class="three-canvas">
    <canvas ref="canvasRef" />
    <BoxHint />
    <SocialHint />
    <BoxReader />
    <InteractionPrompt />
    <PaperFirstHint />
    <ZoneHint />
    <SceneStatus />
    <HudFullscreen />
    <HudHelp />
    <HudSettings />
    <TvTip @scroll="controls.scrollTv" @open="controls.openTvLink" />
    <TouchControls @look="controls.lookBy" @action="controls.contextAction" />
  </div>
</template>

<style scoped>
.three-canvas {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  height: 100dvh;
  cursor: crosshair;
  /* The touch layer owns every gesture; the page must never scroll,
     pull-to-refresh or pinch-zoom away from the canvas. */
  touch-action: none;
  overscroll-behavior: none;
}

.three-canvas canvas {
  display: block;
  width: 100%;
  height: 100%;
  touch-action: none;
}

:global(html),
:global(body) {
  margin: 0;
  padding: 0;
  background: #0b0d12;
  overscroll-behavior: none;
}
</style>
