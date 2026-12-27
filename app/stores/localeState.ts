import { ref, type Ref } from 'vue'

export type Locale = 'en' | 'fa'

export const LOCALE_STORAGE_KEY = 'portfolio:locale'

/**
 * Language switching is temporarily disabled: visitors always boot in English
 * and cannot switch to Persian. Flip this to `true` to restore the onboarding
 * language step and the Settings language selector (Persian copy is kept).
 */
export const LANGUAGE_SWITCH_ENABLED = false

interface LocaleState {
  locale: Ref<Locale>
  /** True once the visitor picked (or previously picked) a language. */
  chosen: Ref<boolean>
}

let state: LocaleState | null = null

function readStoredLocale(): Locale | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(LOCALE_STORAGE_KEY)
    return raw === 'fa' || raw === 'en' ? raw : null
  } catch {
    return null
  }
}

export function applyLocaleToDocument(locale: Locale): void {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.lang = locale === 'fa' ? 'fa' : 'en'
  root.dir = locale === 'fa' ? 'rtl' : 'ltr'
  root.classList.toggle('locale-fa', locale === 'fa')
  root.classList.toggle('locale-en', locale === 'en')
}

export function useLocaleState(): LocaleState {
  if (!state) {
    const stored = readStoredLocale()
    if (!LANGUAGE_SWITCH_ENABLED) {
      // Language switching is disabled: always boot in English and overwrite
      // any previously saved Persian preference so returning visitors land in
      // English too.
      if (stored && stored !== 'en' && typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
        } catch {
          // Private mode — ignore storage failures.
        }
      }
      state = { locale: ref<Locale>('en'), chosen: ref(stored !== null) }
      applyLocaleToDocument('en')
      return state
    }
    const locale: Locale = stored ?? 'en'
    state = { locale: ref<Locale>(locale), chosen: ref(stored !== null) }
    applyLocaleToDocument(locale)
  }
  return state
}

/** Pick/persist the UI language (onboarding step or Settings). */
export function setLocale(next: Locale): void {
  const s = useLocaleState()
  const target: Locale = LANGUAGE_SWITCH_ENABLED ? next : 'en'
  s.locale.value = target
  s.chosen.value = true
  applyLocaleToDocument(target)
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, target)
    } catch {
      // Private mode — applies for this session only.
    }
  }
}

export function resetLocaleState(): void {
  state = null
}
