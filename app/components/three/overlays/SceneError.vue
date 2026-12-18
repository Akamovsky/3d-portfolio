<script setup lang="ts">
/** Full-page WebGL/init error state: names the common WebGL cause plainly. */
defineProps<{ message: string }>()
</script>

<template>
  <div class="loader-logo is-error" aria-hidden="true">
    <span class="loader-logo-core" />
  </div>
  <h1 class="loader-title">Can't render the scene</h1>
  <p class="loader-text">{{ message }}</p>
  <p class="loader-text loader-hint">
    Try a current version of Chrome, Edge, Firefox or Safari, and make sure
    hardware acceleration is enabled in your browser settings.
  </p>
</template>

<style scoped>
.loader-logo {
  position: relative;
  width: 3.4rem;
  height: 3.4rem;
  margin-bottom: 1.4rem;
  border: 1px solid rgba(229, 83, 75, 0.7);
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
  background: #e5534b;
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

.loader-text {
  max-width: 26rem;
  margin: 1rem 0 0;
  font-size: clamp(0.9rem, 3.5vw, 1rem);
  line-height: 1.6;
}

.loader-hint {
  opacity: 0.65;
  font-size: 0.85rem;
}
</style>
