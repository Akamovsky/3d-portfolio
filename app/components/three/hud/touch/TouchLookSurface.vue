<script setup lang="ts">
import { resumeAudio } from '~/utils/audio/sfx'

/** Full-screen drag-to-look surface under the controls (no pointer lock). */
const emit = defineEmits<{ look: [dxPx: number, dyPx: number] }>()

let pointerId: number | null = null
let lastX = 0
let lastY = 0

function capturePointer(event: PointerEvent): void {
  const el = event.currentTarget as HTMLElement | null
  try {
    if (el && typeof el.setPointerCapture === 'function') el.setPointerCapture(event.pointerId)
  } catch {
    // Capture is optional; the surface itself still receives moves.
  }
}

function onDown(event: PointerEvent): void {
  resumeAudio()
  if (pointerId !== null) return
  pointerId = event.pointerId
  lastX = event.clientX
  lastY = event.clientY
  capturePointer(event)
}

function onMove(event: PointerEvent): void {
  if (event.pointerId !== pointerId) return
  const dx = event.clientX - lastX
  const dy = event.clientY - lastY
  lastX = event.clientX
  lastY = event.clientY
  emit('look', dx, dy)
}

function onEnd(event: PointerEvent): void {
  if (event.pointerId === pointerId) pointerId = null
}
</script>

<template>
  <div
    class="look-surface"
    data-testid="look-surface"
    @pointerdown="onDown"
    @pointermove="onMove"
    @pointerup="onEnd"
    @pointercancel="onEnd"
  />
</template>

<style scoped>
.look-surface {
  position: absolute;
  inset: 0;
  z-index: 15;
  pointer-events: auto;
  touch-action: none;
}
</style>
