<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from '~/composables/useI18n'
import {
  useLocaleState,
  setLocale,
  LANGUAGE_SWITCH_ENABLED,
  type Locale
} from '~/stores/localeState'
import { completeOnboarding, useOnboardingState } from '~/stores/onboardingState'
import { useTouchMode } from '~/composables/useTouchMode'
import { useFullscreen } from '~/composables/useFullscreen'
import { isMuted, toggleMuted } from '~/utils/audio/sfx'
import {
  QUALITY_SETTINGS,
  type QualitySetting
} from '~/config/three/quality.config'
import { setQualitySetting, useQualityState } from '~/stores/qualityState'

/**
 * First-visit welcome panel: language choice FIRST (nothing else is shown
 * before the visitor picks English/فارسی), then a short introduction, a
 * "How to play" view, and Settings at the bottom (quality, sound, language).
 * Persisted once the visitor presses Start.
 */
const { t } = useI18n()
const { visible } = useOnboardingState()
const { chosen, locale } = useLocaleState()
const { touchOnly } = useTouchMode()
const { enterFullscreen } = useFullscreen()
const { setting, effective } = useQualityState()

const step = ref<'language' | 'intro' | 'help'>(
  !LANGUAGE_SWITCH_ENABLED || chosen.value ? 'intro' : 'language'
)
const muted = ref(isMuted())

const qualityDescription = computed(() =>
  effective.value === 'high' ? t('quality.high.desc') : t('quality.low.desc')
)

function chooseLanguage(next: Locale): void {
  setLocale(next)
  step.value = 'intro'
}

function qualityLabel(option: QualitySetting): string {
  return option === 'high' ? t('quality.high.label') : t('quality.low.label')
}

function onSelectQuality(option: QualitySetting): void {
  if (!setQualitySetting(option)) return
  if (typeof window !== 'undefined' && typeof window.location?.reload === 'function') {
    window.location.reload()
  }
}

function onToggleSound(): void {
  muted.value = toggleMuted()
}

function onStart(): void {
  if (touchOnly.value) void enterFullscreen()
  completeOnboarding()
}
</script>

<template>
  <div
    v-if="visible"
    class="onboarding-overlay"
    data-testid="onboarding-overlay"
    role="dialog"
    aria-modal="true"
  >
    <!-- Step 1: language choice only (no description shown yet) -->
    <section
      v-if="LANGUAGE_SWITCH_ENABLED && step === 'language'"
      class="onboarding-card onboarding-language-card"
      data-testid="onboarding-language"
    >
      <h1 class="onboarding-title onboarding-bilingual-title">
        <span lang="en" dir="ltr">{{ t('onboarding.chooseEn') }}</span>
        <span lang="fa" dir="rtl">{{ t('onboarding.chooseFa') }}</span>
      </h1>
      <div class="onboarding-language-actions">
        <button
          type="button"
          class="onboarding-btn onboarding-btn-primary lang-choice"
          data-testid="onboarding-lang-en"
          lang="en"
          dir="ltr"
          @click="chooseLanguage('en')"
        >
          English
        </button>
        <button
          type="button"
          class="onboarding-btn onboarding-btn-primary lang-choice"
          data-testid="onboarding-lang-fa"
          lang="fa"
          dir="rtl"
          @click="chooseLanguage('fa')"
        >
          فارسی
        </button>
      </div>
    </section>

    <!-- Step 2: introduction + help entry + settings at the bottom -->
    <section
      v-else-if="step === 'intro'"
      class="onboarding-card"
      data-testid="onboarding-intro"
    >
      <h1 class="onboarding-title">{{ t('onboarding.title') }}</h1>
      <p class="onboarding-lead">{{ t('onboarding.lead') }}</p>
      <ul class="onboarding-list">
        <li>{{ t('onboarding.bullet1') }}</li>
        <li>{{ t('onboarding.bullet2') }}</li>
        <li>{{ t('onboarding.bullet3') }}</li>
      </ul>

      <div class="onboarding-actions">
        <button
          type="button"
          class="onboarding-btn"
          data-testid="onboarding-help-button"
          @click="step = 'help'"
        >
          {{ t('onboarding.howTo') }}
        </button>
        <button
          type="button"
          class="onboarding-btn onboarding-btn-primary"
          data-testid="onboarding-start-button"
          @click="onStart"
        >
          {{ t('onboarding.start') }}
        </button>
      </div>

      <footer class="onboarding-settings">
        <h2 class="onboarding-subtitle">{{ t('onboarding.settings') }}</h2>

        <div class="setting-block">
          <div class="setting-row-head">
            <span class="setting-label">{{ t('settings.graphicsQuality') }}</span>
            <span class="setting-current">
              {{ qualityLabel(effective) }}
            </span>
          </div>
          <div class="quality-options">
            <button
              v-for="option in QUALITY_SETTINGS"
              :key="option"
              type="button"
              class="quality-btn"
              :class="{ 'is-active': setting === option }"
              :data-testid="`onboarding-quality-${option}`"
              @click="onSelectQuality(option)"
            >
              {{ qualityLabel(option) }}
            </button>
          </div>
          <p class="setting-hint">{{ qualityDescription }}</p>
          <p class="setting-hint setting-hint-soft">{{ t('settings.reloadNote') }}</p>
        </div>

        <div class="setting-block setting-inline">
          <span class="setting-label">{{ t('settings.sound') }}</span>
          <button
            type="button"
            class="sound-toggle"
            data-testid="onboarding-sound-toggle"
            :aria-pressed="muted"
            @click="onToggleSound"
          >
            {{ muted ? t('common.off') : t('common.on') }}
          </button>
        </div>

        <div v-if="LANGUAGE_SWITCH_ENABLED" class="setting-block setting-inline">
          <span class="setting-label">{{ t('settings.language') }}</span>
          <div class="lang-options">
            <button
              type="button"
              class="lang-btn"
              :class="{ 'is-active': locale === 'en' }"
              data-testid="onboarding-lang-switch-en"
              @click="setLocale('en')"
            >
              {{ t('settings.languageEn') }}
            </button>
            <button
              type="button"
              class="lang-btn"
              :class="{ 'is-active': locale === 'fa' }"
              data-testid="onboarding-lang-switch-fa"
              @click="setLocale('fa')"
            >
              {{ t('settings.languageFa') }}
            </button>
          </div>
        </div>
      </footer>
    </section>

    <!-- Step 3: how-to-play view opened from the intro -->
    <section v-else class="onboarding-card" data-testid="onboarding-help">
      <h1 class="onboarding-title">{{ t('help.title') }}</h1>
      <ul class="onboarding-list onboarding-help-list">
        <li v-for="n in 7" :key="n">
          {{ t((touchOnly ? `help.touch.${n}` : `help.desktop.${n}`) as never) }}
        </li>
      </ul>
      <div class="onboarding-actions">
        <button
          type="button"
          class="onboarding-btn"
          data-testid="onboarding-back-button"
          @click="step = 'intro'"
        >
          {{ t('onboarding.back') }}
        </button>
        <button
          type="button"
          class="onboarding-btn onboarding-btn-primary"
          data-testid="onboarding-start-button-help"
          @click="onStart"
        >
          {{ t('onboarding.start') }}
        </button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.onboarding-overlay {
  position: fixed;
  inset: 0;
  z-index: 80;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: max(1rem, env(safe-area-inset-top, 0px)) 1rem
    max(1rem, env(safe-area-inset-bottom, 0px));
  overflow: hidden;
  isolation: isolate;
  background:
    radial-gradient(95% 72% at 50% 12%, rgba(42, 56, 82, 0.78) 0%, transparent 65%),
    radial-gradient(105% 92% at 50% 48%, rgba(16, 21, 31, 0.95) 0%, rgba(5, 7, 11, 0.985) 70%),
    #05070b;
  -webkit-backdrop-filter: blur(8px);
  backdrop-filter: blur(8px);
  color: var(--ui-ink);
  font-family: Georgia, 'Times New Roman', serif;
  pointer-events: auto;
  touch-action: manipulation;
}

/* Receding archive-room floor grid + warm horizon bloom behind the card. */
.onboarding-overlay::before {
  content: '';
  position: absolute;
  left: -30%;
  right: -30%;
  top: 31%;
  bottom: -38%;
  z-index: -2;
  pointer-events: none;
  background-image:
    linear-gradient(rgba(255, 190, 90, 0.2) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255, 190, 90, 0.2) 1px, transparent 1px);
  background-size: 76px 76px;
  transform: perspective(650px) rotateX(64deg);
  transform-origin: 50% 0%;
  -webkit-mask-image: linear-gradient(
    to bottom,
    transparent 0%,
    rgba(0, 0, 0, 0.25) 20%,
    #000 64%,
    transparent 100%
  );
  mask-image: linear-gradient(
    to bottom,
    transparent 0%,
    rgba(0, 0, 0, 0.25) 20%,
    #000 64%,
    transparent 100%
  );
  opacity: 0.5;
}

.onboarding-overlay::after {
  content: '';
  position: absolute;
  left: 50%;
  top: 34%;
  z-index: -1;
  width: min(78rem, 118vw);
  height: min(30rem, 62vh);
  transform: translate(-50%, -50%);
  pointer-events: none;
  background: radial-gradient(
    ellipse at center,
    rgba(255, 176, 72, 0.16) 0%,
    rgba(255, 140, 50, 0.055) 38%,
    transparent 68%
  );
  filter: blur(4px);
}

.onboarding-card {
  position: relative;
  box-sizing: border-box;
  width: min(44rem, 100%);
  max-height: calc(100dvh - 1.6rem);
  overflow-y: auto;
  padding: 1.5rem 1.6rem 1.25rem;
  border-radius: 22px;
  border: 1px solid rgba(255, 215, 165, 0.26);
  background:
    linear-gradient(
      155deg,
      rgba(35, 45, 64, 0.93) 0%,
      rgba(17, 23, 34, 0.96) 50%,
      rgba(8, 11, 17, 0.98) 100%
    );
  box-shadow:
    inset 0 1px 0 rgba(255, 247, 232, 0.22),
    inset 0 -1px 0 rgba(0, 0, 0, 0.72),
    inset 0 0 64px rgba(255, 190, 90, 0.045),
    0 8px 0 -2px rgba(5, 7, 11, 0.9),
    0 17px 0 -6px rgba(5, 7, 11, 0.52),
    0 42px 86px rgba(0, 0, 0, 0.62),
    0 0 52px rgba(255, 174, 72, 0.085);
  transform: perspective(1400px) rotateX(1.5deg) rotateY(-0.9deg);
  transform-style: preserve-3d;
  text-align: start;
  line-height: 1.65;
  animation: onboarding-rise 0.42s var(--ui-ease) backwards;
}

/* Brass light rail along the card's top edge. */
.onboarding-card::before {
  content: '';
  position: absolute;
  top: 0;
  left: 22px;
  right: 22px;
  height: 2px;
  z-index: 2;
  pointer-events: none;
  border-radius: 0 0 999px 999px;
  background: linear-gradient(
    90deg,
    transparent,
    rgba(255, 190, 90, 0.78) 18%,
    rgba(255, 229, 180, 0.96) 50%,
    rgba(255, 190, 90, 0.78) 82%,
    transparent
  );
  box-shadow: 0 0 18px rgba(255, 190, 90, 0.45);
}

.onboarding-language-card {
  width: min(31rem, 100%);
  text-align: center;
  padding: 2.35rem 1.8rem 2rem;
  transform: perspective(1400px) rotateX(2deg) rotateY(-1.2deg);
}

.onboarding-title {
  margin: 0 0 0.65rem;
  font-size: clamp(1.25rem, 3.4vw, 1.7rem);
  font-weight: 600;
  color: #fff5e4;
  line-height: 1.45;
  text-shadow:
    0 3px 0 rgba(0, 0, 0, 0.32),
    0 10px 26px rgba(0, 0, 0, 0.45);
}

.onboarding-bilingual-title {
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
  align-items: center;
  margin-bottom: 1.5rem;
}

.onboarding-bilingual-title span:last-child {
  color: #ffd89b;
}

.onboarding-lead {
  margin: 0 0 0.85rem;
  font-size: 0.98rem;
  color: #e2d9c8;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.4);
}

.onboarding-list {
  margin: 0.25rem 0 0.95rem;
  padding-inline-start: 1.25rem;
  font-size: 0.92rem;
  color: #d3cabb;
}

.onboarding-list li {
  margin: 0.35rem 0;
}

.onboarding-list li::marker {
  color: var(--ui-amber);
  font-weight: 700;
}

.onboarding-help-list {
  font-size: 0.98rem;
  line-height: 1.85;
}

.onboarding-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.7rem;
  justify-content: flex-end;
  margin: 0.95rem 0 0.25rem;
}

.onboarding-language-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.9rem;
  justify-content: center;
}

/* Tactile keycap buttons: raised face, hard lower edge, soft floor shadow;
   hovering lifts, pressing travels down onto its shadow. */
.onboarding-btn {
  position: relative;
  min-height: 2.6rem;
  padding: 0.52rem 1.3rem;
  border-radius: 12px;
  border: 1px solid rgba(255, 224, 175, 0.22);
  background: linear-gradient(180deg, #313b50 0%, #1c2332 55%, #111621 100%);
  color: var(--ui-ink);
  font-family: inherit;
  font-size: 0.95rem;
  font-weight: 600;
  letter-spacing: 0.02em;
  cursor: pointer;
  touch-action: manipulation;
  box-shadow:
    inset 0 1px 0 rgba(255, 247, 232, 0.24),
    inset 0 -2px 3px rgba(0, 0, 0, 0.45),
    0 4px 0 #070a10,
    0 9px 18px rgba(0, 0, 0, 0.36);
  transition:
    transform 0.14s var(--ui-ease),
    box-shadow 0.14s var(--ui-ease),
    background 0.16s ease,
    border-color 0.16s ease,
    color 0.16s ease,
    filter 0.16s ease;
}

.onboarding-btn:hover {
  border-color: rgba(255, 205, 135, 0.48);
  color: #fff2dc;
}

@media (hover: hover) and (pointer: fine) {
  .onboarding-btn:hover {
    transform: translateY(-2px);
    box-shadow:
      inset 0 1px 0 rgba(255, 247, 232, 0.28),
      inset 0 -2px 3px rgba(0, 0, 0, 0.4),
      0 6px 0 #070a10,
      0 13px 24px rgba(0, 0, 0, 0.42);
  }
}

.onboarding-btn:active {
  transform: translateY(2px) !important;
  box-shadow:
    inset 0 2px 5px rgba(0, 0, 0, 0.58),
    0 2px 0 #070a10,
    0 4px 10px rgba(0, 0, 0, 0.36);
}

.onboarding-btn-primary {
  border-color: rgba(255, 234, 190, 0.82);
  background: linear-gradient(180deg, #ffe0a0 0%, #edb45c 52%, #b8732a 100%);
  color: #241304;
  font-weight: 700;
  text-shadow: 0 1px 0 rgba(255, 255, 255, 0.38);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.55),
    inset 0 -2px 4px rgba(90, 45, 5, 0.35),
    0 4px 0 #6d4216,
    0 10px 22px rgba(0, 0, 0, 0.45),
    0 0 24px rgba(255, 180, 80, 0.2);
}

.onboarding-btn-primary:hover {
  border-color: #fff0cf;
  color: #1d0f02;
  filter: brightness(1.05);
}

@media (hover: hover) and (pointer: fine) {
  .onboarding-btn-primary:hover {
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.62),
      inset 0 -2px 4px rgba(90, 45, 5, 0.32),
      0 6px 0 #6d4216,
      0 15px 28px rgba(0, 0, 0, 0.5),
      0 0 30px rgba(255, 180, 80, 0.3);
  }
}

.onboarding-btn-primary:active {
  box-shadow:
    inset 0 2px 5px rgba(90, 45, 5, 0.45),
    0 1px 0 #6d4216,
    0 4px 10px rgba(0, 0, 0, 0.4);
}

.lang-choice {
  min-width: 10rem;
  min-height: 3.05rem;
  padding: 0.62rem 1.4rem;
  font-size: 1.06rem;
  letter-spacing: 0.035em;
}

.onboarding-settings {
  margin-top: 1.05rem;
  padding-top: 0.95rem;
  border-top: 1px solid rgba(255, 225, 180, 0.14);
}

.onboarding-subtitle {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  margin: 0 0 0.65rem;
  font-size: 0.78rem;
  font-weight: 600;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: #ffce83;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.45);
}

.onboarding-subtitle::before {
  content: '';
  flex: none;
  width: 1.3rem;
  height: 2px;
  border-radius: 2px;
  background: linear-gradient(90deg, var(--ui-amber), rgba(255, 190, 90, 0.1));
  box-shadow: 0 0 8px rgba(255, 190, 90, 0.5);
}

.setting-block {
  margin-bottom: 0.5rem;
  padding: 0.68rem 0.85rem;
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
}

.setting-block:last-child {
  margin-bottom: 0;
}

.setting-block.setting-inline {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.8rem;
  flex-wrap: wrap;
}

.setting-row-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
  margin-bottom: 0.55rem;
}

.setting-label {
  font-size: 0.93rem;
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

.quality-options,
.lang-options {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.quality-btn,
.lang-btn {
  min-height: 2.25rem;
  padding: 0.36rem 1rem;
  border-radius: 10px;
  border: 1px solid rgba(255, 224, 175, 0.2);
  background: linear-gradient(180deg, #2c3649 0%, #1a2130 58%, #111621 100%);
  color: #d9d0bf;
  font-family: inherit;
  font-size: 0.82rem;
  font-weight: 500;
  cursor: pointer;
  touch-action: manipulation;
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

.quality-btn:hover,
.lang-btn:hover {
  border-color: rgba(255, 205, 135, 0.45);
  color: #fff0d8;
}

.quality-btn:active,
.lang-btn:active {
  transform: translateY(2px);
  box-shadow:
    inset 0 2px 4px rgba(0, 0, 0, 0.55),
    0 1px 0 #070a10,
    0 3px 8px rgba(0, 0, 0, 0.3);
}

.quality-btn.is-active,
.lang-btn.is-active {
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

.quality-btn.is-active:active,
.lang-btn.is-active:active {
  box-shadow:
    inset 0 2px 4px rgba(85, 45, 6, 0.45),
    0 1px 0 #684014,
    0 3px 8px rgba(0, 0, 0, 0.32);
}

.setting-hint {
  margin: 0.5rem 0 0;
  font-size: 0.78rem;
  line-height: 1.58;
  color: rgba(226, 216, 199, 0.72);
}

.setting-hint-soft {
  margin-top: 0.22rem;
  color: rgba(216, 211, 200, 0.48);
}

.sound-toggle {
  min-width: 3.5rem;
  min-height: 2.25rem;
  padding: 0.32rem 0.95rem;
  border-radius: 10px;
  border: 1px solid rgba(255, 224, 175, 0.22);
  background: linear-gradient(180deg, #ffd892 0%, #da9942 56%, #a86522 100%);
  color: #241304;
  font-family: inherit;
  font-size: 0.82rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  cursor: pointer;
  touch-action: manipulation;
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
  box-shadow:
    inset 0 2px 4px rgba(0, 0, 0, 0.55),
    0 1px 0 #070a10,
    0 3px 8px rgba(0, 0, 0, 0.3);
}

@keyframes onboarding-rise {
  from {
    opacity: 0;
    transform: perspective(1400px) translateY(18px) rotateX(5deg) rotateY(-1.4deg) scale(0.985);
  }
  to {
    opacity: 1;
    transform: perspective(1400px) translateY(0) rotateX(1.5deg) rotateY(-0.9deg) scale(1);
  }
}

@media (pointer: coarse) and (max-height: 430px) {
  .onboarding-overlay {
    padding: 0.4rem 0.55rem;
  }
  .onboarding-overlay::before {
    top: 24%;
    opacity: 0.32;
    background-size: 56px 56px;
  }
  .onboarding-card {
    width: min(46rem, 100%);
    max-height: calc(100dvh - 0.8rem);
    padding: 0.8rem 1rem 0.7rem;
    border-radius: 16px;
    line-height: 1.55;
    transform: perspective(1400px) rotateX(0.8deg) rotateY(-0.5deg);
    box-shadow:
      inset 0 1px 0 rgba(255, 247, 232, 0.2),
      inset 0 -1px 0 rgba(0, 0, 0, 0.68),
      0 5px 0 -2px rgba(5, 7, 11, 0.9),
      0 16px 32px rgba(0, 0, 0, 0.58);
  }
  .onboarding-language-card {
    width: min(26rem, 100%);
    padding: 1.35rem 1.2rem 1.25rem;
    transform: perspective(1400px) rotateX(1.4deg) rotateY(-0.8deg);
  }
  .onboarding-title {
    font-size: 1.08rem;
    margin-bottom: 0.35rem;
  }
  .onboarding-lead {
    font-size: 0.82rem;
    margin-bottom: 0.35rem;
  }
  .onboarding-list {
    font-size: 0.78rem;
    margin-bottom: 0.45rem;
  }
  .onboarding-list li {
    margin: 0.18rem 0;
  }
  .onboarding-help-list {
    font-size: 0.8rem;
    line-height: 1.7;
  }
  .onboarding-actions {
    margin: 0.55rem 0 0.15rem;
    gap: 0.5rem;
  }
  .onboarding-btn {
    min-height: 2.1rem;
    padding: 0.32rem 0.9rem;
    border-radius: 9px;
    font-size: 0.82rem;
    box-shadow:
      inset 0 1px 0 rgba(255, 247, 232, 0.22),
      0 3px 0 #070a10,
      0 6px 12px rgba(0, 0, 0, 0.32);
  }
  .onboarding-btn-primary {
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.52),
      0 3px 0 #6d4216,
      0 7px 14px rgba(0, 0, 0, 0.4);
  }
  .onboarding-settings {
    margin-top: 0.55rem;
    padding-top: 0.5rem;
  }
  .onboarding-subtitle {
    margin-bottom: 0.35rem;
    font-size: 0.7rem;
  }
  .setting-block {
    margin-bottom: 0.32rem;
    padding: 0.34rem 0.55rem;
    border-radius: 10px;
  }
  .setting-label {
    font-size: 0.8rem;
  }
  .quality-btn,
  .lang-btn,
  .sound-toggle {
    min-height: 1.85rem;
    padding: 0.2rem 0.75rem;
    font-size: 0.74rem;
    border-radius: 8px;
    box-shadow:
      inset 0 1px 0 rgba(255, 247, 232, 0.18),
      0 2px 0 #070a10,
      0 4px 8px rgba(0, 0, 0, 0.26);
  }
  .setting-hint {
    font-size: 0.7rem;
    margin-top: 0.25rem;
  }
  .setting-hint-soft {
    display: none;
  }
}

@media (max-width: 700px) {
  .onboarding-actions {
    justify-content: stretch;
  }
  .onboarding-actions .onboarding-btn {
    flex: 1 1 8rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .onboarding-card {
    animation: none;
  }
}
</style>
