import assert from 'node:assert/strict'
import test from 'node:test'
import { attackDamage, forEachActiveEnemy } from './combat.js'

test('removing the attacker during a counter does not skip the next enemy', () => {
  const enemies = [{ id: 'attacker', active: true }, { id: 'survivor', active: true }]
  const updated = []
  forEachActiveEnemy(enemies, enemy => {
    updated.push(enemy.id)
    if (enemy.id === 'attacker') enemies.shift()
  })
  assert.deepEqual(updated, ['attacker', 'survivor'])
})

test('an enemy defeated by a counter before its turn cannot act', () => {
  const attacker = { active: true }
  const nearby = { active: true }
  const updated = []
  forEachActiveEnemy([attacker, nearby], enemy => {
    updated.push(enemy)
    if (enemy === attacker) nearby.active = false
  })
  assert.deepEqual(updated, [attacker])
})

test('enemies spawned during an update first act on the next update', () => {
  const enemies = [{ id: 'summoner', active: true }]
  const updated = []
  forEachActiveEnemy(enemies, enemy => {
    updated.push(enemy.id)
    if (enemy.id === 'summoner') enemies.push({ id: 'reinforcement', active: true })
  })
  assert.deepEqual(updated, ['summoner'])

  updated.length = 0
  forEachActiveEnemy(enemies, enemy => updated.push(enemy.id))
  assert.deepEqual(updated, ['summoner', 'reinforcement'])
})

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
