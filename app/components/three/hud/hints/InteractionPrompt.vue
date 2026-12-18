<script setup lang="ts">
import { computed } from 'vue'
import { useInteractionState } from '~/stores/interactionState'
import { interactKeyLabel } from '~/utils/three/interaction'
import { useTouchMode } from '~/composables/useTouchMode'
import { useActLabel } from '~/composables/useActLabel'
import HudTag from '~/components/three/hud/HudTag.vue'

const { paper, interactable } = useInteractionState()
const { touchOnly } = useTouchMode()
const actLabel = useActLabel()

const visible = computed(
  () => (interactable.value && paper.value === 'onDesk') || paper.value === 'held'
)
const action = computed(() => (paper.value === 'held' ? 'put back' : 'pick up'))
const label = interactKeyLabel()
</script>

<template>
  <Transition name="prompt-fade">
    <HudTag v-if="visible" class="interaction-prompt">
      <template #key>
        {{ touchOnly ? `Tap ${actLabel}` : `Press ${label}` }}
      </template>
      {{ touchOnly ? 'the paper' : action }}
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
