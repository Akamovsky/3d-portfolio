import { describe, it, expect, beforeEach } from 'vitest'
import { moveCommand, resetMoveCommand } from '~/utils/input/moveInput'
import * as moveInputModule from '~/utils/input/moveInput'

describe('move input command', () => {
  beforeEach(() => {
    resetMoveCommand()
  })

  it('starts with every direction and sprint released', () => {
    expect(moveCommand).toEqual({
      forward: false,
      backward: false,
      left: false,
      right: false,
      sprint: false
    })
  })

  it('is a shared mutable singleton the tick reads each frame', () => {
    moveCommand.forward = true
    moveCommand.sprint = true
    // Another importer sees the same object (module-level singleton).
    expect(moveInputModule.moveCommand).toBe(moveCommand)
    expect(moveInputModule.moveCommand.forward).toBe(true)
    expect(moveInputModule.moveCommand.sprint).toBe(true)
  })

  it('resetMoveCommand releases every flag (pointer-lock loss path)', () => {
    moveCommand.forward = true
    moveCommand.backward = true
    moveCommand.left = true
    moveCommand.right = true
    moveCommand.sprint = true
    resetMoveCommand()
    expect(moveCommand).toEqual({
      forward: false,
      backward: false,
      left: false,
      right: false,
      sprint: false
    })
  })
})
