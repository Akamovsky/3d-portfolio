export interface MoveCommand {
  forward: boolean
  backward: boolean
  left: boolean
  right: boolean
  /** Shift held — sprint modifier. */
  sprint: boolean
  /** Analog strafe from the touch joystick: -1 (left) .. 1 (right). Sums
   *  with the boolean keys in the movement integrator and clamps to ±1. */
  axisX: number
  /** Analog forward from the touch joystick: -1 (backward) .. 1 (forward). */
  axisY: number
}

export const moveCommand: MoveCommand = {
  forward: false,
  backward: false,
  left: false,
  right: false,
  sprint: false,
  axisX: 0,
  axisY: 0
}

export function resetMoveCommand(): void {
  moveCommand.forward = false
  moveCommand.backward = false
  moveCommand.left = false
  moveCommand.right = false
  moveCommand.sprint = false
  moveCommand.axisX = 0
  moveCommand.axisY = 0
}

/**
 * Touch joystick owns the analog axes (and sprint while the stick is held).
 * Values are clamped defensively — callers pass unit vectors, but a stray
 * NaN from a pointer computation must never poison the integrator.
 */
export function setMoveAxes(axisX: number, axisY: number, sprint: boolean): void {
  const clampAxis = (value: number): number => {
    if (!Number.isFinite(value)) return 0
    return Math.max(-1, Math.min(1, value))
  }
  moveCommand.axisX = clampAxis(axisX)
  moveCommand.axisY = clampAxis(axisY)
  moveCommand.sprint = sprint
}
