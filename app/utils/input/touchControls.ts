import { playerConfig } from '~/config/three/player.config'
import { rendererConfig } from '~/config/three/renderer.config'
import { clampPixelRatio } from '~/utils/three/math'

/**
 * Pure touch-input math, kept DOM-free so it is unit-testable in jsdom:
 * joystick vector shaping, touch-device detection and the landscape gate.
 * The Vue layer (TouchControls.vue) feeds raw pointer deltas in and writes
 * the shaped axes into the shared move command.
 */

interface JoystickVector {
  /** Analog strafe: -1 (left) .. 1 (right). */
  axisX: number
  /** Analog forward: -1 (backward) .. 1 (forward). */
  axisY: number
  /** Shaped magnitude 0..1 after the deadzone remap (drives walk speed). */
  magnitude: number
  /** Thumb offset in px, clamped to the stick's travel radius. */
  offsetX: number
  offsetY: number
}

const CENTERED: JoystickVector = {
  axisX: 0,
  axisY: 0,
  magnitude: 0,
  offsetX: 0,
  offsetY: 0
}

/**
 * Shape a raw joystick displacement into movement axes.
 *
 * `dx`/`dy` are finger displacement from the stick center in px (dy down
 * positive, screen-style); `maxRadius` is the thumb travel in px. The
 * magnitude is remapped past the deadzone so full tilt still reaches 1.
 * The stick alone never sprints — full tilt is full WALK speed; running
 * is the separate RUN toggle in the touch layer.
 */
export function joystickVector(dx: number, dy: number, maxRadius: number): JoystickVector {
  if (
    !Number.isFinite(dx) ||
    !Number.isFinite(dy) ||
    !Number.isFinite(maxRadius) ||
    maxRadius <= 0
  ) {
    return { ...CENTERED }
  }

  const rawLength = Math.hypot(dx, dy)
  if (rawLength === 0) return { ...CENTERED }

  const clampedLength = Math.min(rawLength, maxRadius)
  const scale = clampedLength / rawLength
  const offsetX = dx * scale
  const offsetY = dy * scale
  const rawMagnitude = clampedLength / maxRadius
  const { deadzone } = playerConfig.touch

  if (rawMagnitude < deadzone) {
    return { ...CENTERED, offsetX, offsetY }
  }

  const magnitude = Math.min(1, (rawMagnitude - deadzone) / (1 - deadzone))
  const dirX = offsetX / clampedLength
  const dirY = offsetY / clampedLength
  // Normalize -0 (from `-dirY` on an axis-aligned stick) so downstream
  // equality checks and serialization see a plain 0.
  const axisX = dirX * magnitude
  const axisY = -dirY * magnitude
  return {
    axisX: axisX === 0 ? 0 : axisX,
    axisY: axisY === 0 ? 0 : axisY,
    magnitude,
    offsetX,
    offsetY
  }
}

type MatchMediaFn = (query: string) => { matches: boolean }

/**
 * True on a phone/tablet-class touch device: coarse primary pointer AND
 * no hover. A touchscreen laptop reporting a fine primary pointer with
 * hover stays on the desktop path (pointer lock + keyboard), so touch
 * controls never replace a working mouse/keyboard setup.
 */
export function isTouchOnlyDevice(
  matchMedia: MatchMediaFn | undefined = typeof window !== 'undefined'
    ? window.matchMedia?.bind(window)
    : undefined
): boolean {
  if (!matchMedia) return false
  try {
    return (
      matchMedia('(pointer: coarse)').matches && matchMedia('(hover: none)').matches
    )
  } catch {
    return false
  }
}

/**
 * Context snapshot behind the touch ACT label. The label is derived here
 * (pure, unit-tested) so the button text and the HUD prompt text can be
 * kept word-for-word in sync: PICK UP / PUT BACK / VIEW / VISIT mirror
 * InteractionPrompt / BoxHint / SocialHint exactly. A hovered social
 * plaque with no URL yet reports NO DATA instead of VISIT.
 */
export interface TouchActionContext {
  readerOpen: boolean
  paperHeld: boolean
  paperInteractable: boolean
  /** Player stands in front of a gallery window (TV link available). */
  tvActive?: boolean
  boxHovered: boolean
  socialHovered: boolean
  /** False when the hovered social plaque has no URL (defaults to live). */
  socialAvailable?: boolean
  laserEquipped: boolean
}

/**
 * ACT button label by context (mirrors activateContext()'s priority in
 * usePlayerControls): reader open > paper held > paper in reach >
 * crate hovered > social plaque hovered > flashlight toggle > inert.
 */
export function touchActionLabel(ctx: TouchActionContext): string {
  if (ctx.readerOpen) return 'CLOSE'
  if (ctx.paperHeld) return 'PUT BACK'
  if (ctx.paperInteractable) return 'PICK UP'
  if (ctx.tvActive) return 'OPEN LINK'
  if (ctx.boxHovered) return 'VIEW'
  if (ctx.socialHovered) return ctx.socialAvailable === false ? 'NO DATA' : 'VISIT'
  if (!ctx.laserEquipped) return 'LIGHT'
  return 'ACT'
}

/**
 * Effective render pixel ratio for this device class: desktop keeps the
 * 1x cap (fill-rate), touch gets min(devicePixelRatio, touch cap) so a
 * DPR 2–3 phone panel renders at up to 2x instead of upscaling a CSS-
 * sized buffer. Applied at renderer creation and on every resize.
 */
export function resolvePixelRatio(devicePixelRatio: number, touchOnly: boolean): number {
  const cap = touchOnly ? playerConfig.touch.maxPixelRatio : rendererConfig.maxPixelRatio
  return clampPixelRatio(devicePixelRatio, cap)
}

/** Portrait gate: the walkthrough runs in landscape on touch devices. */
export function isPortraitViewport(width: number, height: number): boolean {
  return Number.isFinite(width) && Number.isFinite(height) && height > width
}
