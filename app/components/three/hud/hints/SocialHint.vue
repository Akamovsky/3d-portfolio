<script setup lang="ts">
import { computed } from 'vue'
import { useSocialLinkState } from '~/stores/socialLinkState'
import { useBoxReader } from '~/stores/boxReader'
import { enabledSocialLinks, socialLinkUrl } from '~~/content/social'
import { useTouchMode } from '~/composables/useTouchMode'
import { useActLabel } from '~/composables/useActLabel'
import { useI18n } from '~/composables/useI18n'
import HudTag from '~/components/three/hud/HudTag.vue'

/**
 * Laser-hover hint for the social plaques: shown while the beam rests
 * on one — tells the player a left-click (desktop) or the labelled ACT
 * button (touch) opens the link in a new tab. A plaque without a URL yet
 * keeps its hover glow but reports NO DATA (and clicking is inert).
 * Shape comes from HudTag.
 */
const { hovered } = useSocialLinkState()
const { open } = useBoxReader()
const { touchOnly } = useTouchMode()
const actLabel = useActLabel()
const { t } = useI18n()

const link = computed(() => {
  const i = hovered.value
  if (i === null || open.value !== null) return null
  return enabledSocialLinks()[i] ?? null
})

const available = computed(() => socialLinkUrl(link.value) !== null)
</script>

<template>
  <HudTag
    v-if="link"
    class="social-hint"
    :class="{ 'is-unavailable': !available }"
  >
    <template #key>
      <template v-if="available">{{ touchOnly ? t('common.tapAction', { action: actLabel }) : t('common.leftClick') }}</template>
      <template v-else>{{ t('actions.NO DATA') }}</template>
    </template>
    <template v-if="available">{{ touchOnly ? link.label : `${t('common.visit')} — ${link.label}` }}</template>
    <template v-else>{{ t('hints.socialNoLink', { label: link.label }) }}</template>
  </HudTag>
</template>

<style scoped>
.social-hint.is-unavailable {
  border-color: rgba(232, 222, 200, 0.18);
  color: rgba(216, 211, 200, 0.8);
}

.social-hint.is-unavailable :deep(.hud-tag-key) {
  color: #ffbe5a;
}
</style>
