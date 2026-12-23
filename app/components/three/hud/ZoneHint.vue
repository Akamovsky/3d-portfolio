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
  transform: translateX(-50%);
  z-index: 24;
  display: flex;
  align-items: flex-start;
  gap: 0.6rem;
  max-width: min(33rem, calc(100vw - 18rem));
  padding: 0.5rem 0.95rem 0.55rem 0.85rem;
  border-radius: 14px;
  /* No backdrop-filter here: it forces the browser to re-blur the live WebGL
     canvas every frame, which noticeably hurt Low-quality FPS. A simple dark
     translucent plate reads the same over the dark corridors and is free. */
  background: rgba(13, 15, 19, 0.88);
  border: 1px solid var(--glass-border);
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.35);
  contain: layout paint style;
  color: #e8dec8;
  font-family: Georgia, 'Times New Roman', serif;
  text-align: start;
  pointer-events: none;
  user-select: none;
}

.zone-hint::before {
  content: '';
  position: absolute;
  inset-inline-start: 0;
  top: 12px;
  bottom: 12px;
  width: 3px;
  border-radius: 3px;
  background: var(--zone-accent);
  box-shadow: 0 0 10px var(--zone-accent);
}

.zone-dot {
  flex: none;
  width: 0.48rem;
  height: 0.48rem;
  margin-top: 0.42rem;
  border-radius: 50%;
  background: var(--zone-accent);
  box-shadow: 0 0 8px var(--zone-accent);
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
  color: #fff;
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
    transform 0.22s ease;
}

.zone-fade-enter-from,
.zone-fade-leave-to {
  opacity: 0;
  transform: translate(-50%, -8px);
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
    transform: none;
    max-width: min(23rem, calc(50vw - 6rem));
  }
  .zone-fade-enter-from,
  .zone-fade-leave-to {
    transform: translateY(8px);
  }
}
</style>
