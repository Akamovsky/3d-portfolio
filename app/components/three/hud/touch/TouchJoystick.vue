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
  /* Recessed glass control well with a raised layered rim. */
  background:
    radial-gradient(circle at 34% 26%, rgba(255, 255, 255, 0.12), transparent 40%),
    radial-gradient(circle at 50% 50%, rgba(9, 11, 17, 0.62) 0%, rgba(7, 9, 14, 0.82) 68%, rgba(3, 5, 8, 0.92) 100%);
  border: 1px solid rgba(255, 221, 170, 0.26);
  box-shadow:
    inset 0 2px 8px rgba(0, 0, 0, 0.72),
    inset 0 -2px 2px rgba(255, 247, 232, 0.1),
    0 5px 0 -1px rgba(5, 7, 11, 0.9),
    0 13px 26px rgba(0, 0, 0, 0.52);
  pointer-events: auto;
  touch-action: none;
}

.joystick::before,
.joystick::after {
  content: '';
  position: absolute;
  background: rgba(255, 206, 140, 0.24);
  box-shadow: 0 0 6px rgba(255, 190, 90, 0.16);
}

.joystick::before {
  left: 50%;
  top: 13%;
  bottom: 13%;
  width: 1px;
}

.joystick::after {
  top: 50%;
  left: 13%;
  right: 13%;
  height: 1px;
}

.joystick.is-sprinting {
  border-color: rgba(255, 190, 90, 0.9);
  box-shadow:
    inset 0 2px 8px rgba(0, 0, 0, 0.72),
    inset 0 -2px 2px rgba(255, 247, 232, 0.1),
    0 5px 0 -1px rgba(5, 7, 11, 0.9),
    0 13px 26px rgba(0, 0, 0, 0.52),
    0 0 24px rgba(255, 190, 90, 0.22);
}

.joystick-thumb {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 44%;
  height: 44%;
  border-radius: 50%;
  border: 1px solid rgba(255, 236, 200, 0.62);
  background:
    radial-gradient(circle at 34% 28%, rgba(255, 255, 255, 0.55) 0%, rgba(255, 255, 255, 0.08) 38%, transparent 52%),
    radial-gradient(circle at 50% 62%, #39455c 0%, #1a2130 62%, #0d1118 100%);
  box-shadow:
    inset 0 2px 4px rgba(255, 247, 232, 0.28),
    inset 0 -4px 8px rgba(0, 0, 0, 0.6),
    0 4px 0 rgba(4, 6, 10, 0.88),
    0 8px 16px rgba(0, 0, 0, 0.5);
  transform: translate(-50%, -50%);
}

.joystick.is-sprinting .joystick-thumb {
  border-color: rgba(255, 205, 135, 0.92);
  background:
    radial-gradient(circle at 34% 28%, rgba(255, 255, 255, 0.58) 0%, rgba(255, 255, 255, 0.1) 38%, transparent 52%),
    radial-gradient(circle at 50% 62%, #e0a14e 0%, #8f551c 66%, #4d2c0c 100%);
  box-shadow:
    inset 0 2px 4px rgba(255, 247, 232, 0.35),
    inset 0 -4px 8px rgba(60, 30, 4, 0.55),
    0 4px 0 rgba(65, 38, 10, 0.9),
    0 8px 16px rgba(0, 0, 0, 0.5),
    0 0 20px rgba(255, 190, 90, 0.26);
}

@media (max-height: 430px) {
  .joystick {
    width: clamp(5.5rem, 30dvh, 6.5rem);
    height: clamp(5.5rem, 30dvh, 6.5rem);
  }
}
</style>
