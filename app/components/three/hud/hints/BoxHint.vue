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
   dossier page footer/link while the visitor is reading; it tilts the other
   way from the bottom prompts, like a plaque hanging above the page. */
.hud-tag.box-open-hint {
  top: calc(env(safe-area-inset-top, 0px) + 0.85rem);
  bottom: auto;
  transform: translateX(-50%) perspective(800px) rotateX(-3deg);
  transform-origin: 50% 0%;
}

.box-link-pill {
  position: fixed;
  left: 50%;
  top: calc(env(safe-area-inset-top, 0px) + 0.75rem);
  transform: translateX(-50%) perspective(900px) rotateX(-2deg);
  transform-origin: 50% 0%;
  z-index: 21;
  display: flex;
  align-items: center;
  gap: 0.4rem;
  max-width: calc(100vw - 12.5rem);
  padding: 0.22rem 0.3rem 0.22rem 0.68rem;
  border-radius: 999px;
  background:
    radial-gradient(120% 160% at 20% 0%, rgba(255, 255, 255, 0.16), transparent 46%),
    var(--glass-bg);
  border: 1px solid rgba(255, 221, 170, 0.24);
  box-shadow:
    inset 0 1px 0 rgba(255, 247, 232, 0.2),
    inset 0 -1px 0 rgba(0, 0, 0, 0.62),
    0 4px 0 -1px rgba(5, 7, 11, 0.9),
    0 10px 20px rgba(0, 0, 0, 0.42),
    0 0 18px rgba(255, 190, 90, 0.08);
  color: var(--ui-ink);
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
  color: #ffd999;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.5);
}

.box-link-btn {
  flex: none;
  min-height: 1.92rem;
  padding: 0 0.78rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 234, 190, 0.82);
  background: linear-gradient(180deg, #ffe0a0 0%, #edb45c 52%, #b8732a 100%);
  color: #241304;
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.03em;
  text-shadow: 0 1px 0 rgba(255, 255, 255, 0.35);
  white-space: nowrap;
  cursor: pointer;
  pointer-events: auto;
  touch-action: none;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.55),
    inset 0 -2px 3px rgba(85, 45, 6, 0.32),
    0 3px 0 #6d4216,
    0 7px 14px rgba(0, 0, 0, 0.38);
  transition:
    transform 0.13s var(--ui-ease),
    box-shadow 0.13s var(--ui-ease),
    filter 0.13s ease;
}

.box-link-btn:active {
  transform: translateY(2px);
  filter: brightness(0.96);
  box-shadow:
    inset 0 2px 4px rgba(85, 45, 6, 0.42),
    0 1px 0 #6d4216,
    0 3px 8px rgba(0, 0, 0, 0.3);
}
</style>
