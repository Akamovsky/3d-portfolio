<script setup lang="ts">
import { computed } from 'vue'
import HudTag from '~/components/three/hud/HudTag.vue'
import { useTvState } from '~/stores/tvState'
import { useTouchMode } from '~/composables/useTouchMode'
import { getWindowItems } from '~~/content/localized'
import { useI18n } from '~/composables/useI18n'

/**
 * TV controls while standing in front of a window.
 * Desktop: a small HudTag tip teaching ↑/↓ scroll + Enter link.
 * Touch: a compact bottom pill with tiny ↑/↓ scroll buttons and a Visit
 * link button (when the chapter has a link), taking only a small slot above
 * the bottom edge instead of requiring a drag gesture to discover.
 */
const emit = defineEmits<{
  scroll: [direction: 1 | -1]
  open: []
}>()

const { activeWindow } = useTvState()
const { touchOnly } = useTouchMode()
const { t, locale } = useI18n()

const visible = computed(() => activeWindow.value !== null)
const hasLink = computed(() => {
  const i = activeWindow.value
  return i === null ? false : Boolean(getWindowItems(locale.value)[i]?.link)
})
</script>

<template>
  <template v-if="visible">
    <div
      v-if="touchOnly"
      class="tv-touch-controls"
      data-testid="tv-touch-controls"
      :aria-label="t('hints.tvControlsAria')"
    >
      <span class="tv-touch-label">{{ t('hints.tvLabel') }}</span>
      <button
        type="button"
        class="tv-touch-btn"
        data-testid="tv-scroll-up"
        :aria-label="t('hints.tvScrollUpAria')"
        @click="emit('scroll', -1)"
      >
        ↑
      </button>
      <button
        type="button"
        class="tv-touch-btn"
        data-testid="tv-scroll-down"
        :aria-label="t('hints.tvScrollDownAria')"
        @click="emit('scroll', 1)"
      >
        ↓
      </button>
      <button
        v-if="hasLink"
        type="button"
        class="tv-touch-btn tv-touch-link"
        data-testid="tv-open-link"
        :aria-label="t('hints.tvOpenLinkAria')"
        @click="emit('open')"
      >
        {{ t('hints.tvVisit') }}
      </button>
    </div>
    <HudTag v-else class="tv-tip">
      <template #key>{{ t('hints.tvLabel') }}</template>
      {{ t('hints.tvBodyDesktop') }}
    </HudTag>
  </template>
</template>

<style scoped>
.tv-touch-controls {
  position: fixed;
  left: 50%;
  bottom: calc(env(safe-area-inset-bottom, 0px) + 0.75rem);
  transform: translateX(-50%);
  z-index: 21;
  display: flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.2rem 0.28rem 0.2rem 0.55rem;
  border-radius: 999px;
  background: var(--glass-bg);
  -webkit-backdrop-filter: blur(10px) saturate(1.25);
  backdrop-filter: blur(10px) saturate(1.25);
  border: 1px solid var(--glass-border);
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.35);
  color: #d8d3c8;
  font-family: Georgia, 'Times New Roman', serif;
  pointer-events: auto;
  user-select: none;
}

.tv-touch-label {
  font-size: 0.64rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: rgba(232, 222, 200, 0.72);
  margin-right: 0.08rem;
}

.tv-touch-btn {
  width: 1.8rem;
  height: 1.8rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border-radius: 999px;
  border: 1px solid rgba(232, 222, 200, 0.2);
  background: rgba(255, 255, 255, 0.05);
  color: #e8dec8;
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 0.86rem;
  line-height: 1;
  cursor: pointer;
  pointer-events: auto;
  touch-action: none;
}

.tv-touch-btn:active {
  transform: scale(0.94);
  background: rgba(255, 190, 90, 0.22);
  border-color: rgba(255, 190, 90, 0.75);
}

.tv-touch-link {
  width: auto;
  padding: 0 0.62rem;
  gap: 0.2rem;
  border-color: rgba(255, 190, 90, 0.65);
  background: rgba(70, 48, 18, 0.45);
  color: #ffbe5a;
  font-size: 0.7rem;
  font-weight: 600;
  letter-spacing: 0.03em;
  white-space: nowrap;
}
</style>
