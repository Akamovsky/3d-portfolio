<script setup lang="ts">
import { computed } from 'vue'
import { useBoxReader, useBoxHintVisible } from '~/stores/boxReader'
import { getProjects } from '~~/content/localized'
import { useTouchMode } from '~/composables/useTouchMode'
import { useActLabel } from '~/composables/useActLabel'
import { useI18n } from '~/composables/useI18n'
import HudTag from '~/components/three/hud/HudTag.vue'

/**
 * Crate HUD hints around the in-world crate opening:
 * - Hover: small tag naming the hovered project and how to open it.
 * - Open (desktop): quiet tip naming the close key and Enter for the link.
 * - Open (touch): the sheet is fully in the 3D scene; a compact link pill
 *   offers the outbound project URL while the ACT button reads CLOSE.
 * The project copy itself is never rendered as a 2D panel.
 */
const emit = defineEmits<{ open: [] }>()

const { hovered } = useBoxReader()
const { open } = useBoxHintVisible()
const { touchOnly } = useTouchMode()
const actLabel = useActLabel()
const { t, locale } = useI18n()

const projects = computed(() => getProjects(locale.value))

const project = computed(() => {
  const i = hovered.value
  if (i === null || open.value !== null) return null
  return projects.value[i] ?? null
})

const openProject = computed(() => {
  const i = open.value
  if (i === null) return null
  return projects.value[i] ?? null
})

const hasLink = computed(() => Boolean(openProject.value?.link))
</script>

<template>
  <Transition name="prompt-fade">
    <HudTag v-if="project" class="box-hint">
      <template #key>
        {{ touchOnly ? t('common.tapAction', { action: actLabel }) : t('common.leftClick') }}
      </template>
      {{ touchOnly ? project.title : t('hints.boxTitleView', { title: project.title }) }}
    </HudTag>
  </Transition>

  <template v-if="openProject">
    <div
      v-if="touchOnly && hasLink"
      class="box-link-pill"
      data-testid="box-link-pill"
    >
      <span class="box-link-title">{{ openProject.title }}</span>
      <button
        type="button"
        class="box-link-btn"
        data-testid="project-link-button"
        :aria-label="t('reader.visitProjectAria')"
        @click="emit('open')"
      >
        {{ t('reader.visitProject') }}
      </button>
    </div>
    <HudTag v-else-if="!touchOnly" class="box-open-hint" data-testid="box-open-hint">
      <template #key>{{ t('hints.crateOpenKeys') }}</template>
      {{ hasLink ? t('hints.crateOpenDesktop') : t('hints.crateOpenDesktopNoLink') }}
    </HudTag>
  </template>
</template>

<style scoped>
/* Reading hint docks at the top center on desktop so it never covers the
   dossier page footer/link while the visitor is reading. */
.box-open-hint {
  top: calc(env(safe-area-inset-top, 0px) + 0.85rem);
  bottom: auto;
}

.box-link-pill {
  position: fixed;
  left: 50%;
  top: calc(env(safe-area-inset-top, 0px) + 0.75rem);
  transform: translateX(-50%);
  z-index: 21;
  display: flex;
  align-items: center;
  gap: 0.35rem;
  max-width: calc(100vw - 12.5rem);
  padding: 0.2rem 0.28rem 0.2rem 0.62rem;
  border-radius: 999px;
  background: rgba(13, 15, 19, 0.9);
  border: 1px solid var(--glass-border);
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.35);
  color: #d8d3c8;
  font-family: Georgia, 'Times New Roman', serif;
  pointer-events: auto;
  user-select: none;
}

.box-link-title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.64rem;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: rgba(232, 222, 200, 0.72);
}

.box-link-btn {
  flex: none;
  min-height: 1.85rem;
  padding: 0 0.65rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 190, 90, 0.65);
  background: rgba(70, 48, 18, 0.45);
  color: #ffbe5a;
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 0.7rem;
  font-weight: 600;
  letter-spacing: 0.03em;
  white-space: nowrap;
  cursor: pointer;
  pointer-events: auto;
  touch-action: none;
}

.box-link-btn:active {
  transform: scale(0.94);
  background: rgba(255, 190, 90, 0.22);
}
</style>
