import { ref, type Ref } from 'vue'

export type Locale = 'en' | 'fa'

export const LOCALE_STORAGE_KEY = 'portfolio:locale'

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
    const locale: Locale = stored ?? 'en'
    state = { locale: ref<Locale>(locale), chosen: ref(stored !== null) }
    applyLocaleToDocument(locale)
  }
  return state
}

/** Pick/persist the UI language (onboarding step or Settings). */
export function setLocale(next: Locale): void {
  const s = useLocaleState()
  s.locale.value = next
  s.chosen.value = true
  applyLocaleToDocument(next)
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, next)
    } catch {
      // Private mode — applies for this session only.
    }
  }
}

export function resetLocaleState(): void {
  state = null
}
