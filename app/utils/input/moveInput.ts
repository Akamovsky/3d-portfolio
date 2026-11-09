export interface MoveCommand {
  forward: boolean
  backward: boolean
  left: boolean
  right: boolean
  /** Shift held — sprint modifier. */
  sprint: boolean
}

export const moveCommand: MoveCommand = {
  forward: false,
  backward: false,
  left: false,
  right: false,
  sprint: false
}

export function resetMoveCommand(): void {
  moveCommand.forward = false
  moveCommand.backward = false
  moveCommand.left = false
  moveCommand.right = false
  moveCommand.sprint = false
}
