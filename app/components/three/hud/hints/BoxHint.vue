<script setup lang="ts">
import { computed } from 'vue'
import { useBoxReader, useBoxHintVisible } from '~/stores/boxReader'
import { getProjects } from '~~/content/localized'
import { useTouchMode } from '~/composables/useTouchMode'
import { useActLabel } from '~/composables/useActLabel'
import { useI18n } from '~/composables/useI18n'
import HudTag from '~/components/three/hud/HudTag.vue'

/**
 * Laser-hover hint: shown while the beam rests on a crate — tells the
 * player a left-click (desktop) or the labelled ACT button (touch)
 * opens the crate's archive contents. Shape comes from HudTag.
 */
const { hovered } = useBoxReader()
const { open } = useBoxHintVisible()
const { touchOnly } = useTouchMode()
const actLabel = useActLabel()
const { t, locale } = useI18n()

const project = computed(() => {
  const i = hovered.value
  if (i === null || open.value !== null) return null
  return getProjects(locale.value)[i] ?? null
})
</script>

<template>
  <HudTag v-if="project" class="box-hint">
    <template #key>
      {{ touchOnly ? t('common.tapAction', { action: actLabel }) : t('common.leftClick') }}
    </template>
    {{ touchOnly ? project.title : t('hints.boxTitleView', { title: project.title }) }}
  </HudTag>
</template>
