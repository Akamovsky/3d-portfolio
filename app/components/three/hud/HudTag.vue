<script setup lang="ts">
/**
 * The ONE unified HUD prompt tag (paper / crate / social hints): same
 * shape, size and slot everywhere, so no prompt can drift visually.
 * Callers pass the key text via the `key` slot (e.g. "Press E" on
 * desktop, "Tap PICK UP" on touch) and the body via the default slot.
 * On touch it shrinks and drops to just above the bottom edge — a tip,
 * not a card in the middle of the screen.
 */
</script>

<template>
  <div class="hud-tag">
    <span v-if="$slots.key" class="hud-tag-key"><slot name="key" /></span>
    <span class="hud-tag-body"><slot /></span>
  </div>
</template>

<style scoped>
.hud-tag {
  position: fixed;
  left: 50%;
  bottom: 8%;
  transform: translateX(-50%);
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 0.5rem;
  max-width: 92vw;
  padding: 0.38rem 0.8rem;
  border-radius: 12px;
  background: var(--glass-bg);
  -webkit-backdrop-filter: blur(10px) saturate(1.25);
  backdrop-filter: blur(10px) saturate(1.25);
  border: 1px solid var(--glass-border);
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.35);
  color: #d8d3c8;
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 0.85rem;
  line-height: 1.35;
  text-align: center;
  pointer-events: none;
  user-select: none;
}

.hud-tag-key {
  font-weight: 700;
  font-size: 0.8rem;
  letter-spacing: 0.06em;
  color: #fff;
  white-space: nowrap;
}

@media (max-width: 700px) {
  .hud-tag {
    font-size: 0.78rem;
  }
  .hud-tag-key {
    font-size: 0.74rem;
  }
}

/* Touch: a small tip just above the bottom edge, squeezed between the
   joystick and the ACT cluster instead of floating mid-screen. */
@media (pointer: coarse) {
  .hud-tag {
    bottom: calc(env(safe-area-inset-bottom, 0px) + 0.9rem);
    padding: 0.26rem 0.6rem;
    font-size: 0.72rem;
    max-width: calc(100vw - 12.5rem);
  }
  .hud-tag-key {
    font-size: 0.7rem;
  }
}
</style>
