<script setup lang="ts">
import { LOADING_STAGES } from '~/stores/rendererState'
import { useI18n } from '~/composables/useI18n'
import type { MessageKey } from '~/i18n/messages'

/**
 * Full-page loading content: logo, title, step-by-step stage list driven by
 * the staged async scene init, progress bar and remaining percentage.
 */
const props = defineProps<{ stage: number; percent: number }>()
const { t } = useI18n()

function stageLabel(index: number): string {
  return t(`loading.stage${index}` as MessageKey)
}

function stepState(index: number): 'done' | 'active' | 'pending' {
  if (index < props.stage) return 'done'
  if (index === props.stage) return props.percent >= 100 ? 'done' : 'active'
  return 'pending'
}
</script>

<template>
  <div class="loader-logo" aria-hidden="true">
    <span class="loader-logo-core" />
  </div>
  <h1 class="loader-title">{{ t('loading.title') }}</h1>
  <p class="loader-sub">{{ t('loading.subtitle') }}</p>

  <div class="loader-steps">
    <div
      v-for="(label, i) in LOADING_STAGES"
      :key="label"
      class="loader-step"
      :class="`is-${stepState(i)}`"
    >
      <span class="step-icon" aria-hidden="true">
        <span v-if="stepState(i) === 'done'">✓</span>
      </span>
      <span>{{ stageLabel(i) }}</span>
    </div>
  </div>

  <div class="loader-bar">
    <div class="loader-fill" :style="{ width: `${percent}%` }" />
  </div>
  <div class="loader-meta">
    <span>{{ t('loading.loaded', { percent }) }}</span>
    <span>{{ t('loading.remaining', { remaining: 100 - percent }) }}</span>
  </div>
</template>

<style scoped>
.loader-logo {
  position: relative;
  width: 3.4rem;
  height: 3.4rem;
  margin-bottom: 1.4rem;
  border: 1px solid rgba(255, 190, 90, 0.55);
  border-radius: 0.9rem;
  transform: rotate(45deg);
  animation: loader-pulse 2.2s ease-in-out infinite;
}

.loader-logo-core {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 0.7rem;
  height: 0.7rem;
  margin: -0.35rem 0 0 -0.35rem;
  border-radius: 50%;
  background: #ffbe5a;
}

@keyframes loader-pulse {
  0%,
  100% {
    opacity: 0.75;
  }
  50% {
    opacity: 1;
  }
}

.loader-title {
  margin: 0;
  font-size: clamp(1.5rem, 6vw, 2.3rem);
  font-weight: normal;
  letter-spacing: 0.34em;
  text-transform: uppercase;
  color: #fff;
}

.loader-sub {
  margin: 0.6rem 0 0;
  font-size: 0.75rem;
  letter-spacing: 0.24em;
  text-transform: uppercase;
  color: rgba(216, 211, 200, 0.6);
}

.loader-steps {
  width: min(22rem, 88vw);
  margin-top: 1.8rem;
  display: grid;
  gap: 0.55rem;
  text-align: left;
}

.loader-step {
  display: flex;
  align-items: center;
  gap: 0.7rem;
  font-size: 0.95rem;
  color: rgba(216, 211, 200, 0.42);
}

.loader-step.is-done {
  color: #e8dec8;
}

.loader-step.is-active {
  color: #fff;
}

.step-icon {
  flex: none;
  width: 1.4rem;
  height: 1.4rem;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.18);
  display: grid;
  place-items: center;
  font-size: 0.72rem;
  line-height: 1;
}

.loader-step.is-done .step-icon {
  border-color: rgba(255, 190, 90, 0.85);
  color: #ffbe5a;
}

.loader-step.is-active .step-icon {
  border-color: rgba(255, 255, 255, 0.18);
  border-top-color: #ffbe5a;
  animation: loader-spin 0.9s linear infinite;
}

@keyframes loader-spin {
  to {
    transform: rotate(360deg);
  }
}

.loader-bar {
  width: min(22rem, 88vw);
  height: 6px;
  margin-top: 1.6rem;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.1);
  overflow: hidden;
}

.loader-fill {
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, #ffbe5a, #ff8a3d);
  transition: width 0.45s ease;
}

.loader-meta {
  width: min(22rem, 88vw);
  margin-top: 0.55rem;
  display: flex;
  justify-content: space-between;
  font-family: 'Courier New', monospace;
  font-size: 0.75rem;
  color: rgba(216, 211, 200, 0.75);
}
</style>
