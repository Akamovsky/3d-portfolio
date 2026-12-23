<script setup lang="ts">
import { computed } from 'vue'
import { closeBoxReader, useBoxReader } from '~/stores/boxReader'
import { getProjects } from '~~/content/localized'
import { useTouchMode } from '~/composables/useTouchMode'
import { useI18n } from '~/composables/useI18n'
import GlassPanel from '~/components/three/overlays/GlassPanel.vue'

/**
 * Laser-pointer crate reader: a centered GlassPanel card (project accent,
 * blurred backdrop) with a fixed header (title + explicit close button), a
 * scrollable body (full project text + stack chips) and a fixed footer with
 * the live project link button. Opening it releases the pointer lock (see
 * boxReader store) so links/buttons are clickable; E / ACT labelled CLOSE /
 * the ✕ button puts it back.
 */
const { open } = useBoxReader()
const { touchOnly } = useTouchMode()
const { t, locale } = useI18n()

const content = computed(() => {
  if (open.value === null) return null
  return getProjects(locale.value)[open.value] ?? null
})
</script>

<template>
  <GlassPanel
    v-if="content"
    backdrop
    wide
    class="box-reader-panel"
    :accent="content.accentColor"
    :aria-label="t('reader.aria')"
  >
    <header class="reader-head">
      <h2>{{ content.title }}</h2>
      <button
        type="button"
        class="reader-close"
        data-testid="reader-close"
        :aria-label="t('reader.closeAria')"
        :title="t('common.close')"
        @click="closeBoxReader()"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </header>

    <div class="reader-body">
      <p v-for="paragraph in content.description" :key="paragraph" class="desc">
        {{ paragraph }}
      </p>

      <p class="tech-label">{{ t('reader.stack') }}</p>
      <div class="tech-row">
        <span v-for="tech in content.tech" :key="tech" class="tech-chip">{{ tech }}</span>
      </div>
    </div>

    <footer class="reader-foot">
      <p class="hint">
        {{ touchOnly ? t('reader.hintTouch') : t('reader.hintDesktop') }}
      </p>
      <a
        v-if="content.link"
        class="project-link"
        data-testid="project-link"
        :href="content.link"
        target="_blank"
        rel="noopener noreferrer"
      >
        {{ t('reader.visitProject') }}
      </a>
    </footer>
  </GlassPanel>
</template>

<style scoped>
/* GlassPanel is a fragment component, so its root panel does not carry this
   component's scoped data attribute — target the panel class globally with
   enough specificity to override GlassPanel's sizing/padding. */
:global(.glass-panel.is-wide.box-reader-panel) {
  box-sizing: border-box;
  width: min(34rem, 94vw);
  overflow: hidden;
  max-height: min(86dvh, 34rem);
  padding: 1.1rem 1.3rem 0.9rem;
}

.reader-head {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
  margin-bottom: 0.55rem;
}

h2 {
  margin: 0;
  font-size: 1.2rem;
  font-weight: 600;
  letter-spacing: 0.1em;
  color: var(--glass-accent, #d8d3c8);
}

.reader-close {
  flex: none;
  box-sizing: border-box;
  width: 2.05rem;
  height: 2.05rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border-radius: 999px;
  border: 1px solid var(--glass-border);
  background: rgba(255, 255, 255, 0.05);
  color: #e8dec8;
  cursor: pointer;
  pointer-events: auto;
  touch-action: none;
  transition:
    background 0.12s ease,
    border-color 0.12s ease;
}

.reader-close svg {
  width: 0.95rem;
  height: 0.95rem;
  display: block;
}

.reader-close:hover {
  border-color: rgba(232, 222, 200, 0.42);
  background: rgba(255, 190, 90, 0.18);
}

.reader-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding-right: 0.3rem;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
}

.desc {
  margin: 0 0 0.7rem;
  font-size: 0.96rem;
  line-height: 1.62;
}

.tech-label {
  margin: 0.9rem 0 0.4rem;
  font-size: 0.68rem;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: rgba(216, 211, 200, 0.6);
}

.tech-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.38rem;
}

.tech-chip {
  padding: 0.26rem 0.62rem;
  border-radius: 999px;
  border: 1px solid color-mix(in srgb, var(--glass-accent, #fff) 55%, transparent);
  background: rgba(255, 255, 255, 0.05);
  color: var(--glass-accent, #e8dec8);
  font-size: 0.75rem;
  letter-spacing: 0.05em;
}

.reader-foot {
  flex: 0 0 auto;
  margin-top: 0.7rem;
  padding-top: 0.65rem;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.7rem;
  flex-wrap: wrap;
}

.hint {
  margin: 0;
  padding: 0.26rem 0.55rem;
  border-radius: 10px;
  font-size: 0.75rem;
  letter-spacing: 0.04em;
  color: rgba(216, 211, 200, 0.75);
}

.project-link {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 2.2rem;
  padding: 0.38rem 0.9rem;
  border-radius: 999px;
  border: 1px solid color-mix(in srgb, var(--glass-accent, #fff) 68%, transparent);
  background: color-mix(in srgb, var(--glass-accent, #fff) 16%, transparent);
  color: var(--glass-accent, #e8dec8);
  font-size: 0.82rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-decoration: none;
  touch-action: none;
}

/* Touch landscape phones: compact card with breathing room top/bottom
   (never taller than ~76% of the viewport), scrollable body and always
   visible close + link buttons. */
@media (pointer: coarse) {
  :global(.glass-panel.is-wide.box-reader-panel) {
    width: min(27rem, calc(100vw - 2.2rem));
    max-height: min(74dvh, 19rem);
    padding: 0.7rem 0.85rem 0.65rem;
  }
  h2 {
    font-size: 1rem;
    letter-spacing: 0.08em;
  }
  .reader-head {
    margin-bottom: 0.4rem;
  }
  .reader-close {
    width: 2rem;
    height: 2rem;
  }
  .desc {
    margin-bottom: 0.5rem;
    font-size: 0.8rem;
    line-height: 1.5;
  }
  .tech-label {
    margin: 0.55rem 0 0.3rem;
    font-size: 0.62rem;
  }
  .tech-row {
    gap: 0.3rem;
  }
  .tech-chip {
    padding: 0.18rem 0.48rem;
    font-size: 0.68rem;
  }
  .reader-foot {
    margin-top: 0.45rem;
    padding-top: 0.45rem;
    gap: 0.45rem;
  }
  .hint {
    padding: 0.2rem 0.45rem;
    font-size: 0.68rem;
  }
  .project-link {
    min-height: 2rem;
    padding: 0.32rem 0.72rem;
    font-size: 0.75rem;
  }
}

@media (pointer: coarse) and (max-height: 430px) {
  :global(.glass-panel.is-wide.box-reader-panel) {
    max-height: min(72dvh, 18rem);
  }
}
</style>
