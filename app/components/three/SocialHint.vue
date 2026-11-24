<script setup lang="ts">
import { computed } from 'vue'
import { useSocialLinkState } from '~/stores/socialLinkState'
import { useBoxReader } from '~/stores/boxReader'
import { enabledSocialLinks } from '~/config/content/socialLinks.config'

/**
 * Laser-hover hint for the social plaques: shown while the beam rests on one
 * — tells the player a left-click opens the link in a new tab.
 */
const { hovered } = useSocialLinkState()
const { open } = useBoxReader()

const link = computed(() => {
  const i = hovered.value
  if (i === null || open.value !== null) return null
  return enabledSocialLinks()[i] ?? null
})
</script>

<template>
  <div v-if="link" class="social-hint">
    <span class="key">LEFT CLICK</span>
    <span class="label">VISIT — {{ link.label }}</span>
  </div>
</template>

<style scoped>
.social-hint {
  position: fixed;
  left: 50%;
  /* Same HUD slot as BoxHint / the paper's "Press E" prompt. */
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
  z-index: 21;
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
