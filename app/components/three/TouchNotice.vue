<script setup lang="ts">
import { ref, onMounted } from 'vue'

/**
 * Mobile / no-pointer gate.
 *
 * The experience is pointer-lock + WASD: there are no touch controls, so on a
 * phone the canvas is a full-screen image you cannot move in. Rather than ship
 * that as "broken", this shows an honest notice and lets the visitor continue
 * anyway (drag-to-look works, movement does not).
 */
const isTouchOnly = ref(false)
const dismissed = ref(false)

onMounted(() => {
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false
  const noHover = window.matchMedia?.('(hover: none)').matches ?? false
  isTouchOnly.value = coarse && noHover
})
</script>

<template>
  <Transition name="notice-fade">
    <div v-if="isTouchOnly && !dismissed" class="touch-notice">
      <div class="card">
        <h1>Best on a desktop</h1>
        <p>
          This is a walkable 3D room driven by keyboard and mouse. On a phone or
          tablet there is no way to move around yet.
        </p>
        <p class="hint">
          Open it on a computer for the full experience, or continue to look
          around from where you start.
        </p>
        <button type="button" @click="dismissed = true">Continue anyway</button>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.touch-notice {
  position: fixed;
  inset: 0;
  z-index: 40;
  display: grid;
  place-items: center;
  padding: 1.5rem;
  background: rgba(11, 13, 18, 0.94);
}

.card {
  max-width: 26rem;
  text-align: center;
  font-family: Georgia, 'Times New Roman', serif;
  color: #d8d3c8;
}

.card h1 {
  margin: 0 0 0.75rem;
  font-size: 1.2rem;
  font-weight: normal;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #fff;
}

.card p {
  margin: 0 0 0.75rem;
  font-size: 0.92rem;
  line-height: 1.6;
}

.card .hint {
  opacity: 0.6;
  font-size: 0.82rem;
}

.card button {
  margin-top: 0.5rem;
  padding: 0.5rem 1.1rem;
  background: transparent;
  border: 1px solid rgba(255, 255, 255, 0.25);
  border-radius: 3px;
  color: #d8d3c8;
  font-family: inherit;
  font-size: 0.85rem;
  letter-spacing: 0.04em;
  cursor: pointer;
}

.card button:hover {
  border-color: rgba(255, 255, 255, 0.5);
  color: #fff;
}

.notice-fade-leave-active {
  transition: opacity 0.3s ease;
}

.notice-fade-leave-to {
  opacity: 0;
}
</style>
