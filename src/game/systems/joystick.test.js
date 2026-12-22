import assert from 'node:assert/strict'
import test from 'node:test'
import { joystickState } from './joystick.js'

test('both edges of the horizontal dead zone are neutral', () => {
  for (const x of [-10, 0, 10]) {
    assert.deepEqual(joystickState(x, 0), { x, y: 0, left: false, right: false })
  }
  assert.deepEqual(joystickState(-11, 0), { x: -11, y: 0, left: true, right: false })
  assert.deepEqual(joystickState(11, 0), { x: 11, y: 0, left: false, right: true })
})

test('movement uses the horizontal offset after limiting diagonal drags to radius 30', () => {
  const steep = joystickState(14, -48)
  assert.ok(Math.abs(steep.x - 8.4) < 1e-10)
  assert.ok(Math.abs(steep.y + 28.8) < 1e-10)
  assert.equal(steep.left, false)
  assert.equal(steep.right, false)
  assert.deepEqual(joystickState(-60, 80), { x: -18, y: 24, left: true, right: false })
})
