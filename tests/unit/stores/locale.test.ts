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
  LOCALE_STORAGE_KEY,
  resetLocaleState,
  setLocale,
  useLocaleState
} from '~/stores/localeState'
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

  it('switches to Persian with RTL, Vazirmatn class and persistence', () => {
    setLocale('fa')
    const s = useLocaleState()
    expect(s.locale.value).toBe('fa')
    expect(s.chosen.value).toBe(true)
    expect(document.documentElement.lang).toBe('fa')
    expect(document.documentElement.dir).toBe('rtl')
    expect(document.documentElement.classList.contains('locale-fa')).toBe(true)
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('fa')

    resetLocaleState()
    expect(useLocaleState().locale.value).toBe('fa')
    expect(useLocaleState().chosen.value).toBe(true)
  })

  it('translates UI strings and interpolates variables', () => {
    setLocale('fa')
    const { t } = useI18n()
    expect(t('settings.title')).toBe('تنظیمات')
    expect(t('common.tapAction', { action: 'مشاهده' })).toBe('مشاهده را بزن')
    expect(t('onboarding.start')).toBe('شروع کنیم')
    expect(t('loading.loaded', { percent: 50 })).toContain('50')
    setLocale('en')
    expect(t('settings.title')).toBe('Settings')
    expect(t('loading.loaded', { percent: 50 })).toContain('50')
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
