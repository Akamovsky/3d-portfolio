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

/**
 * Low mode: the pooled window glow light only joins the fragment light loop
 * while the player is near/in the window gallery. Margins extend the lit range
 * so the light is still on during the approach and fades off before the
 * archive-room lamp turns on at the doorway (no five-light overlap).
 */
export const WINDOW_GLOW_START_MARGIN = 2.0
export const WINDOW_GLOW_END_MARGIN = 1.0

export function isWindowGlowInRange(
  playerX: number,
  zoneStartX: number,
  zoneEndX: number
): boolean {
  return (
    playerX <= zoneStartX + WINDOW_GLOW_START_MARGIN &&
    playerX >= zoneEndX - WINDOW_GLOW_END_MARGIN
  )
}

/**
 * Corridor neon/fluorescent lights are culled when their receiving sections
 * are hidden (High + Low) and, in Low additionally the moment the player is
 * inside the archive room — even while the doorway is still open — so the
 * room's fragment loop drops those corridor point lights immediately.
 */
export function shouldCullCorridorLights(
  corridorVisible: boolean,
  insideRoom: boolean,
  lowGraphics: boolean
): boolean {
  return lowGraphics ? insideRoom || !corridorVisible : !corridorVisible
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

// ---------------------------------------------------------------------------
// Nearby-item HUD zone: tells the visitor what the items around them are
// (desk sheet = About, poster wall = skills, windows = work experience,
// archive crates = projects). Pure so the proximity rules are unit-tested.
// ---------------------------------------------------------------------------

export type ZoneHintId = 'about' | 'skills' | 'career' | 'projects'

export interface ZoneHintProbe {
  playerX: number
  playerZ: number
  paperX: number
  paperZ: number
  roomXWest: number
  roomXEast: number
  windowZoneStartX: number
  windowZoneEndX: number
}

/** Within this XZ distance of the desk sheet the About zone label shows. */
export const PAPER_ZONE_RANGE = 3.2
/** Skills label starts this far down the main corridor before the poster wall. */
export const SKILLS_ZONE_Z = -4.0
/** How far before the window row the work-experience label turns on/off. */
export const WINDOW_ZONE_MARGIN_START = 2.4
export const WINDOW_ZONE_MARGIN_END = 2.0
/** Archive-room approach zone: boxes are visible/interactable from the door. */
export const ROOM_ZONE_MARGIN = 2.2

export function resolveZoneHint(
  p: ZoneHintProbe,
  interactionZone: ZoneHintId | null = null
): ZoneHintId | null {
  // Interaction wins: if the visitor is hovering/reading/using an item, its
  // label stays correct even when they interact with it from a distance.
  if (interactionZone) return interactionZone

  // Desk sheet (About) — around the paper on the desk.
  const dx = p.playerX - p.paperX
  const dz = p.playerZ - p.paperZ
  if (dx * dx + dz * dz <= PAPER_ZONE_RANGE * PAPER_ZONE_RANGE) return 'about'

  // Window gallery (work experience) — turns on well before the first window.
  if (
    p.playerX <= p.windowZoneStartX + WINDOW_ZONE_MARGIN_START &&
    p.playerX >= p.windowZoneEndX - WINDOW_ZONE_MARGIN_END
  ) {
    return 'career'
  }

  // Archive crates (projects) — from the doorway approach through the room,
  // so the label is already up when a crate is aimed at with the laser.
  if (p.playerX <= p.roomXEast + ROOM_ZONE_MARGIN) return 'projects'

  // Skills poster wall — main corridor's far end, staying on the corridor side.
  if (p.playerX >= SKILL_WALL_HINT_MIN_X && p.playerZ <= SKILLS_ZONE_Z) return 'skills'

  return null
}
