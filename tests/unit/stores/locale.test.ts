import { describe, it, expect, beforeEach, vi } from 'vitest'

vi.hoisted(() => {
  const store = new Map<string, string>()
  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, String(v))
      },
      removeItem: (k: string) => {
        store.delete(k)
      },
      clear: () => store.clear(),
      key: (i: number) => [...store.keys()][i] ?? null,
      get length() {
        return store.size
      }
    }
  })
})

import {
  LANGUAGE_SWITCH_ENABLED,
  LOCALE_STORAGE_KEY,
  resetLocaleState,
  setLocale,
  useLocaleState
} from '~/stores/localeState'
import { fa } from '~/i18n/messages'
import {
  ONBOARDED_STORAGE_KEY,
  completeOnboarding,
  resetOnboardingState,
  useOnboardingState
} from '~/stores/onboardingState'
import { useI18n } from '~/composables/useI18n'

describe('locale store + bilingual messages', () => {
  beforeEach(() => {
    window.localStorage.clear()
    resetLocaleState()
    document.documentElement.lang = 'en'
    document.documentElement.dir = 'ltr'
    document.documentElement.classList.remove('locale-fa')
  })

  it('starts unchosen in English until the visitor picks a language', () => {
    const s = useLocaleState()
    expect(s.chosen.value).toBe(false)
    expect(s.locale.value).toBe('en')
  })

  it('keeps language switching disabled and forces English in every path', () => {
    expect(LANGUAGE_SWITCH_ENABLED).toBe(false)

    setLocale('fa')
    const s = useLocaleState()
    expect(s.locale.value).toBe('en')
    expect(s.chosen.value).toBe(true)
    expect(document.documentElement.lang).toBe('en')
    expect(document.documentElement.dir).toBe('ltr')
    expect(document.documentElement.classList.contains('locale-fa')).toBe(false)
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('en')

    // A returning visitor with a saved Persian locale still boots in English.
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'fa')
    resetLocaleState()
    expect(useLocaleState().locale.value).toBe('en')
    expect(document.documentElement.lang).toBe('en')
    expect(document.documentElement.dir).toBe('ltr')
    expect(document.documentElement.classList.contains('locale-fa')).toBe(false)
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('en')
  })

  it('translates UI strings in English and interpolates variables', () => {
    const { t } = useI18n()
    expect(t('settings.title')).toBe('Settings')
    expect(t('onboarding.start')).toBe('Start exploring')
    expect(t('loading.loaded', { percent: 50 })).toContain('50')
  })

  it('keeps the Persian dictionary ready for when switching is re-enabled', () => {
    expect(fa['settings.title']).toBe('تنظیمات')
    expect(fa['common.tapAction']).toBe('{action} را بزن')
    expect(fa['onboarding.start']).toBe('شروع کنیم')
  })
})

describe('onboarding store', () => {
  beforeEach(() => {
    window.localStorage.clear()
    resetOnboardingState()
  })

  it('is visible for first-time visitors and hides/persists after Start', () => {
    expect(useOnboardingState().visible.value).toBe(true)
    completeOnboarding()
    expect(useOnboardingState().visible.value).toBe(false)
    expect(window.localStorage.getItem(ONBOARDED_STORAGE_KEY)).toBe('1')
    resetOnboardingState()
    expect(useOnboardingState().visible.value).toBe(false)
  })
})
