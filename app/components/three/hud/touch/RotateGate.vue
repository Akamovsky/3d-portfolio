<script setup lang="ts">
import { useI18n } from '~/composables/useI18n'

const { t } = useI18n()
</script>

<template>
  <!-- Sibling of the fixed touch root, not a child: a fixed element forms a
       stacking context, which would trap this gate's z-60 UNDER the HUD
       prompts (z-20 in the container's context). As a sibling it competes
       globally and truly covers everything while portrait. -->
  <div class="rotate-overlay" data-testid="rotate-overlay">
    <div class="rotate-phone" aria-hidden="true"><span class="rotate-notch" /></div>
    <h1>{{ t('rotate.title') }}</h1>
    <p>{{ t('rotate.body') }}</p>
  </div>
</template>

<style scoped>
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
</style>
