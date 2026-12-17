/**
 * Pure per-frame decisions extracted from useThreeScene.tick.
 *
 * The tick itself needs a live WebGL scene (untestable in jsdom), but
 * its BRANCHES are pure functions of player/rig state — extracting them
 * means the decision logic is unit-tested directly instead of only by
 * hand, and the tick becomes a thin wiring layer over tested helpers
 * (see tests/unit/scene/tickDecisions.test.ts). Keep every call site in
 * the tick using these helpers; do not re-inline the logic there.
 */

/** Device-swap click: plays when the room boundary disagrees with the rig. */
export function shouldPlaySwapClick(insideRoom: boolean, laserEquipped: boolean): boolean {
  return insideRoom !== laserEquipped
}

/**
 * Room-lamp cube-shadow re-bake this frame: every frame while a caster
 * (door leaf / lifting crate) moves, plus one exact bake on the frame
 * motion settles. Idle frames bake nothing.
 */
export function shadowRebakeNow(
  doorSwinging: boolean,
  cratesAnimating: boolean,
  prevDoorSwinging: boolean,
  prevCratesAnimating: boolean
): boolean {
  return (
    doorSwinging ||
    cratesAnimating ||
    (prevDoorSwinging && !doorSwinging) ||
    (prevCratesAnimating && !cratesAnimating)
  )
}

/**
 * Flashlight shadow-map re-bake this frame. The camera is the rig's parent,
 * so camera motion already covers a held sheet; the paper's own moved flag
 * (current + previous frame for the settle bake) covers the return flight,
 * when the state has already flipped to 'onDesk' but the sheet is still in
 * the air. The previous-frame door/crate flags also add their settle bake.
 */
export function flashlightShadowRebake(
  cameraMoved: boolean,
  doorSwingPrev: boolean,
  cratesPrev: boolean,
  paperMoved: boolean,
  paperMovedPrev: boolean
): boolean {
  return cameraMoved || doorSwingPrev || cratesPrev || paperMoved || paperMovedPrev
}

/** Window-gallery zone (flashlight dead inside): inclusive x bounds. */
export function isInWindowZone(
  playerX: number,
  zoneStartX: number,
  zoneEndX: number
): boolean {
  return playerX <= zoneStartX && playerX >= zoneEndX
}

/** Gallery phase fires once arrow 1 is active/on and the player reaches the bend. */
export function shouldActivateGallery(arrow1State: string, playerZ: number): boolean {
  return (arrow1State === 'on' || arrow1State === 'activating') && playerZ <= -0.4
}
