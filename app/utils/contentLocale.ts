import { useLocaleState } from '~/stores/localeState'
import type { ContentLocale } from '~~/content/localized'

/**
 * Locale currently active for in-world content (paper, windows/TV, crate
 * labels, posters). Settings reloads the page on language change, so the
 * scene builders read the persisted choice during construction.
 */
export function activeContentLocale(): ContentLocale {
  return useLocaleState().locale.value
}
