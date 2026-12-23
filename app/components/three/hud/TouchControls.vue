<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useTouchMode } from '~/composables/useTouchMode'
import { setMoveAxes } from '~/utils/input/moveInput'
import { useActLabel } from '~/composables/useActLabel'
import { useI18n } from '~/composables/useI18n'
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
const { t } = useI18n()
const actionActive = computed(() => actionLabel.value !== t('actions.ACT'))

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

// Auto-fullscreen on phone rotation:
// 1. Entering landscape tries fullscreen immediately and locks landscape
//    while fullscreen.
// 2. Most mobile browsers only grant Fullscreen from a user gesture, so any
//    first tap/touch/key while in landscape also requests fullscreen (the
//    pointerdown capture listener runs before buttons/joystick handlers).
const { isFullscreen, enterFullscreen } = useFullscreen()
let retryPending = false

function lockLandscape(): void {
  try {
    const orientation = window.screen?.orientation as
      | (ScreenOrientation & { lock?: (o: string) => Promise<void> })
      | undefined
    void orientation?.lock?.('landscape').catch(() => {})
  } catch {
    // Orientation lock unsupported — fullscreen still applies.
  }
}

function requestAutoFullscreen(): void {
  if (!touchOnly.value || portrait.value) return
  if (typeof document !== 'undefined' && document.fullscreenElement) {
    lockLandscape()
    retryPending = false
    return
  }
  retryPending = true
  void enterFullscreen().then(() => {
    if (typeof document !== 'undefined' && document.fullscreenElement) {
      retryPending = false
      if (!portrait.value) lockLandscape()
    }
  })
}

function onGesture(): void {
  if (!touchOnly.value || portrait.value) return
  if (typeof document !== 'undefined' && document.fullscreenElement) {
    retryPending = false
    return
  }
  // Keep trying on gestures until the browser grants fullscreen.
  requestAutoFullscreen()
}

watch(portrait, (isPortrait) => {
  if (isPortrait) {
    joystickRef.value?.reset()
    joystickActive = false
    lastAxisX = 0
    lastAxisY = 0
    sprintOn.value = false
  } else if (touchOnly.value) {
    requestAutoFullscreen()
  }
})

onMounted(() => {
  if (touchOnly.value && !portrait.value) requestAutoFullscreen()
  window.addEventListener('pointerdown', onGesture, { capture: true })
  window.addEventListener('pointerup', onGesture, { capture: true })
  window.addEventListener('touchstart', onGesture, { capture: true, passive: true })
  window.addEventListener('touchend', onGesture, { capture: true, passive: true })
  window.addEventListener('click', onGesture, { capture: true })
  window.addEventListener('keydown', onGesture, { capture: true })
})

onBeforeUnmount(() => {
  setMoveAxes(0, 0, false)
  window.removeEventListener('pointerdown', onGesture, { capture: true })
  window.removeEventListener('pointerup', onGesture, { capture: true })
  window.removeEventListener('touchstart', onGesture, { capture: true })
  window.removeEventListener('touchend', onGesture, { capture: true })
  window.removeEventListener('click', onGesture, { capture: true })
  window.removeEventListener('keydown', onGesture, { capture: true })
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
