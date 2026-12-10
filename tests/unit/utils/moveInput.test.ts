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
      sprint: false,
      axisX: 0,
      axisY: 0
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
    moveCommand.axisX = 0.7
    moveCommand.axisY = -0.4
    resetMoveCommand()
    expect(moveCommand).toEqual({
      forward: false,
      backward: false,
      left: false,
      right: false,
      sprint: false,
      axisX: 0,
      axisY: 0
    })
  })

  it('setMoveAxes writes clamped analog axes and owns sprint', () => {
    moveInputModule.setMoveAxes(0.5, -0.25, true)
    expect(moveCommand.axisX).toBe(0.5)
    expect(moveCommand.axisY).toBe(-0.25)
    expect(moveCommand.sprint).toBe(true)
    // Out-of-range and non-finite values can never poison the integrator.
    moveInputModule.setMoveAxes(2, Number.NaN, false)
    expect(moveCommand.axisX).toBe(1)
    expect(moveCommand.axisY).toBe(0)
    expect(moveCommand.sprint).toBe(false)
  })
})
