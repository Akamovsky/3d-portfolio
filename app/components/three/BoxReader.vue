<script setup lang="ts">
import { computed } from 'vue'
import { useBoxReader } from '~/stores/boxReader'
import { projectsConfig } from '~/config/content/projects.config'
import { useTouchMode } from '~/composables/useTouchMode'

/**
 * Laser-pointer crate reader panel: opens when the player clicks a targeted
 * crate, showing the archive contents. Pointer lock is KEPT while open —
 * E or another click (desktop) / the ACT button labelled CLOSE (touch)
 * closes the panel. There is deliberately NO in-panel button on any
 * platform: while pointer-locked it was unreachable on desktop, and on
 * touch it duplicated ACT — one closer per platform, named by the hint.
 */
const { open } = useBoxReader()
const { touchOnly } = useTouchMode()

const content = computed(() => {
  if (open.value === null) return null
  return projectsConfig[open.value] ?? null
})
</script>

<template>
  <div v-if="content" class="box-reader">
    <article
      class="panel"
      :style="{ '--accent': content.accentColor }"
      role="dialog"
      aria-label="Archive crate contents"
    >
      <h2>{{ content.title }}</h2>
      <ul>
        <li v-for="line in content.lines" :key="line">{{ line }}</li>
      </ul>
      <p class="hint">
        {{ touchOnly ? 'Tap CLOSE to put it back' : 'Press E or click to put it back' }}
      </p>
    </article>
  </div>
</template>

<style scoped>
.box-reader {
  position: fixed;
  inset: 0;
  /* Above the touch layer (z-15/16) so the close button stays tappable
     on mobile; still below the loading/error overlay (z-50). */
  z-index: 25;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  padding-bottom: 6vh;
  pointer-events: none;
}

.panel {
  pointer-events: auto;
  width: min(30rem, 92vw);
  max-height: calc(100dvh - 2rem);
  overflow-y: auto;
  background: rgba(14, 13, 11, 0.92);
  border: 1px solid color-mix(in srgb, var(--accent) 55%, #1a1916);
  border-top: 3px solid var(--accent);
  border-radius: 4px;
  padding: 1.1rem 1.4rem 1rem;
  color: #d8d2c4;
  font-family: Georgia, serif;
}

h2 {
  margin: 0 0 0.55rem;
  font-size: 1.02rem;
  letter-spacing: 0.12em;
  color: var(--accent);
  font-weight: 600;
}

ul {
  margin: 0;
  padding: 0 0 0.4rem;
  list-style: none;
}

li {
  font-size: 0.94rem;
  line-height: 1.55;
}

.hint {
  margin: 0.35rem 0 0;
  padding: 0.45rem 0.8rem;
  background: #1a1916;
  color: #c9c4b8;
  border: 1px solid #34302a;
  border-radius: 3px;
  font-size: 0.86rem;
  letter-spacing: 0.08em;
  text-align: center;
}

/* Touch: center the panel (the bottom slot collides with the joystick /
   ACT cluster in landscape) and keep a comfortable tap target. */
@media (pointer: coarse) {
  .box-reader {
    align-items: center;
    padding: 1rem;
    /* Keep the panel clear of the ACT button (bottom-right): ACT is the
       only closer on touch and must stay tappable while the reader is open. */
    padding-right: calc(env(safe-area-inset-right, 0px) + 6.5rem);
    padding-left: calc(env(safe-area-inset-left, 0px) + 1rem);
    padding-bottom: calc(env(safe-area-inset-bottom, 0px) + 1rem);
  }
  .panel {
    max-height: 80dvh;
  }
  .hint {
    padding: 0.7rem 0.8rem;
  }
}
</style>
