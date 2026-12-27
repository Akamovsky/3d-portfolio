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
import { setQualitySetting, useQualityState } from '~/stores/qualityState'
import { setLocale, LANGUAGE_SWITCH_ENABLED, type Locale } from '~/stores/localeState'
import { useI18n } from '~/composables/useI18n'

/**
 * Settings popup (top-right gear disc, left of help): two graphics quality
 * modes — Low (optimized materials/textures/shadow updates, still crisp
 * native resolution) and High (original full PBR fidelity) — plus the sound
 * toggle moved here from Help. The choice persists per device; changing
 * quality reloads the scene so materials are rebuilt for the selected tier.
 */
const { touchOnly } = useTouchMode()
const { t, locale } = useI18n()
const { setting, effective } = useQualityState()
const open = ref(false)
const muted = ref(false)

const description = computed(() =>
  effective.value === 'high' ? t('quality.high.desc') : t('quality.low.desc')
)

function optionLabel(option: QualitySetting): string {
  return option === 'high' ? t('quality.high.label') : t('quality.low.label')
}

function chooseLanguage(next: Locale): void {
  if (next === locale.value) return
  // In-world canvas textures (paper, TV chapters, posters, crate labels)
  // are painted at scene build time, so changing the language reloads the
  // scene just like switching graphics quality does.
  setLocale(next)
  if (typeof window !== 'undefined' && typeof window.location?.reload === 'function') {
    window.location.reload()
  }
}

function onSelectQuality(option: QualitySetting): void {
  if (!setQualitySetting(option)) return
  if (typeof window !== 'undefined' && typeof window.location?.reload === 'function') {
    window.location.reload()
  }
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
    :aria-label="open ? t('common.close') : t('common.settingsButton')"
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
    <h2 class="settings-title">{{ t('settings.title') }}</h2>

    <section class="setting-section">
      <div class="setting-row-head">
        <span class="setting-label">{{ t('settings.graphicsQuality') }}</span>
        <span class="setting-current" data-testid="quality-current">
          {{ optionLabel(effective) }}
        </span>
      </div>
      <div class="quality-options" role="radiogroup" :aria-label="t('settings.graphicsQuality')">
        <button
          v-for="option in QUALITY_SETTINGS"
          :key="option"
          type="button"
          class="quality-btn"
          :class="{ 'is-active': setting === option }"
          role="radio"
          :aria-checked="setting === option"
          :data-testid="`quality-${option}`"
          @click="onSelectQuality(option)"
        >
          {{ optionLabel(option) }}
        </button>
      </div>
      <p class="setting-hint" data-testid="quality-hint">{{ description }}</p>
      <p class="setting-hint setting-hint-soft">{{ t('settings.reloadNote') }}</p>
    </section>

    <section class="setting-section setting-section-row">
      <span class="setting-label">{{ t('settings.sound') }}</span>
      <button
        type="button"
        class="sound-toggle"
        data-testid="settings-sound-toggle"
        :aria-pressed="muted"
        @click="onToggleSound"
      >
        {{ muted ? t('common.off') : t('common.on') }}
      </button>
    </section>

    <section v-if="LANGUAGE_SWITCH_ENABLED" class="setting-section">
      <div class="setting-row-head">
        <span class="setting-label">{{ t('settings.language') }}</span>
      </div>
      <div class="quality-options" role="radiogroup" :aria-label="t('settings.language')">
        <button
          type="button"
          class="quality-btn"
          :class="{ 'is-active': locale === 'en' }"
          role="radio"
          :aria-checked="locale === 'en'"
          data-testid="settings-lang-en"
          @click="chooseLanguage('en')"
        >
          {{ t('settings.languageEn') }}
        </button>
        <button
          type="button"
          class="quality-btn"
          :class="{ 'is-active': locale === 'fa' }"
          role="radio"
          :aria-checked="locale === 'fa'"
          data-testid="settings-lang-fa"
          @click="chooseLanguage('fa')"
        >
          {{ t('settings.languageFa') }}
        </button>
      </div>
      <p class="setting-hint">{{ t('settings.languageHint') }}</p>
    </section>

    <p class="settings-note">
      {{ touchOnly ? t('settings.noteTouch') : t('settings.noteDesktop') }}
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
  border: 1px solid rgba(255, 221, 170, 0.24);
  background: var(--glass-disc-bg);
  -webkit-backdrop-filter: blur(var(--glass-blur)) saturate(1.25);
  backdrop-filter: blur(var(--glass-blur)) saturate(1.25);
  color: #f0e6d2;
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

.settings-btn svg {
  width: 1.25rem;
  height: 1.25rem;
  display: block;
  filter: drop-shadow(0 1px 1px rgba(0, 0, 0, 0.65));
}

.settings-btn:hover {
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

.settings-btn:active {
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

.settings-title {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  margin: 0 0 0.8rem;
  font-size: 1.12rem;
  font-weight: 600;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: #fff5e4;
  text-shadow:
    0 2px 0 rgba(0, 0, 0, 0.35),
    0 8px 18px rgba(0, 0, 0, 0.4);
}

.settings-title::before {
  content: '';
  flex: none;
  width: 1.3rem;
  height: 2px;
  border-radius: 2px;
  background: linear-gradient(90deg, var(--ui-amber), rgba(255, 190, 90, 0.08));
  box-shadow: 0 0 8px rgba(255, 190, 90, 0.55);
}

.setting-section {
  padding: 0.72rem 0;
  background: linear-gradient(
      90deg,
      transparent,
      rgba(255, 220, 170, 0.18) 16%,
      rgba(255, 220, 170, 0.18) 84%,
      transparent
    )
    top / 100% 1px no-repeat;
}

.setting-row-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.7rem;
  margin-bottom: 0.52rem;
}

.setting-section-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.setting-label {
  font-size: 0.92rem;
  color: var(--ui-ink);
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.4);
}

.setting-current {
  padding: 0.16rem 0.6rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 190, 90, 0.55);
  background: linear-gradient(180deg, rgba(255, 190, 90, 0.22), rgba(104, 61, 17, 0.3));
  color: #ffd797;
  font-size: 0.72rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  box-shadow:
    inset 0 1px 0 rgba(255, 244, 220, 0.22),
    0 2px 0 rgba(0, 0, 0, 0.35),
    0 0 12px rgba(255, 190, 90, 0.12);
}

.quality-options {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.48rem;
}

.quality-btn {
  min-height: 2.25rem;
  padding: 0.36rem 0.3rem;
  border-radius: 10px;
  border: 1px solid rgba(255, 224, 175, 0.2);
  background: linear-gradient(180deg, #2c3649 0%, #1a2130 58%, #111621 100%);
  color: #d9d0bf;
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 0.78rem;
  font-weight: 500;
  letter-spacing: 0.04em;
  cursor: pointer;
  touch-action: none;
  box-shadow:
    inset 0 1px 0 rgba(255, 247, 232, 0.18),
    inset 0 -1px 0 rgba(0, 0, 0, 0.45),
    0 3px 0 #070a10,
    0 6px 12px rgba(0, 0, 0, 0.28);
  transition:
    transform 0.13s var(--ui-ease),
    box-shadow 0.13s var(--ui-ease),
    background 0.15s ease,
    color 0.15s ease,
    border-color 0.15s ease;
}

.quality-btn:hover {
  border-color: rgba(255, 205, 135, 0.45);
  color: #fff0d8;
}

.quality-btn:active {
  transform: translateY(2px);
  box-shadow:
    inset 0 2px 4px rgba(0, 0, 0, 0.55),
    0 1px 0 #070a10,
    0 3px 8px rgba(0, 0, 0, 0.3);
}

.quality-btn.is-active {
  border-color: rgba(255, 234, 188, 0.85);
  background: linear-gradient(180deg, #ffd892 0%, #da9942 56%, #a86522 100%);
  color: #241304;
  font-weight: 700;
  text-shadow: 0 1px 0 rgba(255, 255, 255, 0.35);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.55),
    inset 0 -2px 4px rgba(85, 45, 6, 0.35),
    0 3px 0 #684014,
    0 7px 14px rgba(0, 0, 0, 0.38),
    0 0 16px rgba(255, 180, 80, 0.2);
}

.quality-btn.is-active:active {
  box-shadow:
    inset 0 2px 4px rgba(85, 45, 6, 0.45),
    0 1px 0 #684014,
    0 3px 8px rgba(0, 0, 0, 0.32);
}

.setting-hint {
  margin: 0.5rem 0 0;
  font-size: 0.78rem;
  line-height: 1.52;
  color: rgba(226, 216, 199, 0.72);
}

.sound-toggle {
  min-width: 3.5rem;
  min-height: 2.25rem;
  padding: 0.32rem 0.95rem;
  border-radius: 10px;
  border: 1px solid rgba(255, 234, 188, 0.82);
  background: linear-gradient(180deg, #ffd892 0%, #da9942 56%, #a86522 100%);
  color: #241304;
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 0.82rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-shadow: 0 1px 0 rgba(255, 255, 255, 0.35);
  cursor: pointer;
  touch-action: none;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.52),
    inset 0 -2px 4px rgba(85, 45, 6, 0.32),
    0 3px 0 #684014,
    0 7px 14px rgba(0, 0, 0, 0.36),
    0 0 16px rgba(255, 180, 80, 0.16);
  transition:
    transform 0.13s var(--ui-ease),
    box-shadow 0.13s var(--ui-ease),
    background 0.15s ease,
    color 0.15s ease;
}

.sound-toggle:active {
  transform: translateY(2px);
  box-shadow:
    inset 0 2px 4px rgba(85, 45, 6, 0.42),
    0 1px 0 #684014,
    0 3px 8px rgba(0, 0, 0, 0.3);
}

.sound-toggle[aria-pressed='true'] {
  border-color: rgba(232, 222, 200, 0.2);
  background: linear-gradient(180deg, #1c2433 0%, #111621 100%);
  color: #b8b0a2;
  text-shadow: none;
  box-shadow:
    inset 0 2px 4px rgba(0, 0, 0, 0.55),
    0 1px 0 #070a10,
    0 3px 8px rgba(0, 0, 0, 0.3);
}

.setting-hint-soft {
  margin-top: 0.18rem;
  opacity: 0.65;
  font-size: 0.72rem;
}

.settings-note {
  margin: 0.7rem 0 0;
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
    min-height: 1.9rem;
    border-radius: 8px;
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.45),
      0 2px 0 #684014,
      0 4px 8px rgba(0, 0, 0, 0.28);
  }
  .quality-btn {
    border-radius: 8px;
    box-shadow:
      inset 0 1px 0 rgba(255, 247, 232, 0.16),
      0 2px 0 #070a10,
      0 4px 8px rgba(0, 0, 0, 0.24);
  }
  .setting-hint {
    margin-top: 0.35rem;
    font-size: 0.71rem;
  }
  .setting-hint-soft {
  margin-top: 0.15rem;
  opacity: 0.65;
  font-size: 0.72rem;
}

.settings-note {
    margin-top: 0.4rem;
    font-size: 0.7rem;
  }
}
</style>
