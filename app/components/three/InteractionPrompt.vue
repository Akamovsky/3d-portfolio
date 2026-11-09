<script setup lang="ts">
import { computed } from 'vue'
import { useInteractionState } from '~/stores/interactionState'
import { interactKeyLabel } from '~/utils/three/interaction'

const { paper, interactable } = useInteractionState()

const visible = computed(
  () => (interactable.value && paper.value === 'onDesk') || paper.value === 'held'
)
const action = computed(() => (paper.value === 'held' ? 'put back' : 'pick up'))
const label = interactKeyLabel()
</script>

<template>
  <Transition name="prompt-fade">
    <div v-if="visible" class="interaction-prompt">
      <span class="key">Press {{ label }}</span>
      <span class="action">{{ action }}</span>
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

.prompt-fade-enter-active,
.prompt-fade-leave-active {
  transition: opacity 0.18s ease;
}

.prompt-fade-enter-from,
.prompt-fade-leave-to {
  opacity: 0;
}
</style>
