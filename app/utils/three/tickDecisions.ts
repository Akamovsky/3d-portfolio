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
 * Room-lamp cube-shadow re-bake: ONLY one exact bake on the frame a caster
 * (door leaf / lifting crate) finishes moving. A cube shadow is six depth
 * passes; re-baking while the door slides was the automatic-door FPS drop on
 * every device. One bake at open/closed/settled keeps light containment and
 * the open-door light spill correct without per-frame cost.
 */
export function shadowRebakeNow(
  doorSwinging: boolean,
  cratesAnimating: boolean,
  prevDoorSwinging: boolean,
  prevCratesAnimating: boolean
): boolean {
  return (
    !doorSwinging &&
    !cratesAnimating &&
    (prevDoorSwinging || prevCratesAnimating)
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

/** Near the tech-stack poster wall (main corridor's far north end, z = -9.33). */
export const SKILL_WALL_HINT_Z = -5.5
/** Main-corridor side of the hall2 opening (x = -2): hint stays off in hall2. */
export const SKILL_WALL_HINT_MIN_X = -1.9

/**
 * "Paper first" hint: the visitor reached the skills wall without ever having
 * picked up the sheet on the desk. Hidden after the first pickup (including
 * after the sheet is returned — arrow 1 is already lit by then) and once the
 * player steps off into the window-gallery branch (x < -1.9).
 */
export function shouldShowPaperFirstHint(
  playerX: number,
  playerZ: number,
  paperEverPicked: boolean
): boolean {
  return (
    !paperEverPicked &&
    playerZ <= SKILL_WALL_HINT_Z &&
    playerX >= SKILL_WALL_HINT_MIN_X
  )
}
