<script setup lang="ts">
import { ref } from 'vue'
import { joystickVector } from '~/utils/input/touchControls'
import { resumeAudio } from '~/utils/audio/sfx'
import { useI18n } from '~/composables/useI18n'

/**
 * Virtual move stick: fixed base, walk-speed magnitude only (sprint is the
 * separate RUN toggle). Emits shaped axes + active flag; the parent applies
 * the current sprint state via setMoveAxes.
 */
defineProps<{ sprinting: boolean }>()
const { t } = useI18n()
const emit = defineEmits<{
  vector: [axisX: number, axisY: number, active: boolean]
}>()

const base = ref<HTMLElement | null>(null)
const thumbX = ref(0)
const thumbY = ref(0)
let pointerId: number | null = null

function capturePointer(event: PointerEvent): void {
  const el = event.currentTarget as HTMLElement | null
  try {
    if (el && typeof el.setPointerCapture === 'function') {
      el.setPointerCapture(event.pointerId)
    }
  } catch {
    // Capture is a nicety (fast drags leaving the base); handlers also
    // listen on the base itself, so this may simply fail.
  }
}

function update(event: PointerEvent): void {
  const el = base.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  if (rect.width <= 0) return
  const centerX = rect.left + rect.width / 2
  const centerY = rect.top + rect.height / 2
  // Thumb is 44% of the base, so travel is (1 - 0.44) / 2 = 28% of width.
  const maxRadius = rect.width * 0.28
  const vector = joystickVector(event.clientX - centerX, event.clientY - centerY, maxRadius)
  thumbX.value = vector.offsetX
  thumbY.value = vector.offsetY
  emit('vector', vector.axisX, vector.axisY, true)
}

function reset(): void {
  pointerId = null
  thumbX.value = 0
  thumbY.value = 0
  emit('vector', 0, 0, false)
}

function onDown(event: PointerEvent): void {
  resumeAudio()
  if (pointerId !== null) return
  pointerId = event.pointerId
  capturePointer(event)
  update(event)
}

function onMove(event: PointerEvent): void {
  if (event.pointerId !== pointerId) return
  update(event)
}

function onEnd(event: PointerEvent): void {
  if (event.pointerId !== pointerId) return
  reset()
}

defineExpose({ reset })
</script>

<template>
  <div
    ref="base"
    class="joystick"
    :class="{ 'is-sprinting': sprinting }"
    data-testid="touch-joystick"
    role="application"
    :aria-label="t('touch.joystickAria')"
    @pointerdown="onDown"
    @pointermove="onMove"
    @pointerup="onEnd"
    @pointercancel="onEnd"
  >
    <div
      class="joystick-thumb"
      :style="{
        transform: `translate(calc(-50% + ${thumbX}px), calc(-50% + ${thumbY}px))`
      }"
    />
  </div>
</template>

<style scoped>
.joystick {
  position: absolute;
  left: calc(env(safe-area-inset-left, 0px) + 1rem);
  bottom: calc(env(safe-area-inset-bottom, 0px) + 1rem);
  z-index: 16;
  width: clamp(6.5rem, 32dvh, 8rem);
  height: clamp(6.5rem, 32dvh, 8rem);
  border-radius: 50%;
  background: rgba(10, 10, 12, 0.45);
  border: 1px solid rgba(232, 222, 200, 0.35);
  pointer-events: auto;
  touch-action: none;
}

.joystick::before,
.joystick::after {
  content: '';
  position: absolute;
  background: rgba(232, 222, 200, 0.18);
}

.joystick::before {
  left: 50%;
  top: 12%;
  bottom: 12%;
  width: 1px;
}

.joystick::after {
  top: 50%;
  left: 12%;
  right: 12%;
  height: 1px;
}

.joystick.is-sprinting {
  border-color: rgba(255, 190, 90, 0.9);
}

.joystick-thumb {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 44%;
  height: 44%;
  border-radius: 50%;
  background: rgba(232, 222, 200, 0.22);
  border: 1px solid rgba(232, 222, 200, 0.55);
  transform: translate(-50%, -50%);
}

.joystick.is-sprinting .joystick-thumb {
  background: rgba(255, 190, 90, 0.35);
  border-color: rgba(255, 190, 90, 0.9);
}

@media (max-height: 430px) {
  .joystick {
    width: clamp(5.5rem, 30dvh, 6.5rem);
    height: clamp(5.5rem, 30dvh, 6.5rem);
  }
}
</style>
