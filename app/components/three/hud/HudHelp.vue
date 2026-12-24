<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import GlassPanel from '~/components/three/overlays/GlassPanel.vue'
import { useTouchMode } from '~/composables/useTouchMode'
import { useI18n } from '~/composables/useI18n'

/**
 * The one general help affordance (top-right, desktop + touch): a glass
 * "?" button opening a GlassPanel popup with the controls for the current
 * device class. Graphics quality and sound live in the separate Settings
 * popup (gear disc immediately left of this one).
 */
const { touchOnly } = useTouchMode()
const { t } = useI18n()
const open = ref(false)

onMounted(() => {
  document.addEventListener('keydown', onKeyDown)
})

onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKeyDown)
})

function onKeyDown(event: KeyboardEvent): void {
  if (event.key === 'Escape') open.value = false
}
</script>

<template>
  <button
    type="button"
    class="help-btn"
    data-testid="help-button"
    :aria-expanded="open"
    :aria-label="open ? t('common.close') : t('common.helpButton')"
    @click="open = !open"
  >
    ?
  </button>

  <GlassPanel v-if="open" backdrop class="help-panel">
    <h2 class="help-title">{{ t('help.title') }}</h2>

    <ul class="help-list">
      <li v-for="n in 7" :key="n">
        {{ t((touchOnly ? `help.touch.${n}` : `help.desktop.${n}`) as never) }}
      </li>
    </ul>

    <p class="help-note">
      {{ touchOnly ? t('help.noteTouch') : t('help.noteDesktop') }}
    </p>
  </GlassPanel>
</template>

<style scoped>
.help-btn {
  position: fixed;
  top: var(--hud-edge-top);
  /* Between settings (left) and fullscreen (right): desktop owns the
     fullscreen disc in HudFullscreen, touch owns one in TouchControls —
     same corner grid. */
  right: calc(var(--hud-edge-right) + var(--hud-btn-size) + var(--hud-btn-gap));
  z-index: 45;
  width: var(--hud-btn-size);
  height: var(--hud-btn-size);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border-radius: 999px;
  border: 1px solid rgba(255, 221, 170, 0.24);
  background: var(--glass-disc-bg);
  -webkit-backdrop-filter: blur(var(--glass-blur)) saturate(1.25);
  backdrop-filter: blur(var(--glass-blur)) saturate(1.25);
  color: #f0e6d2;
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 1.15rem;
  font-weight: 700;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.6);
  cursor: pointer;
  pointer-events: auto;
  touch-action: none;
  box-shadow:
    inset 0 1px 0 rgba(255, 247, 232, 0.32),
    inset 0 -2px 4px rgba(0, 0, 0, 0.55),
    0 4px 0 rgba(5, 7, 11, 0.95),
    0 8px 0 -2px rgba(5, 7, 11, 0.42),
    0 14px 24px rgba(0, 0, 0, 0.48),
    0 0 18px rgba(255, 190, 90, 0.07);
  transition:
    transform 0.16s var(--ui-ease),
    box-shadow 0.16s var(--ui-ease),
    background 0.12s ease,
    border-color 0.12s ease,
    color 0.12s ease;
}

.help-btn:hover {
  border-color: rgba(255, 205, 135, 0.5);
  color: #fff2dc;
  transform: translateY(-2px);
  box-shadow:
    inset 0 1px 0 rgba(255, 247, 232, 0.36),
    inset 0 -2px 4px rgba(0, 0, 0, 0.5),
    0 6px 0 rgba(5, 7, 11, 0.95),
    0 10px 0 -2px rgba(5, 7, 11, 0.42),
    0 18px 28px rgba(0, 0, 0, 0.5),
    0 0 24px rgba(255, 190, 90, 0.16);
}

.help-btn:active {
  transform: translateY(2px) scale(0.97);
  color: #ffd28a;
  border-color: rgba(255, 190, 90, 0.78);
  background:
    radial-gradient(circle at 50% 120%, rgba(255, 190, 90, 0.28), transparent 58%),
    linear-gradient(155deg, #232c3d 0%, #111621 60%, #090c12 100%);
  box-shadow:
    inset 0 2px 5px rgba(0, 0, 0, 0.58),
    0 1px 0 rgba(5, 7, 11, 0.95),
    0 4px 10px rgba(0, 0, 0, 0.38),
    0 0 20px rgba(255, 190, 90, 0.16);
}

.help-title {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  margin: 0 0 0.85rem;
  font-size: 1.12rem;
  font-weight: 600;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: #fff5e4;
  text-shadow:
    0 2px 0 rgba(0, 0, 0, 0.35),
    0 8px 18px rgba(0, 0, 0, 0.4);
}

.help-title::before {
  content: '';
  flex: none;
  width: 1.3rem;
  height: 2px;
  border-radius: 2px;
  background: linear-gradient(90deg, var(--ui-amber), rgba(255, 190, 90, 0.08));
  box-shadow: 0 0 8px rgba(255, 190, 90, 0.55);
}

.help-list {
  margin: 0;
  padding: 0.85rem 0.95rem 0.7rem 1.6rem;
  border-radius: 14px;
  border: 1px solid rgba(255, 222, 172, 0.11);
  background: linear-gradient(
    160deg,
    rgba(255, 255, 255, 0.052) 0%,
    rgba(255, 255, 255, 0.018) 42%,
    rgba(0, 0, 0, 0.16) 100%
  );
  box-shadow:
    inset 0 1px 0 rgba(255, 247, 230, 0.09),
    inset 0 -1px 0 rgba(0, 0, 0, 0.38),
    0 4px 12px rgba(0, 0, 0, 0.22);
  font-size: 0.92rem;
  line-height: 1.55;
}

.help-list li {
  margin: 0.34rem 0;
}

.help-list li::marker {
  color: var(--ui-amber);
  font-weight: 700;
}

.help-note {
  margin: 0.85rem 0 0;
  font-size: 0.8rem;
  color: rgba(216, 211, 200, 0.65);
  text-align: center;
}
</style>
