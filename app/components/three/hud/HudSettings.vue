<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import GlassPanel from '~/components/three/overlays/GlassPanel.vue'
import { useTouchMode } from '~/composables/useTouchMode'
import { isMuted, toggleMuted } from '~/utils/audio/sfx'
import {
  QUALITY_PRESETS,
  QUALITY_SETTINGS,
  type QualitySetting
} from '~/config/three/quality.config'
import {
  effectiveRenderScale,
  setQualitySetting,
  useQualityState
} from '~/stores/qualityState'

/**
 * Settings popup (top-right gear disc, left of help): graphics quality
 * (Auto adapts to the device + FPS; Low/Medium/High are manual overrides)
 * and the sound toggle moved here from Help. Choice persists per device.
 */
const { touchOnly } = useTouchMode()
const { setting, effective } = useQualityState()
const renderScale = computed(() => effectiveRenderScale())
const open = ref(false)
const muted = ref(false)

const description = computed(() => {
  if (setting.value === 'auto') {
    const current = QUALITY_PRESETS[effective.value].label
    const pct = Math.round(renderScale.value * 100)
    const scaleNote = pct < 100 ? ` · ${pct}% res` : ''
    return `Auto — currently ${current}${scaleNote}. Targets 40+ FPS by tuning resolution and detail.`
  }
  return QUALITY_PRESETS[setting.value].description
})

function optionLabel(option: QualitySetting): string {
  return option === 'auto' ? 'Auto' : QUALITY_PRESETS[option].label
}

onMounted(() => {
  muted.value = isMuted()
  document.addEventListener('keydown', onKeyDown)
})

onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKeyDown)
})

function onKeyDown(event: KeyboardEvent): void {
  if (event.key === 'Escape') open.value = false
}

function onToggleSound(): void {
  muted.value = toggleMuted()
}
</script>

<template>
  <button
    type="button"
    class="settings-btn"
    data-testid="settings-button"
    :aria-expanded="open"
    :aria-label="open ? 'Close settings' : 'Open settings'"
    @click="open = !open"
  >
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linecap="round"
      aria-hidden="true"
    >
      <path d="M4 7h9M18 7h2M4 17h2M11 17h9" />
      <circle cx="15.5" cy="7" r="2" />
      <circle cx="8.5" cy="17" r="2" />
    </svg>
  </button>

  <GlassPanel v-if="open" backdrop class="settings-panel">
    <h2 class="settings-title">Settings</h2>

    <section class="setting-section">
      <div class="setting-row-head">
        <span class="setting-label">Graphics quality</span>
        <span class="setting-current" data-testid="quality-current">
          {{ QUALITY_PRESETS[effective].label }}
        </span>
      </div>
      <div class="quality-options" role="radiogroup" aria-label="Graphics quality">
        <button
          v-for="option in QUALITY_SETTINGS"
          :key="option"
          type="button"
          class="quality-btn"
          :class="{ 'is-active': setting === option }"
          role="radio"
          :aria-checked="setting === option"
          :data-testid="`quality-${option}`"
          @click="setQualitySetting(option)"
        >
          {{ optionLabel(option) }}
        </button>
      </div>
      <p class="setting-hint" data-testid="quality-hint">{{ description }}</p>
    </section>

    <section class="setting-section setting-section-row">
      <span class="setting-label">Sound effects</span>
      <button
        type="button"
        class="sound-toggle"
        data-testid="settings-sound-toggle"
        :aria-pressed="muted"
        @click="onToggleSound"
      >
        {{ muted ? 'Off' : 'On' }}
      </button>
    </section>

    <p class="settings-note">
      {{ touchOnly ? 'Tap the gear again to close.' : 'Press Esc or the gear again to close.' }}
    </p>
  </GlassPanel>
</template>

<style scoped>
.settings-btn {
  position: fixed;
  top: var(--hud-edge-top);
  /* Immediate left of the help disc (fullscreen is far-right). */
  right: calc(var(--hud-edge-right) + (var(--hud-btn-size) + var(--hud-btn-gap)) * 2);
  z-index: 45;
  width: var(--hud-btn-size);
  height: var(--hud-btn-size);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border-radius: 999px;
  border: 1px solid var(--glass-border);
  background: var(--glass-bg);
  -webkit-backdrop-filter: blur(var(--glass-blur)) saturate(1.25);
  backdrop-filter: blur(var(--glass-blur)) saturate(1.25);
  color: #e8dec8;
  cursor: pointer;
  pointer-events: auto;
  touch-action: none;
  transition:
    background 0.12s ease,
    border-color 0.12s ease,
    transform 0.12s ease;
}

.settings-btn svg {
  width: 1.25rem;
  height: 1.25rem;
  display: block;
}

.settings-btn:hover {
  border-color: rgba(232, 222, 200, 0.38);
  background: rgba(22, 25, 31, 0.72);
}

.settings-btn:active {
  transform: scale(0.95);
  background: rgba(255, 190, 90, 0.22);
  border-color: rgba(255, 190, 90, 0.75);
}

.settings-title {
  margin: 0 0 0.75rem;
  font-size: 1.15rem;
  font-weight: normal;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #fff;
}

.setting-section {
  padding: 0.7rem 0;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
}

.setting-row-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.7rem;
  margin-bottom: 0.5rem;
}

.setting-section-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.setting-label {
  font-size: 0.92rem;
  color: #e8dec8;
}

.setting-current {
  padding: 0.14rem 0.55rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 190, 90, 0.5);
  color: #ffbe5a;
  font-size: 0.72rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.quality-options {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.4rem;
}

.quality-btn {
  min-height: 2.2rem;
  padding: 0.35rem 0.25rem;
  border-radius: 999px;
  border: 1px solid var(--glass-border);
  background: rgba(255, 255, 255, 0.04);
  color: #c9c4b8;
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 0.78rem;
  letter-spacing: 0.04em;
  cursor: pointer;
  touch-action: none;
  transition:
    background 0.12s ease,
    border-color 0.12s ease,
    color 0.12s ease;
}

.quality-btn:hover {
  border-color: rgba(232, 222, 200, 0.35);
}

.quality-btn.is-active {
  border-color: rgba(255, 190, 90, 0.9);
  background: rgba(70, 48, 18, 0.55);
  color: #ffbe5a;
}

.setting-hint {
  margin: 0.5rem 0 0;
  font-size: 0.78rem;
  line-height: 1.45;
  color: rgba(216, 211, 200, 0.72);
}

.sound-toggle {
  min-width: 3.4rem;
  min-height: 2.2rem;
  padding: 0.3rem 0.9rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 190, 90, 0.8);
  background: rgba(70, 48, 18, 0.5);
  color: #ffbe5a;
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 0.82rem;
  letter-spacing: 0.06em;
  cursor: pointer;
  touch-action: none;
}

.sound-toggle[aria-pressed='true'] {
  border-color: var(--glass-border);
  background: transparent;
  color: #c9c4b8;
}

.settings-note {
  margin: 0.6rem 0 0;
  font-size: 0.78rem;
  color: rgba(216, 211, 200, 0.65);
  text-align: center;
}

@media (pointer: coarse) and (max-height: 430px) {
  .settings-title {
    margin-bottom: 0.45rem;
    font-size: 1rem;
  }
  .setting-section {
    padding: 0.45rem 0;
  }
  .setting-label {
    font-size: 0.82rem;
  }
  .quality-btn {
    min-height: 2rem;
    font-size: 0.72rem;
  }
  .sound-toggle {
    min-height: 2rem;
  }
  .setting-hint {
    margin-top: 0.35rem;
    font-size: 0.71rem;
  }
  .settings-note {
    margin-top: 0.4rem;
    font-size: 0.7rem;
  }
}
</style>
