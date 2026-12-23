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
  border-radius: 50%;
  border: 1px solid var(--glass-border);
  background: var(--glass-bg);
  -webkit-backdrop-filter: blur(8px) saturate(1.25);
  backdrop-filter: blur(8px) saturate(1.25);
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
