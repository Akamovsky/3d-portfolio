<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useTouchMode } from '~/composables/useTouchMode'
import { joystickVector } from '~/utils/input/touchControls'
import { setMoveAxes } from '~/utils/input/moveInput'
import { useActLabel } from '~/composables/useActLabel'
import { useDeviceState } from '~/stores/deviceState'
import { useFlashlightState, setFlashlightBrightness } from '~/stores/flashlightState'
import { flashlightConfig } from '~/config/three/flashlight.config'
import { resumeAudio } from '~/utils/audio/sfx'

/**
 * Minimal touch controls (phones/tablets in landscape) — deliberately
 * only four elements on screen: the move joystick, RUN, ACT, fullscreen.
 *
 * - Joystick = WALK. Full tilt is full walk speed (1.4 m/s), never a run.
 * - RUN is a separate toggle: while on, joystick input sprints.
 * - ACT replays the desktop click/E branch via the shared handlers in
 *   usePlayerControls (context priority reader > paper > crate > social
 *   > flashlight toggle), so there is no separate LIGHT/brightness chrome.
 * - Drag anywhere else is drag-to-look. No pointer lock is taken on touch.
 *
 * Layering: look surface z-15 under the HUD prompts (z-20) and reader
 * (z-25), controls z-16, rotate gate z-60 as a template sibling (a fixed
 * root forms a stacking context that would trap a child's z-60 below the
 * prompts — see the sibling note in the template).
 */
const emit = defineEmits<{
  look: [dxPx: number, dyPx: number]
  action: []
}>()

const { touchOnly, portrait } = useTouchMode()

const { laserEquipped } = useDeviceState()
const { brightness } = useFlashlightState()

/** ACT label from the shared composable (prompts render the same value). */
const actionLabel = useActLabel()
const actionActive = computed(() => actionLabel.value !== 'ACT')

// ---------------------------------------------------------------------------
// Virtual joystick (fixed base; walk speed only — sprint is RUN below)
// ---------------------------------------------------------------------------

const joystickBase = ref<HTMLElement | null>(null)
const thumbX = ref(0)
const thumbY = ref(0)
const sprintOn = ref(false)
let joystickPointerId: number | null = null
let lastAxisX = 0
let lastAxisY = 0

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
  lastAxisX = vector.axisX
  lastAxisY = vector.axisY
  setMoveAxes(vector.axisX, vector.axisY, sprintOn.value)
}

function resetJoystick(): void {
  joystickPointerId = null
  thumbX.value = 0
  thumbY.value = 0
  lastAxisX = 0
  lastAxisY = 0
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
  emit('look', dx, dy)
}

function onLookEnd(event: PointerEvent): void {
  if (event.pointerId === lookPointerId) lookPointerId = null
}

// ---------------------------------------------------------------------------
// Buttons: ACT (context action), RUN (sprint toggle), fullscreen
// ---------------------------------------------------------------------------

function onBrightnessInput(event: Event): void {
  resumeAudio()
  setFlashlightBrightness(Number((event.target as HTMLInputElement).value))
}

function onActionPress(event: PointerEvent): void {
  event.preventDefault()
  resumeAudio()
  emit('action')
}

function onRunPress(event: PointerEvent): void {
  event.preventDefault()
  resumeAudio()
  sprintOn.value = !sprintOn.value
  // Applies mid-stride too: toggling RUN while the stick is held takes
  // effect on the very next move command.
  if (joystickPointerId !== null) {
    setMoveAxes(lastAxisX, lastAxisY, sprintOn.value)
  }
}

const isFullscreen = ref(false)

function onFullscreenChange(): void {
  isFullscreen.value = document.fullscreenElement !== null
}

async function enterFullscreen(): Promise<void> {
  try {
    if (document.fullscreenElement) return
    if (typeof document.documentElement.requestFullscreen !== 'function') return
    await document.documentElement.requestFullscreen()
  } catch {
    // Rejected (no transient activation — e.g. rotating without a recent
    // tap) or unsupported (iPhone Safari elements): stay windowed and
    // let the fullscreen button do it on the next tap.
  }
}

async function onFullscreenPress(event: PointerEvent): Promise<void> {
  event.preventDefault()
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen()
    } else {
      await enterFullscreen()
    }
  } catch {
    // Stay windowed.
  }
}

onMounted(() => {
  document.addEventListener('fullscreenchange', onFullscreenChange)
})

// Rotating to portrait mid-drag orphans the tracked pointers (the gate
// covers the screen); drop the stick and the sprint toggle so the
// player cannot drift or keep running on return to landscape.
// Rotating BACK to landscape offers fullscreen automatically (it needs
// a recent tap's transient activation on most browsers, so it may
// silently no-op — the fullscreen button remains the reliable path).
watch(portrait, (isPortrait) => {
  if (isPortrait) {
    resetJoystick()
    lookPointerId = null
    sprintOn.value = false
  } else if (touchOnly.value) {
    void enterFullscreen()
  }
})

onBeforeUnmount(() => {
  document.removeEventListener('fullscreenchange', onFullscreenChange)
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
      <!-- Tiny brightness slider (top-left, flashlight in hand only):
           the wheel's touch equivalent, one small pill. -->
      <div
        v-if="!laserEquipped"
        class="brightness-control"
        data-testid="touch-brightness-control"
      >
        <svg
          class="brightness-icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </svg>
        <input
          class="brightness-slider"
          data-testid="touch-brightness"
          type="range"
          :min="flashlightConfig.brightness.min"
          :max="flashlightConfig.brightness.max"
          step="0.05"
          :value="brightness"
          aria-label="Flashlight brightness"
          @input="onBrightnessInput"
        />
      </div>

      <button
        type="button"
        class="touch-btn fullscreen-btn"
        data-testid="touch-fullscreen"
        :aria-pressed="isFullscreen"
        :aria-label="isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'"
        @pointerdown="onFullscreenPress"
      >
        <svg
          v-if="!isFullscreen"
          class="fs-icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M8 3H5a2 2 0 0 0-2 2v3" />
          <path d="M16 3h3a2 2 0 0 1 2 2v3" />
          <path d="M8 21H5a2 2 0 0 1-2-2v-3" />
          <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
        </svg>
        <svg
          v-else
          class="fs-icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M8 3v3a2 2 0 0 1-2 2H3" />
          <path d="M21 8h-3a2 2 0 0 1-2-2V3" />
          <path d="M3 16h3a2 2 0 0 1 2 2v3" />
          <path d="M16 21v-3a2 2 0 0 1 2-2h3" />
        </svg>
      </button>

      <div
        ref="joystickBase"
        class="joystick"
        :class="{ 'is-sprinting': sprintOn }"
        data-testid="touch-joystick"
        role="application"
        aria-label="Move joystick. Walking speed; use RUN to sprint."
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
        <button
          type="button"
          class="touch-btn run-btn"
          :class="{ 'is-on': sprintOn }"
          data-testid="touch-run"
          :aria-pressed="sprintOn"
          aria-label="Toggle sprint"
          @pointerdown="onRunPress"
        >
          RUN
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

.run-btn {
  width: 5rem;
  height: 2.9rem;
  border-radius: 999px;
  font-size: 0.72rem;
}

.run-btn.is-on {
  border-color: rgba(255, 190, 90, 0.95);
  background: rgba(70, 48, 18, 0.6);
  color: #ffbe5a;
}

.brightness-control {
  position: absolute;
  top: calc(env(safe-area-inset-top, 0px) + 0.75rem);
  left: calc(env(safe-area-inset-left, 0px) + 0.9rem);
  z-index: 16;
  display: flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.4rem 0.6rem;
  border-radius: 999px;
  background: rgba(8, 8, 10, 0.55);
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: #e8dec8;
  pointer-events: auto;
}

.brightness-icon {
  width: 1rem;
  height: 1rem;
  flex: none;
}

.brightness-slider {
  width: 5.5rem;
  accent-color: #ffbe5a;
  margin: 0;
}

.fullscreen-btn {
  position: absolute;
  top: calc(env(safe-area-inset-top, 0px) + 0.75rem);
  right: calc(env(safe-area-inset-right, 0px) + 0.9rem);
  z-index: 16;
  width: 2.75rem;
  height: 2.75rem;
}

.fs-icon {
  width: 1.15rem;
  height: 1.15rem;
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
  .run-btn {
    width: 4.25rem;
    height: 2.5rem;
    font-size: 0.66rem;
  }
  .fullscreen-btn {
    width: 2.5rem;
    height: 2.5rem;
  }
  .brightness-slider {
    width: 4.5rem;
  }
}
</style>
