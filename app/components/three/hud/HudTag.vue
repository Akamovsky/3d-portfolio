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
/* Floating glass prompt slab: extruded lower edge + specular top bevel,
   tilted a few degrees toward the viewer like a HUD plate in the scene. */
.hud-tag {
  position: fixed;
  left: 50%;
  bottom: 8%;
  transform: translateX(-50%) perspective(800px) rotateX(3deg);
  transform-origin: 50% 100%;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 0.5rem;
  max-width: 92vw;
  padding: 0.42rem 0.85rem;
  border-radius: 14px;
  background: var(--glass-bg);
  -webkit-backdrop-filter: blur(10px) saturate(1.25);
  backdrop-filter: blur(10px) saturate(1.25);
  border: 1px solid rgba(255, 221, 170, 0.22);
  box-shadow:
    inset 0 1px 0 rgba(255, 247, 232, 0.2),
    inset 0 -1px 0 rgba(0, 0, 0, 0.62),
    0 4px 0 -1px rgba(5, 7, 11, 0.9),
    0 10px 20px rgba(0, 0, 0, 0.42),
    0 0 18px rgba(255, 190, 90, 0.06);
  color: var(--ui-ink);
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 0.85rem;
  line-height: 1.35;
  text-align: center;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.42);
  pointer-events: none;
  user-select: none;
}

.hud-tag-key {
  display: inline-flex;
  align-items: center;
  padding: 0.16rem 0.52rem;
  border-radius: 8px;
  border: 1px solid rgba(255, 205, 135, 0.42);
  background: linear-gradient(180deg, rgba(255, 214, 150, 0.24), rgba(120, 78, 28, 0.3));
  box-shadow:
    inset 0 1px 0 rgba(255, 247, 228, 0.28),
    0 2px 0 rgba(6, 8, 12, 0.62),
    0 0 12px rgba(255, 190, 90, 0.12);
  font-weight: 700;
  font-size: 0.78rem;
  letter-spacing: 0.07em;
  color: #ffe4b0;
  text-shadow: 0 1px 1px rgba(0, 0, 0, 0.5);
  white-space: nowrap;
  unicode-bidi: plaintext;
}

.hud-tag-body {
  text-align: start;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.45);
  /* Isolate mixed Persian/Latin tokens (E, Enter, arrows, URLs) so RTL copy
     never reorders the key or link words visually. */
  unicode-bidi: plaintext;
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
    padding: 0.28rem 0.65rem;
    transform: translateX(-50%) perspective(700px) rotateX(1.5deg);
    font-size: 0.72rem;
    max-width: calc(100vw - 12.5rem);
    box-shadow:
      inset 0 1px 0 rgba(255, 247, 232, 0.18),
      inset 0 -1px 0 rgba(0, 0, 0, 0.58),
      0 3px 0 -1px rgba(5, 7, 11, 0.9),
      0 7px 14px rgba(0, 0, 0, 0.4);
  }
  .hud-tag-key {
    padding: 0.1rem 0.42rem;
    font-size: 0.68rem;
    border-radius: 7px;
  }
}
</style>
