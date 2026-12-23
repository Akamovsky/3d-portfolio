<script setup lang="ts">
import { useInteractionState } from '~/stores/interactionState'
import { useI18n } from '~/composables/useI18n'
import HudTag from '~/components/three/hud/HudTag.vue'

/**
 * Early-flow nudge at the skills wall: if the visitor walked past the desk
 * without picking up the paper, remind them to pick it up first. Visible
 * only in front of the tech-stack wall and only until the first pickup.
 */
const { paperFirstHint } = useInteractionState()
const { t } = useI18n()
</script>

<template>
  <Transition name="prompt-fade">
    <HudTag v-if="paperFirstHint" class="paper-first-hint" data-testid="paper-first-hint">
      <template #key>{{ t('hints.paperFirstKey') }}</template>
      {{ t('hints.paperFirstBody') }}
    </HudTag>
  </Transition>
</template>

<style scoped>
.prompt-fade-enter-active,
.prompt-fade-leave-active {
  transition: opacity 0.18s ease;
}

.prompt-fade-enter-from,
.prompt-fade-leave-to {
  opacity: 0;
}
</style>
