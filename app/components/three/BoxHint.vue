<script setup lang="ts">
import { computed } from 'vue'
import { useBoxReader, useBoxHintVisible } from '~/stores/boxReader'
import { projectsConfig } from '~/config/content/projects.config'

/**
 * Laser-hover hint: shown while the beam rests on a crate — tells the
 * player a left-click opens the crate's archive contents.
 */
const { hovered } = useBoxReader()
const { open } = useBoxHintVisible()

const project = computed(() => {
  const i = hovered.value
  if (i === null || open.value !== null) return null
  return projectsConfig[i] ?? null
})
</script>

<template>
  <div v-if="project" class="box-hint">
    <span class="key">LEFT CLICK</span>
    <span class="label">VIEW — {{ project.title }}</span>
  </div>
</template>

<style scoped>
.box-hint {
  position: fixed;
  left: 50%;
  /* Same vertical slot as the paper's "Press E" prompt (InteractionPrompt
     uses bottom: 8%) — the two hints read as one consistent HUD line. */
  bottom: 8%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.4rem 0.9rem;
  background: rgba(12, 11, 9, 0.85);
  border: 1px solid rgba(201, 196, 184, 0.35);
  border-radius: 3px;
  pointer-events: none;
  font-family: Georgia, serif;
}

.key {
  font-size: 0.72rem;
  letter-spacing: 0.14em;
  color: #efe9da;
  border: 1px solid rgba(239, 233, 218, 0.5);
  border-radius: 2px;
  padding: 0.1rem 0.4rem;
}

.label {
  font-size: 0.88rem;
  letter-spacing: 0.08em;
  color: #d8d2c4;
}
</style>
