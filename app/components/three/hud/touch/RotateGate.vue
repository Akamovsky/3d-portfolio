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
  overflow: hidden;
  isolation: isolate;
  text-align: center;
  /* Fully opaque: a translucent gate let the HUD prompt behind it read
     as a live instruction while the player is meant to rotate. */
  background:
    radial-gradient(95% 72% at 50% 18%, rgba(42, 56, 82, 0.72) 0%, transparent 64%),
    radial-gradient(105% 92% at 50% 50%, #121822 0%, #070a10 58%, #04060a 100%);
  pointer-events: auto;
  touch-action: none;
}

.rotate-overlay::before {
  content: '';
  position: absolute;
  left: -30%;
  right: -30%;
  top: 45%;
  bottom: -40%;
  z-index: -1;
  pointer-events: none;
  background-image:
    linear-gradient(rgba(255, 190, 90, 0.16) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255, 190, 90, 0.16) 1px, transparent 1px);
  background-size: 62px 62px;
  transform: perspective(600px) rotateX(64deg);
  transform-origin: 50% 0%;
  -webkit-mask-image: linear-gradient(
    to bottom,
    transparent 0%,
    rgba(0, 0, 0, 0.22) 24%,
    #000 70%,
    transparent 100%
  );
  mask-image: linear-gradient(
    to bottom,
    transparent 0%,
    rgba(0, 0, 0, 0.22) 24%,
    #000 70%,
    transparent 100%
  );
  opacity: 0.45;
}

.rotate-overlay h1 {
  margin: 1.25rem 0 0;
  font-size: clamp(1.15rem, 5vw, 1.5rem);
  font-weight: 600;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: #fff6e6;
  font-family: Georgia, 'Times New Roman', serif;
  text-shadow:
    0 3px 0 rgba(0, 0, 0, 0.35),
    0 10px 26px rgba(0, 0, 0, 0.5);
}

.rotate-overlay p {
  margin: 0;
  max-width: 24rem;
  font-size: clamp(0.85rem, 3.5vw, 0.98rem);
  line-height: 1.55;
  color: #d8cfbf;
  font-family: Georgia, 'Times New Roman', serif;
}

.rotate-phone {
  position: relative;
  width: 3.5rem;
  height: 5.6rem;
  border: 1px solid rgba(255, 224, 170, 0.7);
  border-radius: 0.72rem;
  background: linear-gradient(155deg, #2b3548 0%, #151b27 58%, #0c1017 100%);
  box-shadow:
    inset 0 1px 0 rgba(255, 247, 232, 0.35),
    inset 0 -3px 6px rgba(0, 0, 0, 0.55),
    0 7px 0 -2px rgba(5, 7, 11, 0.92),
    0 13px 22px rgba(0, 0, 0, 0.52),
    0 0 26px rgba(255, 190, 90, 0.16);
  animation: rotate-phone 1.8s ease-in-out infinite alternate;
}

.rotate-notch {
  position: absolute;
  top: 0.38rem;
  left: 50%;
  width: 1.15rem;
  height: 0.2rem;
  margin-left: -0.575rem;
  border-radius: 999px;
  background: rgba(255, 214, 150, 0.55);
  box-shadow: 0 0 6px rgba(255, 190, 90, 0.35);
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
