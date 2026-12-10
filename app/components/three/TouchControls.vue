<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useTouchMode } from '~/composables/useTouchMode'
import { joystickVector } from '~/utils/input/touchControls'
import { setMoveAxes } from '~/utils/input/moveInput'
import { useBoxReader } from '~/stores/boxReader'
import { useSocialLinkState } from '~/stores/socialLinkState'
import { useInteractionState } from '~/stores/interactionState'
import { useDeviceState } from '~/stores/deviceState'
import { useFlashlightState } from '~/stores/flashlightState'
import { resumeAudio } from '~/utils/audio/sfx'

/**
 * Touch controls (phones/tablets in landscape): an analog joystick for
 * movement, drag-to-look on the rest of the screen, and contextual
 * buttons that replay the exact desktop gestures — ACT is the
 * click/E branch the HUD prompts describe, LIGHT is F, −/+ is the wheel.
 * The page never takes pointer lock on touch; every action flows through
 * the same handlers usePlayerControls exposes to the mouse/keyboard.
 *
 * Layering: the look surface sits at z-15 under the HUD (mute button and
 * the reader panel stay tappable), the controls at z-16, and the
 * rotate-to-landscape gate above everything at z-60 while portrait.
 */
const emit = defineEmits<{
  look: [dxPx: number, dyPx: number]
  action: []
  deviceToggle: []
  brightness: [direction: 1 | -1]
}>()

const { touchOnly, portrait } = useTouchMode()

const { open, hovered: boxHovered } = useBoxReader()
const { hovered: socialHovered } = useSocialLinkState()
const { paper, interactable } = useInteractionState()
const { laserEquipped } = useDeviceState()
const { enabled: flashlightOn, brightness } = useFlashlightState()

/** ACT label mirrors activateContext()'s priority in usePlayerControls. */
const actionLabel = computed(() => {
  if (open.value !== null) return 'CLOSE'
  if (paper.value === 'held') return 'PUT BACK'
  if (interactable.value) return 'TAKE'
  if (boxHovered.value !== null) return 'OPEN'
  if (socialHovered.value !== null) return 'VISIT'
  if (!laserEquipped.value) return 'LIGHT'
  return 'ACT'
})
const actionActive = computed(() => actionLabel.value !== 'ACT')
const brightnessPct = computed(() => `${Math.round(brightness.value * 100)}%`)

// ---------------------------------------------------------------------------
// Virtual joystick (fixed base, thumb follows the finger within travel)
// ---------------------------------------------------------------------------

const joystickBase = ref<HTMLElement | null>(null)
const thumbX = ref(0)
const thumbY = ref(0)
const sprinting = ref(false)
let joystickPointerId: number | null = null
const hasMoved = ref(false)

function capturePointer(event: PointerEvent): void {
  const el = event.currentTarget as HTMLElement | null
  try {
    if (el && typeof el.setPointerCapture === 'function') {
      el.setPointerCapture(event.pointerId)
    }
  } catch {
    // Capture is a nicety (fast drags leaving the base); the move/up
    // handlers also listen on the base itself, so this may simply fail.
  }
}

function updateJoystick(event: PointerEvent): void {
  const base = joystickBase.value
  if (!base) return
  const rect = base.getBoundingClientRect()
  if (rect.width <= 0) return
  const centerX = rect.left + rect.width / 2
  const centerY = rect.top + rect.height / 2
  // Thumb is 44% of the base, so travel is (1 - 0.44) / 2 = 28% of width.
  const maxRadius = rect.width * 0.28
  const vector = joystickVector(event.clientX - centerX, event.clientY - centerY, maxRadius)
  thumbX.value = vector.offsetX
  thumbY.value = vector.offsetY
  sprinting.value = vector.sprint
  if (vector.magnitude > 0) hasMoved.value = true
  setMoveAxes(vector.axisX, vector.axisY, vector.sprint)
}

function resetJoystick(): void {
  joystickPointerId = null
  thumbX.value = 0
  thumbY.value = 0
  sprinting.value = false
  setMoveAxes(0, 0, false)
}

function onJoystickDown(event: PointerEvent): void {
  resumeAudio()
  if (joystickPointerId !== null) return
  joystickPointerId = event.pointerId
  capturePointer(event)
  updateJoystick(event)
}

function onJoystickMove(event: PointerEvent): void {
  if (event.pointerId !== joystickPointerId) return
  updateJoystick(event)
}

function onJoystickEnd(event: PointerEvent): void {
  if (event.pointerId !== joystickPointerId) return
  resetJoystick()
}

// ---------------------------------------------------------------------------
// Drag-to-look surface (anywhere that is not a control)
// ---------------------------------------------------------------------------

let lookPointerId: number | null = null
let lookLastX = 0
let lookLastY = 0
const hasLooked = ref(false)

function onLookDown(event: PointerEvent): void {
  resumeAudio()
  if (lookPointerId !== null) return
  lookPointerId = event.pointerId
  lookLastX = event.clientX
  lookLastY = event.clientY
  capturePointer(event)
}

function onLookMove(event: PointerEvent): void {
  if (event.pointerId !== lookPointerId) return
  const dx = event.clientX - lookLastX
  const dy = event.clientY - lookLastY
  lookLastX = event.clientX
  lookLastY = event.clientY
  if (Math.abs(dx) + Math.abs(dy) > 2) hasLooked.value = true
  emit('look', dx, dy)
}

function onLookEnd(event: PointerEvent): void {
  if (event.pointerId === lookPointerId) lookPointerId = null
}

// ---------------------------------------------------------------------------
// Buttons
// ---------------------------------------------------------------------------

function onActionPress(event: PointerEvent): void {
  event.preventDefault()
  resumeAudio()
  emit('action')
}

function onDeviceTogglePress(event: PointerEvent): void {
  event.preventDefault()
  resumeAudio()
  emit('deviceToggle')
}

// Brightness steps repeat while held, like spinning the wheel on desktop:
// an immediate step, a short pause, then a steady repeat.
let repeatTimeout: ReturnType<typeof setTimeout> | null = null
let repeatInterval: ReturnType<typeof setInterval> | null = null

function stopBrightnessRepeat(): void {
  if (repeatTimeout !== null) {
    clearTimeout(repeatTimeout)
    repeatTimeout = null
  }
  if (repeatInterval !== null) {
    clearInterval(repeatInterval)
    repeatInterval = null
  }
}

function onBrightnessPress(event: PointerEvent, direction: 1 | -1): void {
  event.preventDefault()
  resumeAudio()
  stopBrightnessRepeat()
  emit('brightness', direction)
  repeatTimeout = setTimeout(() => {
    repeatInterval = setInterval(() => emit('brightness', direction), 110)
  }, 350)
}

// Rotating to portrait mid-drag orphans the tracked pointers (the gate
// covers the screen); drop the stick so the player cannot drift on.
watch(portrait, (isPortrait) => {
  if (isPortrait) {
    resetJoystick()
    lookPointerId = null
    stopBrightnessRepeat()
  }
})

onBeforeUnmount(() => {
  stopBrightnessRepeat()
  setMoveAxes(0, 0, false)
})
</script>

<template>
  <div v-if="touchOnly" class="touch-root" @contextmenu.prevent>
    <div
      class="look-surface"
      data-testid="look-surface"
      @pointerdown="onLookDown"
      @pointermove="onLookMove"
      @pointerup="onLookEnd"
      @pointercancel="onLookEnd"
    />

    <template v-if="!portrait">
      <p class="touch-help" :class="{ 'is-hidden': hasMoved && hasLooked }">
        Left stick to move · drag to look · push stick to the edge to sprint
      </p>

      <div
        ref="joystickBase"
        class="joystick"
        :class="{ 'is-sprinting': sprinting }"
        data-testid="touch-joystick"
        role="application"
        aria-label="Move joystick. Push to the edge to sprint."
        @pointerdown="onJoystickDown"
        @pointermove="onJoystickMove"
        @pointerup="onJoystickEnd"
        @pointercancel="onJoystickEnd"
      >
        <div
          class="joystick-thumb"
          :style="{
            transform: `translate(calc(-50% + ${thumbX}px), calc(-50% + ${thumbY}px))`
          }"
        />
      </div>

      <div class="touch-cluster">
        <div v-if="!laserEquipped && flashlightOn" class="brightness-row">
          <button
            type="button"
            class="touch-btn brightness-btn"
            data-testid="touch-brightness-down"
            aria-label="Dim the flashlight"
            @pointerdown="(e) => onBrightnessPress(e, -1)"
            @pointerup="stopBrightnessRepeat"
            @pointercancel="stopBrightnessRepeat"
            @pointerleave="stopBrightnessRepeat"
          >
            −
          </button>
          <span class="brightness-value">{{ brightnessPct }}</span>
          <button
            type="button"
            class="touch-btn brightness-btn"
            data-testid="touch-brightness-up"
            aria-label="Brighten the flashlight"
            @pointerdown="(e) => onBrightnessPress(e, 1)"
            @pointerup="stopBrightnessRepeat"
            @pointercancel="stopBrightnessRepeat"
            @pointerleave="stopBrightnessRepeat"
          >
            +
          </button>
        </div>

        <button
          v-if="!laserEquipped"
          type="button"
          class="touch-btn light-btn"
          data-testid="touch-light"
          :aria-pressed="flashlightOn"
          aria-label="Toggle the flashlight"
          @pointerdown="onDeviceTogglePress"
        >
          <span class="light-dot" :class="{ on: flashlightOn }" aria-hidden="true" />
          LIGHT
        </button>

        <button
          type="button"
          class="touch-btn action-btn"
          :class="{ 'is-active': actionActive }"
          data-testid="touch-action"
          :aria-label="actionLabel"
          @pointerdown="onActionPress"
        >
          {{ actionLabel }}
        </button>
      </div>
    </template>

  </div>

  <!-- Sibling of the fixed root, not a child: a fixed element always forms
       a stacking context, which would trap this gate's z-60 UNDER the HUD
       prompts (z-20 in the container's context). As a sibling it competes
       globally and truly covers everything while portrait. -->
  <div
    v-if="touchOnly && portrait"
    class="rotate-overlay"
    data-testid="rotate-overlay"
  >
    <div class="rotate-phone" aria-hidden="true"><span class="rotate-notch" /></div>
    <h1>Rotate your device</h1>
    <p>This walkthrough runs in landscape — turn your phone sideways to step into the room.</p>
  </div>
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

.look-surface {
  position: absolute;
  inset: 0;
  z-index: 15;
  pointer-events: auto;
  touch-action: none;
}

.touch-help {
  position: absolute;
  top: calc(env(safe-area-inset-top, 0px) + 0.7rem);
  left: 50%;
  transform: translateX(-50%);
  z-index: 16;
  margin: 0;
  max-width: 92vw;
  text-align: center;
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 0.78rem;
  letter-spacing: 0.05em;
  color: rgba(232, 222, 200, 0.75);
  background: rgba(8, 8, 10, 0.45);
  border-radius: 999px;
  padding: 0.3rem 0.8rem;
  pointer-events: none;
  transition: opacity 0.5s ease;
}

.touch-help.is-hidden {
  opacity: 0;
}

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

.touch-cluster {
  position: absolute;
  right: calc(env(safe-area-inset-right, 0px) + 1rem);
  bottom: calc(env(safe-area-inset-bottom, 0px) + 1rem);
  z-index: 16;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.6rem;
  pointer-events: none;
}

.touch-btn {
  pointer-events: auto;
  touch-action: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  border-radius: 50%;
  border: 1px solid rgba(232, 222, 200, 0.4);
  background: rgba(10, 10, 12, 0.55);
  color: #e8dec8;
  font-family: Georgia, 'Times New Roman', serif;
  letter-spacing: 0.1em;
  cursor: pointer;
  transition: background 0.12s ease, transform 0.12s ease, border-color 0.12s ease;
}

.touch-btn:active {
  transform: scale(0.95);
  background: rgba(255, 190, 90, 0.25);
}

.action-btn {
  width: 5rem;
  height: 5rem;
  font-size: 0.8rem;
  font-weight: bold;
}

.action-btn.is-active {
  border-color: rgba(255, 190, 90, 0.95);
  background: rgba(70, 48, 18, 0.55);
}

.light-btn {
  width: 5rem;
  height: 2.9rem;
  border-radius: 999px;
  font-size: 0.72rem;
}

.light-dot {
  width: 0.5rem;
  height: 0.5rem;
  border-radius: 50%;
  background: rgba(232, 222, 200, 0.25);
}

.light-dot.on {
  background: #ffbe5a;
  box-shadow: 0 0 8px rgba(255, 190, 90, 0.9);
}

.brightness-row {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  pointer-events: none;
}

.brightness-btn {
  width: 2.75rem;
  height: 2.75rem;
  font-size: 1.1rem;
}

.brightness-value {
  min-width: 3.2rem;
  text-align: center;
  font-family: 'Courier New', monospace;
  font-size: 0.75rem;
  color: rgba(232, 222, 200, 0.85);
  background: rgba(8, 8, 10, 0.55);
  border-radius: 999px;
  padding: 0.25rem 0.4rem;
}

.rotate-overlay {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  padding: 2rem;
  text-align: center;
  /* Fully opaque: a translucent gate let the HUD prompt behind it read
     as a live instruction while the player is meant to rotate. */
  background: #0b0d12;
  pointer-events: auto;
  touch-action: none;
}

.rotate-overlay h1 {
  margin: 1rem 0 0;
  font-size: clamp(1.15rem, 5vw, 1.5rem);
  font-weight: normal;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #fff;
  font-family: Georgia, 'Times New Roman', serif;
}

.rotate-overlay p {
  margin: 0;
  max-width: 24rem;
  font-size: clamp(0.85rem, 3.5vw, 0.98rem);
  line-height: 1.55;
  color: #d8d3c8;
  font-family: Georgia, 'Times New Roman', serif;
}

.rotate-phone {
  position: relative;
  width: 3.4rem;
  height: 5.4rem;
  border: 2px solid rgba(232, 222, 200, 0.75);
  border-radius: 0.6rem;
  animation: rotate-phone 1.8s ease-in-out infinite alternate;
}

.rotate-notch {
  position: absolute;
  top: 0.35rem;
  left: 50%;
  width: 1.1rem;
  height: 0.22rem;
  margin-left: -0.55rem;
  border-radius: 999px;
  background: rgba(232, 222, 200, 0.5);
}

@keyframes rotate-phone {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(-78deg);
  }
}

/* Short landscape screens (phones held sideways): shrink the cluster so
   nothing crowds the hint slot at the bottom center. */
@media (max-height: 430px) {
  .joystick {
    width: clamp(5.5rem, 30dvh, 6.5rem);
    height: clamp(5.5rem, 30dvh, 6.5rem);
  }
  .action-btn {
    width: 4.25rem;
    height: 4.25rem;
    font-size: 0.72rem;
  }
  .light-btn {
    width: 4.25rem;
    height: 2.5rem;
    font-size: 0.66rem;
  }
  .brightness-btn {
    width: 2.4rem;
    height: 2.4rem;
  }
}
</style>
