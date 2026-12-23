<script setup lang="ts">
import { computed } from 'vue'
import { useInteractionState } from '~/stores/interactionState'
import { interactKeyLabel } from '~/utils/three/interaction'
import { useTouchMode } from '~/composables/useTouchMode'
import { useActLabel } from '~/composables/useActLabel'
import { useI18n } from '~/composables/useI18n'
import HudTag from '~/components/three/hud/HudTag.vue'

const { paper, interactable } = useInteractionState()
const { touchOnly } = useTouchMode()
const actLabel = useActLabel()
const { t } = useI18n()

const visible = computed(
  () => (interactable.value && paper.value === 'onDesk') || paper.value === 'held'
)
const action = computed(() =>
  paper.value === 'held' ? t('prompt.putBack') : t('prompt.pickUp')
)
const label = interactKeyLabel()
</script>

<template>
  <Transition name="prompt-fade">
    <HudTag v-if="visible" class="interaction-prompt">
      <template #key>
        {{ touchOnly ? t('common.tapAction', { action: actLabel }) : t('prompt.pressKey', { key: label }) }}
      </template>
      {{ touchOnly ? t('prompt.paper') : action }}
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
