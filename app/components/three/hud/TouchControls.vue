<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useTouchMode } from '~/composables/useTouchMode'
import { setMoveAxes } from '~/utils/input/moveInput'
import { useActLabel } from '~/composables/useActLabel'
import { useFullscreen } from '~/composables/useFullscreen'
import TouchJoystick from '~/components/three/hud/touch/TouchJoystick.vue'
import TouchLookSurface from '~/components/three/hud/touch/TouchLookSurface.vue'
import TouchActionCluster from '~/components/three/hud/touch/TouchActionCluster.vue'
import TouchBrightness from '~/components/three/hud/touch/TouchBrightness.vue'
import TouchFullscreenButton from '~/components/three/hud/touch/TouchFullscreenButton.vue'
import RotateGate from '~/components/three/hud/touch/RotateGate.vue'

/**
 * Minimal touch controls (phones/tablets in landscape) — only four elements
 * on screen: move joystick (walk), RUN toggle (sprint), ACT (context action),
 * fullscreen. Drag anywhere else on the look surface rotates the view; no
 * pointer lock is taken on touch. Pieces live in `hud/touch/` so each gesture
 * group is small: joystick, look surface, action cluster, brightness pill,
 * fullscreen disc and the portrait rotate gate.
 */
const emit = defineEmits<{
  look: [dxPx: number, dyPx: number]
  action: []
}>()

const { touchOnly, portrait } = useTouchMode()
const actionLabel = useActLabel()
const actionActive = computed(() => actionLabel.value !== 'ACT')

const sprintOn = ref(false)
const joystickRef = ref<InstanceType<typeof TouchJoystick> | null>(null)
let joystickActive = false
let lastAxisX = 0
let lastAxisY = 0

function onJoystickVector(axisX: number, axisY: number, active: boolean): void {
  joystickActive = active
  lastAxisX = axisX
  lastAxisY = axisY
  setMoveAxes(axisX, axisY, sprintOn.value)
}

function onToggleRun(): void {
  sprintOn.value = !sprintOn.value
  // Applies mid-stride too: toggling RUN while the stick is held takes
  // effect on the very next move command.
  if (joystickActive) setMoveAxes(lastAxisX, lastAxisY, sprintOn.value)
}

function onAction(): void {
  emit('action')
}

// Rotating back to landscape offers fullscreen automatically (needs a recent
// tap's transient activation on most browsers, so it may silently no-op —
// the fullscreen disc remains the reliable path).
const { enterFullscreen } = useFullscreen()

watch(portrait, (isPortrait) => {
  if (isPortrait) {
    joystickRef.value?.reset()
    joystickActive = false
    lastAxisX = 0
    lastAxisY = 0
    sprintOn.value = false
  } else if (touchOnly.value) {
    void enterFullscreen()
  }
})

onBeforeUnmount(() => {
  setMoveAxes(0, 0, false)
})
</script>

<template>
  <div v-if="touchOnly" class="touch-root" @contextmenu.prevent>
    <TouchLookSurface v-if="!portrait" @look="(dx, dy) => emit('look', dx, dy)" />

    <template v-if="!portrait">
      <TouchBrightness />
      <TouchFullscreenButton />
      <TouchJoystick
        ref="joystickRef"
        :sprinting="sprintOn"
        @vector="onJoystickVector"
      />
      <TouchActionCluster
        :run-on="sprintOn"
        :action-label="actionLabel"
        :action-active="actionActive"
        @toggle-run="onToggleRun"
        @action="onAction"
      />
    </template>
  </div>

  <RotateGate v-if="touchOnly && portrait" />
</template>

<style scoped>
.touch-root {
  position: fixed;
  inset: 0;
  pointer-events: none;
  user-select: none;
  -webkit-user-select: none;
  -webkit-tap-highlight-color: transparent;
}
</style>
