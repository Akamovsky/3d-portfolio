<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from '~/composables/useI18n'
import { useLocaleState, setLocale, type Locale } from '~/stores/localeState'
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

const step = ref<'language' | 'intro' | 'help'>(chosen.value ? 'intro' : 'language')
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
      v-if="step === 'language'"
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

        <div class="setting-block setting-inline">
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
  background:
    radial-gradient(120% 90% at 50% 20%, rgba(18, 23, 34, 0.9) 0%, rgba(5, 7, 11, 0.94) 70%),
    rgba(4, 6, 10, 0.88);
  -webkit-backdrop-filter: blur(8px);
  backdrop-filter: blur(8px);
  color: #e8dec8;
  font-family: Georgia, 'Times New Roman', serif;
  pointer-events: auto;
  touch-action: manipulation;
}

.onboarding-card {
  box-sizing: border-box;
  width: min(43rem, 100%);
  max-height: calc(100dvh - 1.6rem);
  overflow-y: auto;
  padding: 1.35rem 1.5rem 1.15rem;
  border-radius: 18px;
  border: 1px solid rgba(255, 190, 90, 0.28);
  background: rgba(12, 15, 21, 0.92);
  box-shadow:
    0 22px 60px rgba(0, 0, 0, 0.6),
    0 0 42px rgba(255, 190, 90, 0.08);
  text-align: start;
  line-height: 1.65;
  scrollbar-width: thin;
}

.onboarding-language-card {
  width: min(30rem, 100%);
  text-align: center;
  padding: 2rem 1.5rem;
}

.onboarding-title {
  margin: 0 0 0.65rem;
  font-size: clamp(1.25rem, 3.4vw, 1.7rem);
  font-weight: 600;
  color: #fff;
  line-height: 1.45;
}

.onboarding-bilingual-title {
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
  align-items: center;
  margin-bottom: 1.4rem;
}

.onboarding-lead {
  margin: 0 0 0.8rem;
  font-size: 0.98rem;
  color: #ded8cc;
}

.onboarding-list {
  margin: 0.2rem 0 0.9rem;
  padding-inline-start: 1.25rem;
  font-size: 0.92rem;
  color: #cfc9bd;
}

.onboarding-list li {
  margin: 0.35rem 0;
}

.onboarding-help-list {
  font-size: 0.98rem;
  line-height: 1.85;
}

.onboarding-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
  justify-content: flex-end;
  margin: 0.9rem 0 0.2rem;
}

.onboarding-language-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.8rem;
  justify-content: center;
}

.onboarding-btn {
  min-height: 2.55rem;
  padding: 0.5rem 1.25rem;
  border-radius: 999px;
  border: 1px solid rgba(232, 222, 200, 0.28);
  background: rgba(255, 255, 255, 0.05);
  color: #e8dec8;
  font-family: inherit;
  font-size: 0.95rem;
  cursor: pointer;
  touch-action: manipulation;
  transition:
    background 0.12s ease,
    border-color 0.12s ease,
    transform 0.1s ease;
}

.onboarding-btn:hover {
  border-color: rgba(255, 190, 90, 0.65);
  background: rgba(255, 190, 90, 0.1);
}

.onboarding-btn:active {
  transform: scale(0.97);
}

.onboarding-btn-primary {
  border-color: rgba(255, 190, 90, 0.85);
  background: rgba(255, 190, 90, 0.18);
  color: #ffd28a;
  font-weight: 600;
}

.lang-choice {
  min-width: 9.5rem;
  font-size: 1.05rem;
  min-height: 3rem;
}

.onboarding-settings {
  margin-top: 1rem;
  padding-top: 0.85rem;
  border-top: 1px solid rgba(255, 255, 255, 0.12);
}

.onboarding-subtitle {
  margin: 0 0 0.55rem;
  font-size: 0.82rem;
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: rgba(232, 222, 200, 0.65);
}

.setting-block {
  padding: 0.45rem 0;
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
  margin-bottom: 0.45rem;
}

.setting-label {
  font-size: 0.93rem;
  color: #e8dec8;
}

.setting-current {
  padding: 0.12rem 0.55rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 190, 90, 0.5);
  color: #ffbe5a;
  font-size: 0.72rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.quality-options,
.lang-options {
  display: flex;
  gap: 0.45rem;
  flex-wrap: wrap;
}

.quality-btn,
.lang-btn {
  min-height: 2.2rem;
  padding: 0.32rem 0.95rem;
  border-radius: 999px;
  border: 1px solid rgba(232, 222, 200, 0.2);
  background: rgba(255, 255, 255, 0.04);
  color: #c9c4b8;
  font-family: inherit;
  font-size: 0.82rem;
  cursor: pointer;
  touch-action: manipulation;
}

.quality-btn.is-active,
.lang-btn.is-active {
  border-color: rgba(255, 190, 90, 0.9);
  background: rgba(70, 48, 18, 0.55);
  color: #ffbe5a;
}

.setting-hint {
  margin: 0.4rem 0 0;
  font-size: 0.78rem;
  line-height: 1.6;
  color: rgba(216, 211, 200, 0.72);
}

.setting-hint-soft {
  margin-top: 0.2rem;
  color: rgba(216, 211, 200, 0.5);
}

.sound-toggle {
  min-width: 3.4rem;
  min-height: 2.2rem;
  padding: 0.3rem 0.9rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 190, 90, 0.8);
  background: rgba(70, 48, 18, 0.5);
  color: #ffbe5a;
  font-family: inherit;
  font-size: 0.82rem;
  letter-spacing: 0.06em;
  cursor: pointer;
  touch-action: manipulation;
}

.sound-toggle[aria-pressed='true'] {
  border-color: rgba(232, 222, 200, 0.2);
  background: transparent;
  color: #c9c4b8;
}

@media (pointer: coarse) and (max-height: 430px) {
  .onboarding-overlay {
    padding: 0.4rem 0.55rem;
  }
  .onboarding-card {
    width: min(46rem, 100%);
    max-height: calc(100dvh - 0.8rem);
    padding: 0.8rem 1rem 0.7rem;
    border-radius: 14px;
    line-height: 1.55;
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
    margin: 0.5rem 0 0.1rem;
    gap: 0.45rem;
  }
  .onboarding-btn {
    min-height: 2.1rem;
    padding: 0.32rem 0.9rem;
    font-size: 0.82rem;
  }
  .onboarding-settings {
    margin-top: 0.55rem;
    padding-top: 0.5rem;
  }
  .onboarding-subtitle {
    margin-bottom: 0.25rem;
    font-size: 0.7rem;
  }
  .setting-block {
    padding: 0.28rem 0;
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
</style>
