<script setup lang="ts">
import { computed } from 'vue'
import { useSocialLinkState } from '~/stores/socialLinkState'
import { useBoxReader } from '~/stores/boxReader'
import { enabledSocialLinks } from '~/config/content/socialLinks.config'
import { useTouchMode } from '~/composables/useTouchMode'
import { useActLabel } from '~/composables/useActLabel'
import HudTag from '~/components/three/HudTag.vue'

/**
 * Laser-hover hint for the social plaques: shown while the beam rests
 * on one — tells the player a left-click (desktop) or the labelled ACT
 * button (touch) opens the link in a new tab. Shape comes from HudTag.
 */
const { hovered } = useSocialLinkState()
const { open } = useBoxReader()
const { touchOnly } = useTouchMode()
const actLabel = useActLabel()

const link = computed(() => {
  const i = hovered.value
  if (i === null || open.value !== null) return null
  return enabledSocialLinks()[i] ?? null
})
</script>

<template>
  <HudTag v-if="link" class="social-hint">
    <template #key>
      {{ touchOnly ? `Tap ${actLabel}` : 'LEFT CLICK' }}
    </template>
    {{ touchOnly ? link.label : `VISIT — ${link.label}` }}
  </HudTag>
</template>
