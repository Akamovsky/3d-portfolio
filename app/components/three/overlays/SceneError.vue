<script setup lang="ts">
import { useI18n } from '~/composables/useI18n'

/** Full-page WebGL/init error state: names the common WebGL cause plainly. */
defineProps<{ message: string }>()
const { t } = useI18n()
</script>

<template>
  <div class="loader-logo is-error" aria-hidden="true">
    <span class="loader-logo-core" />
  </div>
  <h1 class="loader-title">{{ t('error.title') }}</h1>
  <p class="loader-text">{{ message }}</p>
  <p class="loader-text loader-hint">{{ t('error.hint') }}</p>
</template>

<style scoped>
.loader-logo {
  position: relative;
  width: 3.4rem;
  height: 3.4rem;
  margin-bottom: 1.6rem;
  border: 1px solid rgba(255, 110, 96, 0.75);
  border-radius: 0.95rem;
  background: linear-gradient(135deg, rgba(255, 110, 96, 0.24) 0%, rgba(105, 28, 22, 0.3) 48%, rgba(17, 22, 32, 0.7) 100%);
  box-shadow:
    inset 0 1px 0 rgba(255, 236, 232, 0.5),
    inset 0 -4px 8px rgba(0, 0, 0, 0.45),
    0 8px 0 -2px rgba(8, 11, 16, 0.92),
    0 14px 24px rgba(0, 0, 0, 0.55),
    0 0 34px rgba(255, 90, 74, 0.24);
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
  background: radial-gradient(circle at 34% 30%, #fff0ec 0%, #ff7a68 42%, #b22c20 100%);
  box-shadow:
    0 0 14px rgba(255, 90, 74, 0.85),
    0 0 34px rgba(255, 60, 40, 0.45),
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
  letter-spacing: 0.26em;
  text-transform: uppercase;
  color: #fff6e6;
  text-shadow:
    0 3px 0 rgba(0, 0, 0, 0.35),
    0 12px 32px rgba(0, 0, 0, 0.55);
}

.loader-text {
  max-width: 26rem;
  margin: 1rem 0 0;
  padding: 0.65rem 0.9rem;
  border-radius: 12px;
  border: 1px solid rgba(255, 120, 105, 0.18);
  background: rgba(22, 12, 14, 0.5);
  box-shadow: inset 0 1px 0 rgba(255, 240, 235, 0.08);
  font-size: clamp(0.9rem, 3.5vw, 1rem);
  line-height: 1.6;
}

.loader-hint {
  opacity: 0.68;
  font-size: 0.85rem;
  border-color: transparent;
  background: transparent;
  box-shadow: none;
}

@media (max-height: 500px) {
  .loader-logo {
    width: 2.25rem;
    height: 2.25rem;
    margin-bottom: 0.55rem;
    border-radius: 0.65rem;
  }
  .loader-logo-core {
    width: 0.5rem;
    height: 0.5rem;
    margin: -0.25rem 0 0 -0.25rem;
  }
  .loader-title {
    font-size: clamp(1.05rem, 4.4vw, 1.35rem);
    letter-spacing: 0.2em;
  }
  .loader-text {
    margin-top: 0.5rem;
    padding: 0.45rem 0.7rem;
    font-size: 0.78rem;
  }
}
</style>
