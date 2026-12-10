<script setup lang="ts">
import { computed } from 'vue'
import { useInteractionState } from '~/stores/interactionState'
import { interactKeyLabel } from '~/utils/three/interaction'
import { useTouchMode } from '~/composables/useTouchMode'
import { useActLabel } from '~/composables/useActLabel'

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
    <div v-if="visible" class="interaction-prompt">
      <span class="key">{{ touchOnly ? `Tap ${actLabel}` : `Press ${label}` }}</span>
      <span class="action">{{ touchOnly ? 'the paper' : action }}</span>
    </div>
  </Transition>
</template>

<style scoped>
.interaction-prompt {
  position: fixed;
  left: 50%;
  bottom: 8%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.55rem 1rem;
  background: rgba(8, 8, 10, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 4px;
  color: #d8d3c8;
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 0.95rem;
  letter-spacing: 0.04em;
  pointer-events: none;
  user-select: none;
  z-index: 20;
}

.key {
  font-weight: bold;
  color: #fff;
}

.action {
  opacity: 0.85;
}

/* Narrow/touch screens: never wider than the viewport, and clear of
   the joystick thumb's travel at the bottom corners. */
@media (max-width: 700px) {
  .interaction-prompt {
    max-width: 92vw;
    flex-wrap: wrap;
    justify-content: center;
    text-align: center;
    font-size: 0.85rem;
  }
}

@media (pointer: coarse) {
  .interaction-prompt {
    bottom: calc(env(safe-area-inset-bottom, 0px) + 6.5rem);
  }
}

.prompt-fade-enter-active,
.prompt-fade-leave-active {
  transition: opacity 0.18s ease;
}

.prompt-fade-enter-from,
.prompt-fade-leave-to {
  opacity: 0;
}
</style>
