<script setup lang="ts">
import { resumeAudio } from '~/utils/audio/sfx'
import { useI18n } from '~/composables/useI18n'

/** Bottom-right touch cluster: RUN toggle (sprint) + contextual ACT button. */
defineProps<{
  runOn: boolean
  actionLabel: string
  actionActive: boolean
}>()
const emit = defineEmits<{ toggleRun: []; action: [] }>()
const { t } = useI18n()

function onRunPress(event: PointerEvent): void {
  event.preventDefault()
  resumeAudio()
  emit('toggleRun')
}

function onActionPress(event: PointerEvent): void {
  event.preventDefault()
  resumeAudio()
  emit('action')
}
</script>

<template>
  <div class="touch-cluster">
    <button
      type="button"
      class="touch-btn run-btn"
      :class="{ 'is-on': runOn }"
      data-testid="touch-run"
      :aria-pressed="runOn"
      :aria-label="t('touch.runAria')"
      @pointerdown="onRunPress"
    >
      {{ t('touch.run') }}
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

<style scoped>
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
  border-radius: 999px;
  border: 1px solid rgba(255, 221, 170, 0.24);
  background: var(--glass-disc-bg);
  -webkit-backdrop-filter: blur(8px) saturate(1.25);
  backdrop-filter: blur(8px) saturate(1.25);
  color: var(--ui-ink);
  font-family: Georgia, 'Times New Roman', serif;
  font-weight: 600;
  letter-spacing: 0.1em;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.55);
  cursor: pointer;
  box-shadow:
    inset 0 1px 0 rgba(255, 247, 232, 0.3),
    inset 0 -2px 4px rgba(0, 0, 0, 0.55),
    0 4px 0 rgba(5, 7, 11, 0.95),
    0 8px 0 -2px rgba(5, 7, 11, 0.42),
    0 14px 24px rgba(0, 0, 0, 0.48);
  transition:
    transform 0.15s var(--ui-ease),
    box-shadow 0.15s var(--ui-ease),
    background 0.14s ease,
    border-color 0.14s ease,
    color 0.14s ease;
}

.touch-btn:active {
  transform: translateY(2px) scale(0.96);
  color: #ffd28a;
  border-color: rgba(255, 190, 90, 0.78);
  box-shadow:
    inset 0 2px 5px rgba(0, 0, 0, 0.58),
    0 1px 0 rgba(5, 7, 11, 0.95),
    0 4px 10px rgba(0, 0, 0, 0.38),
    0 0 20px rgba(255, 190, 90, 0.18);
}

.action-btn {
  width: 5rem;
  height: 5rem;
  font-size: 0.8rem;
  font-weight: 700;
}

.action-btn.is-active {
  border-color: rgba(255, 214, 150, 0.92);
  color: #ffe2b0;
  background:
    radial-gradient(circle at 34% 26%, rgba(255, 255, 255, 0.24), transparent 42%),
    linear-gradient(155deg, #d4943f 0%, #8b521b 55%, #3d2309 100%);
  text-shadow: 0 1px 1px rgba(0, 0, 0, 0.7);
  box-shadow:
    inset 0 1px 0 rgba(255, 247, 232, 0.4),
    inset 0 -2px 5px rgba(50, 25, 4, 0.5),
    0 4px 0 #3a220a,
    0 8px 0 -2px rgba(5, 7, 11, 0.42),
    0 14px 24px rgba(0, 0, 0, 0.48),
    0 0 24px rgba(255, 190, 90, 0.25);
}

.run-btn {
  width: 5rem;
  height: 2.9rem;
  font-size: 0.72rem;
}

.run-btn.is-on {
  border-color: rgba(255, 234, 188, 0.88);
  background: linear-gradient(180deg, #ffd892 0%, #d8953f 56%, #9c5c1d 100%);
  color: #241304;
  text-shadow: 0 1px 0 rgba(255, 255, 255, 0.35);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.55),
    inset 0 -2px 4px rgba(85, 45, 6, 0.35),
    0 4px 0 #684014,
    0 8px 0 -2px rgba(5, 7, 11, 0.42),
    0 14px 24px rgba(0, 0, 0, 0.48),
    0 0 20px rgba(255, 180, 80, 0.2);
}

@media (max-height: 430px) {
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
}
</style>
