<script setup lang="ts">
import { computed, useAttrs } from 'vue'

// This component renders a fragment (backdrop + panel): without this,
// parent classes fall through to the first root node — the backdrop,
// which may not even be rendered. Merge the class onto the panel div.
defineOptions({ inheritAttrs: false })
const attrs = useAttrs()
// Everything except class (merged separately below) lands on the panel.
const panelAttrs = computed(() => {
  const { class: _panelClass, ...rest } = attrs
  return rest
})
/**
 * The one general popup shell: slightly rounded frosted-glass panel used
 * by every popup in the app (loading/error card, help).
 * Same material everywhere; color only via the optional `accent`
 * (top border + soft glow) when a popup needs identity — errors carry red.
 * `fullscreen` fills the viewport with a small side margin instead of
 * centering as a card.
 */
withDefaults(
  defineProps<{
    accent?: string
    fullscreen?: boolean
    /** Blurred dim layer behind the panel (modal popups: help). */
    backdrop?: boolean
    /** Centered card (default) or anchored above the bottom HUD slot. */
    placement?: 'center' | 'bottom'
    /** Wider card (34rem) for text-heavy popups. */
    wide?: boolean
  }>(),
  { fullscreen: false, backdrop: false, placement: 'center', wide: false }
)
</script>

<template>
  <div v-if="backdrop" class="glass-backdrop" aria-hidden="true" />
  <div
    v-bind="panelAttrs"
    class="glass-panel"
    :class="[
      {
        'is-fullscreen': fullscreen,
        'has-accent': !!accent,
        'is-bottom': placement === 'bottom',
        'is-wide': wide
      },
      attrs.class
    ]"
    :style="accent ? { '--glass-accent': accent } : undefined"
    role="dialog"
    aria-modal="true"
  >
    <slot />
  </div>
</template>

<style scoped>
.glass-backdrop {
  position: fixed;
  inset: 0;
  z-index: 39;
  background:
    radial-gradient(90% 70% at 50% 40%, rgba(31, 43, 64, 0.34), transparent 70%),
    rgba(4, 6, 10, 0.58);
  -webkit-backdrop-filter: blur(6px);
  backdrop-filter: blur(6px);
  pointer-events: none;
}

.glass-panel {
  position: fixed;
  left: 50%;
  top: 50%;
  /* A physical plaque floating just off the glass: layered extrusion below,
     specular top bevel and a slight perspective tilt toward the viewer. */
  transform: translate(-50%, -50%) perspective(1300px) rotateX(1.4deg);
  transform-origin: 50% 60%;
  transform-style: preserve-3d;
  isolation: isolate;
  z-index: 40;
  width: min(30rem, 92vw);
  max-height: calc(100dvh - 3rem);
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  padding: 1.45rem 1.65rem 1.35rem;
  background: var(--glass-bg);
  -webkit-backdrop-filter: blur(var(--glass-blur)) saturate(1.25);
  backdrop-filter: blur(var(--glass-blur)) saturate(1.25);
  border: 1px solid var(--glass-border);
  border-radius: var(--glass-radius);
  box-shadow:
    var(--glass-shadow),
    0 0 36px rgba(255, 184, 92, 0.07);
  color: var(--ui-ink);
  font-family: Georgia, 'Times New Roman', serif;
  animation: glass-panel-in 0.3s var(--ui-ease) both;
}

/* Specular glass sheen + fine engraved inner frame. Negative z-index sits
   above the panel background but beneath its content inside the isolated
   stacking context. */
.glass-panel::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  border-radius: inherit;
  pointer-events: none;
  background:
    radial-gradient(125% 85% at 10% 0%, rgba(255, 255, 255, 0.13), transparent 46%),
    linear-gradient(
      112deg,
      transparent 0 39%,
      rgba(255, 246, 226, 0.055) 46% 51%,
      transparent 58% 100%
    );
}

.glass-panel::after {
  content: '';
  position: absolute;
  inset: 9px;
  z-index: -1;
  border-radius: calc(var(--glass-radius) - 7px);
  border: 1px solid rgba(255, 235, 205, 0.07);
  box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.18);
  pointer-events: none;
}

.glass-panel.is-wide {
  width: min(34rem, 94vw);
}

.glass-panel.is-bottom {
  top: auto;
  bottom: calc(8% + 2.8rem);
  transform: translateX(-50%) perspective(1300px) rotateX(2deg);
  animation: none;
}

.glass-panel.has-accent {
  border-top: 3px solid var(--glass-accent);
  box-shadow:
    var(--glass-shadow),
    0 0 38px color-mix(in srgb, var(--glass-accent) 24%, transparent);
}

.glass-panel.is-fullscreen {
  left: 3%;
  right: 3%;
  top: 2.5%;
  bottom: 2.5%;
  width: auto;
  max-height: none;
  transform: none;
  animation: none;
  padding: 0;
  overflow: hidden;
}

@keyframes glass-panel-in {
  from {
    opacity: 0;
    transform: translate(-50%, -46%) perspective(1300px) rotateX(6deg) scale(0.97);
  }
  to {
    opacity: 1;
    transform: translate(-50%, -50%) perspective(1300px) rotateX(1.4deg) scale(1);
  }
}

/* Touch: keep the ACT button (bottom-right) reachable while a fullscreen
   panel is open — the panel's right edge steps around it. */
@media (pointer: coarse) {
  .glass-panel {
    width: min(28rem, calc(100vw - 2rem));
    max-height: calc(100dvh - 3.4rem);
    padding: 1rem 1.15rem;
    transform: translate(-50%, -50%) perspective(1200px) rotateX(1deg);
  }
  .glass-panel.is-wide {
    width: min(30rem, calc(100vw - 2rem));
  }
  .glass-panel.is-fullscreen {
    right: calc(3% + 5.5rem);
  }
  .glass-panel.is-bottom {
    bottom: calc(env(safe-area-inset-bottom, 0px) + 3.4rem);
    transform: translateX(-50%) perspective(1200px) rotateX(1.5deg);
  }
}

@media (pointer: coarse) and (max-height: 430px) {
  .glass-panel {
    transform: translate(-50%, -50%) perspective(1200px) rotateX(0.7deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .glass-panel {
    animation: none;
  }
}
</style>
