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
  transform: translateX(-50%) perspective(900px) rotateX(2deg);
  transform-origin: 50% 100%;
  z-index: 21;
  display: flex;
  align-items: center;
  gap: 0.34rem;
  padding: 0.24rem 0.32rem 0.24rem 0.62rem;
  border-radius: 999px;
  background:
    radial-gradient(120% 160% at 20% 0%, rgba(255, 255, 255, 0.14), transparent 46%),
    var(--glass-bg);
  -webkit-backdrop-filter: blur(10px) saturate(1.25);
  backdrop-filter: blur(10px) saturate(1.25);
  border: 1px solid rgba(255, 221, 170, 0.24);
  box-shadow:
    inset 0 1px 0 rgba(255, 247, 232, 0.2),
    inset 0 -1px 0 rgba(0, 0, 0, 0.62),
    0 4px 0 -1px rgba(5, 7, 11, 0.9),
    0 10px 20px rgba(0, 0, 0, 0.42),
    0 0 18px rgba(255, 190, 90, 0.08);
  color: var(--ui-ink);
  font-family: Georgia, 'Times New Roman', serif;
  pointer-events: auto;
  user-select: none;
}

.tv-touch-label {
  font-size: 0.64rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #ffd999;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.5);
  margin-right: 0.08rem;
}

.tv-touch-btn {
  width: 1.9rem;
  height: 1.9rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border-radius: 999px;
  border: 1px solid rgba(255, 224, 175, 0.24);
  background: linear-gradient(180deg, #303b50 0%, #1b2232 58%, #111621 100%);
  color: var(--ui-ink);
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 0.86rem;
  line-height: 1;
  text-shadow: 0 1px 1px rgba(0, 0, 0, 0.55);
  cursor: pointer;
  pointer-events: auto;
  touch-action: none;
  box-shadow:
    inset 0 1px 0 rgba(255, 247, 232, 0.22),
    inset 0 -1px 0 rgba(0, 0, 0, 0.45),
    0 2px 0 #070a10,
    0 5px 10px rgba(0, 0, 0, 0.32);
  transition:
    transform 0.13s var(--ui-ease),
    box-shadow 0.13s var(--ui-ease),
    filter 0.13s ease;
}

.tv-touch-btn:active {
  transform: translateY(2px) scale(0.96);
  border-color: rgba(255, 190, 90, 0.75);
  box-shadow:
    inset 0 2px 4px rgba(0, 0, 0, 0.55),
    0 1px 0 #070a10,
    0 3px 8px rgba(0, 0, 0, 0.3);
}

.tv-touch-link {
  width: auto;
  padding: 0 0.68rem;
  gap: 0.2rem;
  border-color: rgba(255, 234, 188, 0.82);
  background: linear-gradient(180deg, #ffe0a0 0%, #edb45c 52%, #b8732a 100%);
  color: #241304;
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.03em;
  text-shadow: 0 1px 0 rgba(255, 255, 255, 0.35);
  white-space: nowrap;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.52),
    inset 0 -2px 3px rgba(85, 45, 6, 0.32),
    0 3px 0 #6d4216,
    0 6px 12px rgba(0, 0, 0, 0.36);
}

.tv-touch-link:active {
  border-color: rgba(255, 234, 188, 0.9);
  box-shadow:
    inset 0 2px 4px rgba(85, 45, 6, 0.42),
    0 1px 0 #6d4216,
    0 3px 8px rgba(0, 0, 0, 0.3);
}
</style>
