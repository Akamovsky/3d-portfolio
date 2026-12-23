import { computed } from 'vue'
import { MESSAGES, type MessageKey } from '~/i18n/messages'
import { useLocaleState } from '~/stores/localeState'

/** Reactive UI translation helper (English / فارسی + RTL flag). */
export function useI18n() {
  const { locale } = useLocaleState()

  function t(key: MessageKey, vars?: Record<string, string | number>): string {
    const dict = MESSAGES[locale.value] ?? MESSAGES.en
    let text: string = dict[key] ?? MESSAGES.en[key] ?? key
    if (vars) {
      for (const [name, value] of Object.entries(vars)) {
        text = text.replaceAll(`{${name}}`, String(value))
      }
    }
    return text
  }

  return {
    locale,
    t,
    isRtl: computed(() => locale.value === 'fa')
  }
}
