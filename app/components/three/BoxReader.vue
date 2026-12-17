<script setup lang="ts">
import { computed } from 'vue'
import { useBoxReader } from '~/stores/boxReader'
import { projectsConfig } from '~/config/content/projects.config'
import { useTouchMode } from '~/composables/useTouchMode'
import GlassPanel from '~/components/three/GlassPanel.vue'

/**
 * Laser-pointer crate reader: a centered GlassPanel card (project
 * accent, blurred backdrop) with the full project text, its tech stack
 * as chips, and the live link when present. Opening it releases the
 * pointer lock (see boxReader store) so links are clickable; E / click
 * (desktop) or ACT labelled CLOSE (touch) puts it back. No in-panel
 * close BUTTON: the hint pill at the foot names the closer.
 */
const { open } = useBoxReader()
const { touchOnly } = useTouchMode()

const content = computed(() => {
  if (open.value === null) return null
  return projectsConfig[open.value] ?? null
})
</script>

<template>
  <GlassPanel
    v-if="content"
    backdrop
    wide
    :accent="content.accentColor"
    aria-label="Archive crate contents"
  >
    <h2>{{ content.title }}</h2>
    <p v-for="paragraph in content.description" :key="paragraph" class="desc">
      {{ paragraph }}
    </p>

    <p class="tech-label">Stack</p>
    <div class="tech-row">
      <span v-for="tech in content.tech" :key="tech" class="tech-chip">{{ tech }}</span>
    </div>

    <div class="reader-foot">
      <p class="hint">
        {{ touchOnly ? 'Tap CLOSE to put it back' : 'Press E or click to put it back' }}
      </p>
      <a
        v-if="content.link"
        class="project-link"
        data-testid="project-link"
        :href="content.link"
        target="_blank"
        rel="noopener noreferrer"
      >
        Visit project ↗
      </a>
    </div>
  </GlassPanel>
</template>

<style scoped>
h2 {
  margin: 0 0 0.8rem;
  font-size: 1.25rem;
  font-weight: 600;
  letter-spacing: 0.1em;
  color: var(--glass-accent, #d8d3c8);
}

.desc {
  margin: 0 0 0.7rem;
  font-size: 0.98rem;
  line-height: 1.65;
}

.tech-label {
  margin: 1rem 0 0.4rem;
  font-size: 0.7rem;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: rgba(216, 211, 200, 0.6);
}

.tech-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.tech-chip {
  padding: 0.28rem 0.65rem;
  border-radius: 999px;
  border: 1px solid color-mix(in srgb, var(--glass-accent, #fff) 55%, transparent);
  background: rgba(255, 255, 255, 0.05);
  color: var(--glass-accent, #e8dec8);
  font-size: 0.78rem;
  letter-spacing: 0.05em;
}

.reader-foot {
  margin-top: 1.1rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.8rem;
  flex-wrap: wrap;
}

/* Small tip at the foot of the box — names the closer, is not a button. */
.hint {
  margin: 0;
  padding: 0.32rem 0.7rem;
  border-radius: 10px;
  font-size: 0.78rem;
  letter-spacing: 0.05em;
  color: rgba(216, 211, 200, 0.75);
}

.project-link {
  display: inline-flex;
  align-items: center;
  padding: 0.35rem 0.8rem;
  border-radius: 999px;
  border: 1px solid color-mix(in srgb, var(--glass-accent, #fff) 65%, transparent);
  color: var(--glass-accent, #e8dec8);
  font-size: 0.82rem;
  letter-spacing: 0.05em;
  text-decoration: none;
  touch-action: none;
}
</style>
