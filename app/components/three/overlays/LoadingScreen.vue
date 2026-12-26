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
  <div class="loader-shell">
    <div class="loader-hero">
      <div class="loader-logo" aria-hidden="true">
        <span class="loader-logo-core" />
      </div>
      <h1 class="loader-title">{{ t('loading.title') }}</h1>
      <p class="loader-sub">{{ t('loading.subtitle') }}</p>
    </div>

    <div class="loader-progress">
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
    </div>
  </div>
</template>

<style scoped>
.loader-shell,
.loader-shell * {
  box-sizing: border-box;
}

.loader-shell {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
}

.loader-hero {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.loader-progress {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
}

.loader-logo {
  position: relative;
  width: 3.4rem;
  height: 3.4rem;
  margin-bottom: 1.6rem;
  border: 1px solid rgba(255, 214, 150, 0.72);
  border-radius: 0.95rem;
  background:
    linear-gradient(135deg, rgba(255, 214, 150, 0.26) 0%, rgba(130, 82, 28, 0.28) 48%, rgba(17, 22, 32, 0.7) 100%);
  box-shadow:
    inset 0 1px 0 rgba(255, 247, 230, 0.55),
    inset 0 -4px 8px rgba(0, 0, 0, 0.45),
    0 8px 0 -2px rgba(8, 11, 16, 0.92),
    0 14px 24px rgba(0, 0, 0, 0.55),
    0 0 34px rgba(255, 190, 90, 0.22);
  transform: rotate(45deg);
  animation: loader-pulse 2.2s ease-in-out infinite;
}

.loader-logo-core {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 0.76rem;
  height: 0.76rem;
  margin: -0.38rem 0 0 -0.38rem;
  border-radius: 50%;
  background: radial-gradient(circle at 34% 30%, #fff9e8 0%, #ffd58c 42%, #c47722 100%);
  box-shadow:
    0 0 14px rgba(255, 190, 90, 0.85),
    0 0 34px rgba(255, 160, 60, 0.45),
    inset 0 1px 1px rgba(255, 255, 255, 0.8);
}

@keyframes loader-pulse {
  0%,
  100% {
    opacity: 0.82;
    transform: rotate(45deg) translateY(0) scale(0.98);
  }
  50% {
    opacity: 1;
    transform: rotate(45deg) translateY(-5px) scale(1.02);
  }
}

.loader-title {
  margin: 0;
  font-size: clamp(1.5rem, 6vw, 2.3rem);
  font-weight: 600;
  letter-spacing: 0.3em;
  text-transform: uppercase;
  color: #fff6e6;
  text-shadow:
    0 3px 0 rgba(0, 0, 0, 0.35),
    0 12px 32px rgba(0, 0, 0, 0.55);
}

.loader-sub {
  margin: 0.65rem 0 0;
  font-size: 0.75rem;
  letter-spacing: 0.24em;
  text-transform: uppercase;
  color: rgba(255, 210, 145, 0.66);
}

.loader-steps {
  width: min(23rem, 88vw);
  margin-top: 1.8rem;
  padding: 0.65rem 0.8rem;
  display: grid;
  gap: 0.3rem;
  text-align: left;
  border-radius: 16px;
  border: 1px solid rgba(255, 221, 170, 0.13);
  background: linear-gradient(
    160deg,
    rgba(35, 45, 63, 0.56) 0%,
    rgba(15, 20, 30, 0.62) 55%,
    rgba(8, 11, 17, 0.7) 100%
  );
  box-shadow:
    inset 0 1px 0 rgba(255, 247, 232, 0.12),
    inset 0 -1px 0 rgba(0, 0, 0, 0.5),
    0 5px 0 -2px rgba(5, 7, 11, 0.85),
    0 18px 38px rgba(0, 0, 0, 0.48);
}

.loader-step {
  display: flex;
  align-items: center;
  gap: 0.7rem;
  padding: 0.22rem 0.35rem;
  border-radius: 9px;
  font-size: 0.92rem;
  color: rgba(216, 211, 200, 0.42);
  transition:
    background 0.2s ease,
    color 0.2s ease;
}

.loader-step.is-done {
  color: #e9dfcc;
}

.loader-step.is-active {
  color: #fff6e6;
  background: linear-gradient(90deg, rgba(255, 190, 90, 0.14), transparent 78%);
  box-shadow: inset 2px 0 0 rgba(255, 190, 90, 0.7);
}

.step-icon {
  flex: none;
  width: 1.45rem;
  height: 1.45rem;
  border-radius: 50%;
  border: 1px solid rgba(255, 224, 175, 0.2);
  background: linear-gradient(155deg, #2a3344 0%, #141a25 65%, #0c1017 100%);
  box-shadow:
    inset 0 1px 0 rgba(255, 247, 232, 0.2),
    0 2px 0 rgba(5, 7, 11, 0.85);
  display: grid;
  place-items: center;
  font-size: 0.72rem;
  line-height: 1;
}

.loader-step.is-done .step-icon {
  border-color: rgba(255, 205, 135, 0.85);
  background: linear-gradient(180deg, #ffdd9d 0%, #d9963f 58%, #a86522 100%);
  color: #2a1705;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.55),
    0 2px 0 #684014,
    0 0 12px rgba(255, 190, 90, 0.22);
}

.loader-step.is-active .step-icon {
  border-color: rgba(255, 224, 175, 0.3);
  border-top-color: #ffbe5a;
  background: linear-gradient(155deg, #2a3344 0%, #141a25 65%, #0c1017 100%);
  box-shadow:
    inset 0 1px 0 rgba(255, 247, 232, 0.22),
    0 0 14px rgba(255, 190, 90, 0.28);
  animation: loader-spin 0.9s linear infinite;
}

@keyframes loader-spin {
  to {
    transform: rotate(360deg);
  }
}

.loader-bar {
  position: relative;
  width: min(23rem, 88vw);
  height: 10px;
  margin-top: 1.35rem;
  padding: 2px;
  border-radius: 999px;
  background: linear-gradient(180deg, #070a10 0%, #141a26 100%);
  border: 1px solid rgba(255, 221, 170, 0.16);
  box-shadow:
    inset 0 2px 4px rgba(0, 0, 0, 0.75),
    0 1px 0 rgba(255, 247, 232, 0.09);
  overflow: hidden;
}

.loader-fill {
  height: 100%;
  border-radius: inherit;
  background:
    linear-gradient(90deg, rgba(255, 255, 255, 0.24), transparent 24%),
    linear-gradient(90deg, #d98f32 0%, #ffbe5a 58%, #ffe2ae 100%);
  box-shadow:
    0 0 14px rgba(255, 190, 90, 0.5),
    inset 0 1px 0 rgba(255, 255, 255, 0.35);
  transition: width 0.45s ease;
}

.loader-meta {
  width: min(23rem, 88vw);
  margin-top: 0.62rem;
  display: flex;
  justify-content: space-between;
  font-family: 'Courier New', monospace;
  font-size: 0.73rem;
  letter-spacing: 0.04em;
  color: rgba(255, 224, 178, 0.65);
}

/* Landscape phones/tablets: split the loader into two sides — hero mark +
   title on one side, the six stages on the other, with the stage grid split
   into two columns (3 + 3: half right, half left). Everything fits a 390px-
   tall landscape screen without clipping or scrolling. */
@media (orientation: landscape) and (max-height: 560px) {
  .loader-shell {
    display: grid;
    grid-template-columns: minmax(0, 0.82fr) minmax(0, 1.18fr);
    align-items: center;
    column-gap: clamp(0.9rem, 4.5vw, 2.4rem);
    width: min(52rem, 100%);
    text-align: start;
  }
  .loader-hero {
    min-width: 0;
    padding-inline-end: 0.35rem;
  }
  .loader-logo {
    width: 2.3rem;
    height: 2.3rem;
    margin-bottom: 0.6rem;
    border-radius: 0.65rem;
  }
  .loader-logo-core {
    width: 0.5rem;
    height: 0.5rem;
    margin: -0.25rem 0 0 -0.25rem;
  }
  .loader-title {
    font-size: clamp(1rem, 2.8vw, 1.45rem);
    letter-spacing: 0.2em;
    line-height: 1.3;
    text-align: center;
  }
  .loader-sub {
    margin-top: 0.3rem;
    font-size: 0.62rem;
    letter-spacing: 0.18em;
    text-align: center;
  }
  .loader-progress {
    min-width: 0;
    align-items: stretch;
  }
  .loader-steps {
    width: 100%;
    margin-top: 0;
    padding: 0.5rem 0.55rem;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    column-gap: 0.55rem;
    row-gap: 0.16rem;
    text-align: start;
    border-radius: 14px;
  }
  .loader-step {
    gap: 0.42rem;
    padding: 0.16rem 0.28rem;
    font-size: 0.76rem;
    line-height: 1.35;
    border-radius: 8px;
  }
  .step-icon {
    width: 1.12rem;
    height: 1.12rem;
    font-size: 0.58rem;
  }
  .loader-bar {
    width: 100%;
    height: 8px;
    margin-top: 0.55rem;
  }
  .loader-meta {
    width: 100%;
    margin-top: 0.35rem;
    font-size: 0.65rem;
  }
}

/* Very narrow landscape phones: slightly tighter stage labels so both
   columns stay on single lines. */
@media (orientation: landscape) and (max-height: 560px) and (max-width: 640px) {
  .loader-steps {
    padding: 0.4rem 0.4rem;
    column-gap: 0.3rem;
  }
  .loader-step {
    gap: 0.3rem;
    padding: 0.12rem 0.18rem;
    font-size: 0.68rem;
  }
  .step-icon {
    width: 1rem;
    height: 1rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .loader-logo,
  .loader-step.is-active .step-icon {
    animation: none;
  }
}
</style>
