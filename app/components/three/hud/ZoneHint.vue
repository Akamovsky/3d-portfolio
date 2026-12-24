<script setup lang="ts">
import { computed } from 'vue'
import { useZoneHintState, type ZoneHintId } from '~/stores/zoneHintState'
import { useI18n } from '~/composables/useI18n'
import type { MessageKey } from '~/i18n/messages'

/**
 * Nearby-item info label: appears while the visitor is close to a content
 * group (desk sheet = About, poster wall = skills, window gallery = work
 * experience, archive crates = projects) and explains what those items are.
 */
const { zone } = useZoneHintState()
const { t } = useI18n()

const ACCENTS: Record<ZoneHintId, string> = {
  about: '#ffbe5a',
  skills: '#42b883',
  career: '#38bdf8',
  projects: '#f59f00'
}

const accent = computed(() => (zone.value ? ACCENTS[zone.value] : '#ffbe5a'))
function label(part: 'kicker' | 'title' | 'desc'): string {
  if (!zone.value) return ''
  return t(`zone.${zone.value}.${part}` as MessageKey)
}
</script>

<template>
  <Transition name="zone-fade">
    <aside
      v-if="zone"
      :key="zone"
      class="zone-hint"
      :data-zone="zone"
      :style="{ '--zone-accent': accent }"
      data-testid="zone-hint"
      role="status"
      aria-live="polite"
    >
      <span class="zone-dot" aria-hidden="true" />
      <div class="zone-text">
        <div class="zone-head">
          <strong class="zone-title">{{ label('title') }}</strong>
          <span class="zone-kicker">{{ label('kicker') }}</span>
        </div>
        <p class="zone-desc">{{ label('desc') }}</p>
      </div>
    </aside>
  </Transition>
</template>

<style scoped>
.zone-hint {
  position: fixed;
  top: calc(env(safe-area-inset-top, 0px) + 0.8rem);
  left: 50%;
  transform: translateX(-50%) perspective(900px) rotateX(2deg);
  transform-origin: 50% 0%;
  z-index: 24;
  display: flex;
  align-items: flex-start;
  gap: 0.65rem;
  max-width: min(33rem, calc(100vw - 18rem));
  padding: 0.56rem 1rem 0.6rem 0.95rem;
  border-radius: 16px;
  /* No backdrop-filter here: it forces the browser to re-blur the live WebGL
     canvas every frame, which noticeably hurt Low-quality FPS. The layered
     gradient + beveled stack carries the depth without touching the canvas. */
  background:
    radial-gradient(115% 140% at 12% 0%, rgba(255, 255, 255, 0.09), transparent 46%),
    linear-gradient(155deg, rgba(33, 42, 59, 0.94) 0%, rgba(15, 20, 30, 0.97) 55%, rgba(8, 11, 17, 0.98) 100%);
  border: 1px solid rgba(255, 221, 170, 0.22);
  box-shadow:
    inset 0 1px 0 rgba(255, 247, 232, 0.18),
    inset 0 -1px 0 rgba(0, 0, 0, 0.62),
    0 4px 0 -1px rgba(5, 7, 11, 0.88),
    0 10px 22px rgba(0, 0, 0, 0.42);
  contain: layout paint style;
  color: var(--ui-ink);
  font-family: Georgia, 'Times New Roman', serif;
  text-align: start;
  pointer-events: none;
  user-select: none;
}

.zone-hint::before {
  content: '';
  position: absolute;
  inset-inline-start: 0;
  top: 10px;
  bottom: 10px;
  width: 4px;
  border-radius: 4px;
  background: var(--zone-accent);
  box-shadow:
    0 0 12px var(--zone-accent),
    inset 0 1px 0 rgba(255, 255, 255, 0.45);
}

.zone-dot {
  flex: none;
  width: 0.5rem;
  height: 0.5rem;
  margin-top: 0.4rem;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.32);
  background: radial-gradient(circle at 35% 30%, #fff, var(--zone-accent) 55%);
  box-shadow:
    0 0 9px var(--zone-accent),
    inset 0 1px 1px rgba(255, 255, 255, 0.6);
}

.zone-text {
  display: flex;
  flex-direction: column;
  gap: 0.08rem;
  min-width: 0;
}

.zone-head {
  display: flex;
  align-items: baseline;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.zone-title {
  font-size: 0.92rem;
  font-weight: 600;
  letter-spacing: 0.01em;
  color: #fff6e6;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.5);
}

.zone-kicker {
  font-size: 0.62rem;
  font-weight: 700;
  letter-spacing: 0.13em;
  text-transform: uppercase;
  color: var(--zone-accent);
}

.zone-desc {
  margin: 0;
  font-size: 0.76rem;
  line-height: 1.5;
  color: rgba(216, 211, 200, 0.82);
}

.zone-fade-enter-active,
.zone-fade-leave-active {
  transition:
    opacity 0.22s ease,
    transform 0.22s var(--ui-ease);
}

.zone-fade-enter-from,
.zone-fade-leave-to {
  opacity: 0;
  transform: translate(-50%, -8px) perspective(900px) rotateX(4deg);
}

@media (max-width: 700px) {
  .zone-hint {
    max-width: calc(100vw - 2rem);
    padding: 0.4rem 0.75rem 0.45rem 0.65rem;
  }
  .zone-title {
    font-size: 0.84rem;
  }
  .zone-desc {
    font-size: 0.7rem;
  }
}

@media (pointer: coarse) and (max-height: 430px) {
  .zone-hint {
    top: calc(env(safe-area-inset-top, 0px) + 0.45rem);
    max-width: calc(100vw - 13.5rem);
    padding: 0.32rem 0.65rem 0.36rem 0.55rem;
    border-radius: 12px;
  }
  .zone-title {
    font-size: 0.78rem;
  }
  .zone-kicker {
    font-size: 0.56rem;
  }
  .zone-desc {
    font-size: 0.66rem;
    line-height: 1.4;
  }
  .zone-dot {
    width: 0.4rem;
    height: 0.4rem;
    margin-top: 0.34rem;
  }
}

/* Desktop: dock the info label at the bottom-left instead of the top-center
   (touch keeps it up top so it never sits under the joystick). */
@media (hover: hover) and (pointer: fine) {
  .zone-hint {
    top: auto;
    bottom: calc(env(safe-area-inset-bottom, 0px) + 0.9rem);
    left: var(--hud-edge-left);
    transform: perspective(900px) rotateY(4deg) rotateX(1deg);
    transform-origin: left bottom;
    max-width: min(23rem, calc(50vw - 6rem));
  }
  .zone-fade-enter-from,
  .zone-fade-leave-to {
    transform: translateY(8px) perspective(900px) rotateY(4deg) rotateX(3deg);
  }
}
</style>
