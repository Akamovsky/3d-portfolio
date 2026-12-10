<script setup lang="ts">
import { computed } from 'vue'
import { useBoxReader, useBoxHintVisible } from '~/stores/boxReader'
import { projectsConfig } from '~/config/content/projects.config'
import { useTouchMode } from '~/composables/useTouchMode'
import { useActLabel } from '~/composables/useActLabel'
import HudTag from '~/components/three/HudTag.vue'

/**
 * Laser-hover hint: shown while the beam rests on a crate — tells the
 * player a left-click (desktop) or the labelled ACT button (touch)
 * opens the crate's archive contents. Shape comes from HudTag.
 */
const { hovered } = useBoxReader()
const { open } = useBoxHintVisible()
const { touchOnly } = useTouchMode()
const actLabel = useActLabel()

const project = computed(() => {
  const i = hovered.value
  if (i === null || open.value !== null) return null
  return projectsConfig[i] ?? null
})
</script>

<template>
  <HudTag v-if="project" class="box-hint">
    <template #key>
      {{ touchOnly ? `Tap ${actLabel}` : 'LEFT CLICK' }}
    </template>
    {{ touchOnly ? project.title : `VIEW — ${project.title}` }}
  </HudTag>
</template>
