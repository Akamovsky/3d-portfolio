<script setup lang="ts">
import { computed } from 'vue'
import HudTag from '~/components/three/hud/HudTag.vue'
import { useTvState } from '~/stores/tvState'
import { useTouchMode } from '~/composables/useTouchMode'
import { useActLabel } from '~/composables/useActLabel'

/**
 * The only TV affordance in the DOM: a small HudTag tip while the player
 * stands in front of a window, teaching the buttons that drive the
 * 3D TV itself — ↑/↓ (or vertical drag on touch) scrolls its text,
 * Enter/E (or ACT on touch, labelled OPEN LINK here) opens the link.
 */
const { activeWindow } = useTvState()
const { touchOnly } = useTouchMode()
const actLabel = useActLabel()

const visible = computed(() => activeWindow.value !== null)
const keyText = computed(() => (touchOnly.value ? `Tap ${actLabel.value}` : 'TV'))
const bodyText = computed(() =>
  touchOnly.value
    ? 'drag ↕ to scroll · tap opens the link'
    : '↑ ↓ scroll · Enter opens the link'
)
</script>

<template>
  <HudTag v-if="visible" class="tv-tip">
    <template #key>{{ keyText }}</template>
    {{ bodyText }}
  </HudTag>
</template>
