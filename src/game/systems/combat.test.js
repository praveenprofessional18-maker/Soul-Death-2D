import assert from 'node:assert/strict'
import test from 'node:test'
import { attackDamage } from './combat.js'

test('light attacks scale each of the three combo hits with weapon level', () => {
  const hits = weaponLevel => [1, 2, 3].map(combo =>
    attackDamage({ combo, weaponLevel, heavy: false, combined: false }))

  assert.deepEqual(hits(1), [28, 38, 56])
  assert.deepEqual(hits(2), [32, 42, 60])
})

test('a combined finisher adds 18 damage only to light attacks', () => {
  const finisher = { combo: 3, weaponLevel: 2, combined: true }
  assert.equal(attackDamage({ ...finisher, heavy: false }), 78)
  assert.equal(attackDamage({ ...finisher, heavy: true }), 68)
})
