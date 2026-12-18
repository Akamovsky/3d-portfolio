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
 * by every popup in the app (loading/error card, help, crate reader).
 * Same material everywhere; color only via the optional `accent`
 * (top border + soft glow) when a popup needs identity — the reader
 * carries its project accent, errors carry red. `fullscreen` fills the
 * viewport with a small side margin instead of centering as a card
 * (the crate reader: long texts need the room).
 */
withDefaults(
  defineProps<{
    accent?: string
    fullscreen?: boolean
    /** Blurred dim layer behind the panel (modal popups: reader, help). */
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
  background: rgba(4, 6, 10, 0.45);
  -webkit-backdrop-filter: blur(6px);
  backdrop-filter: blur(6px);
  pointer-events: none;
}

.glass-panel {
  position: fixed;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  z-index: 40;
  width: min(30rem, 92vw);
  max-height: calc(100dvh - 3rem);
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  padding: 1.4rem 1.6rem;
  background: var(--glass-bg);
  -webkit-backdrop-filter: blur(var(--glass-blur)) saturate(1.25);
  backdrop-filter: blur(var(--glass-blur)) saturate(1.25);
  border: 1px solid var(--glass-border);
  border-radius: var(--glass-radius);
  box-shadow: var(--glass-shadow);
  color: #d8d3c8;
  font-family: Georgia, 'Times New Roman', serif;
}

.glass-panel.is-wide {
  width: min(34rem, 94vw);
}

.glass-panel.is-bottom {
  top: auto;
  bottom: calc(8% + 2.8rem);
  transform: translateX(-50%);
}

.glass-panel.has-accent {
  border-top: 3px solid var(--glass-accent);
  box-shadow:
    var(--glass-shadow),
    0 0 32px color-mix(in srgb, var(--glass-accent) 22%, transparent);
}

.glass-panel.is-fullscreen {
  left: 3%;
  right: 3%;
  top: 2.5%;
  bottom: 2.5%;
  width: auto;
  max-height: none;
  transform: none;
  padding: 0;
  overflow: hidden;
}

/* Touch: keep the ACT button (bottom-right) reachable while a fullscreen
   panel is open — the panel's right edge steps around it. */
@media (pointer: coarse) {
  .glass-panel {
    width: min(28rem, calc(100vw - 2rem));
    max-height: calc(100dvh - 3.4rem);
    padding: 1rem 1.15rem;
  }
  .glass-panel.is-wide {
    width: min(30rem, calc(100vw - 2rem));
  }
  .glass-panel.is-fullscreen {
    right: calc(3% + 5.5rem);
  }
  .glass-panel.is-bottom {
    bottom: calc(env(safe-area-inset-bottom, 0px) + 3.4rem);
  }
}
</style>
