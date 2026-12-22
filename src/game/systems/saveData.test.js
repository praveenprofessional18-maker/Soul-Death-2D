import assert from 'node:assert/strict'
import test from 'node:test'
import {
  clearSave,
  LAST_CHAPTER,
  normalizeSave,
  readSave,
  SAVE_BACKUP_KEY,
  SAVE_KEY,
  SAVE_VERSION,
  writeSave,
} from './saveData.js'

class MemoryStorage {
  values = new Map()

  getItem(key) {
    return this.values.get(key) ?? null
  }

  setItem(key, value) {
    this.values.set(key, value)
  }

  removeItem(key) {
    this.values.delete(key)
  }
}

test('normalizes invalid chapter indices and checkpoint coordinates', () => {
  const save = normalizeSave({ chapter: 99, checkpoint: { x: 9000, y: -3 } })

  assert.equal(save.chapter, 0)
  assert.deepEqual(save.checkpoint, { x: 4160, y: 0 })
})

test('migrates a legacy completed chapter to the playable final chapter', () => {
  const save = normalizeSave({ chapter: LAST_CHAPTER + 1, bossCleared: true })

  assert.equal(save.chapter, LAST_CHAPTER)
  assert.equal(save.shadowBossCleared, true)
  assert.deepEqual(save.checkpoint, { x: 3400, y: 520 })
})

test('reloading chapter zero preserves loop progress and replaces the final checkpoint', () => {
  const storage = new MemoryStorage()
  const progress = { memories: ['forest-mark'], xp: 45, level: 2 }
  writeSave({ ...progress, chapter: LAST_CHAPTER, checkpoint: { x: 3400, y: 520 } }, storage)
  writeSave({ ...progress, chapter: 0, loopCount: 1 }, storage)

  const save = readSave(storage)
  assert.equal(save.chapter, 0)
  assert.deepEqual(save.checkpoint, { x: 150, y: 520 })
  assert.equal(save.loopCount, 1)
  assert.deepEqual(save.memories, progress.memories)
  assert.equal(save.xp, progress.xp)
  assert.equal(save.level, progress.level)
})

test('a fresh game starts with independent memories, abilities and checkpoint', () => {
  const storage = new MemoryStorage()
  const first = readSave(storage)
  first.memories.push('forest-mark')
  first.abilities.push('dash')
  first.checkpoint.x = 3400

  const fresh = readSave(storage)
  assert.deepEqual(fresh.memories, [])
  assert.deepEqual(fresh.abilities, [])
  assert.deepEqual(fresh.checkpoint, { x: 150, y: 520 })
})

test('reads legacy saves and upgrades the stored format', () => {
  const storage = new MemoryStorage()
  storage.setItem(SAVE_KEY, JSON.stringify({ chapter: 2, memories: ['forest-mark'] }))

  const save = readSave(storage)
  const stored = JSON.parse(storage.getItem(SAVE_KEY))

  assert.equal(save.chapter, 2)
  assert.equal(stored.version, SAVE_VERSION)
  assert.deepEqual(stored.data.memories, ['forest-mark'])
})

test('recovers a corrupt primary save from the previous valid backup', () => {
  const storage = new MemoryStorage()
  storage.setItem(SAVE_KEY, '{broken')
  storage.setItem(SAVE_BACKUP_KEY, JSON.stringify({
    version: SAVE_VERSION,
    data: { chapter: 3, xp: 45 },
  }))

  const save = readSave(storage)

  assert.equal(save.chapter, 3)
  assert.equal(save.xp, 45)
  assert.equal(JSON.parse(storage.getItem(SAVE_KEY)).version, SAVE_VERSION)
})

test('restores progress without overwriting the backup for non-object JSON saves', () => {
  const backup = JSON.stringify({ version: SAVE_VERSION, data: { chapter: 3 } })
  for (const raw of ['null', '[]', 'false', '0', '"text"']) {
    const storage = new MemoryStorage()
    storage.setItem(SAVE_KEY, raw)
    storage.setItem(SAVE_BACKUP_KEY, backup)

    assert.equal(readSave(storage).chapter, 3)
    assert.equal(JSON.parse(storage.getItem(SAVE_KEY)).data.chapter, 3)
    assert.equal(storage.getItem(SAVE_BACKUP_KEY), backup)
  }
})

test('returns backup progress even when restoring the primary save fails', () => {
  const storage = new MemoryStorage()
  const backup = JSON.stringify({ version: SAVE_VERSION, data: { chapter: 4, xp: 80 } })
  storage.setItem(SAVE_BACKUP_KEY, backup)
  const attempts = []
  storage.setItem = key => {
    attempts.push(key)
    throw new Error('quota exceeded')
  }

  const save = readSave(storage)

  assert.deepEqual(attempts, [SAVE_KEY])
  assert.equal(save.chapter, 4)
  assert.equal(save.xp, 80)
  assert.equal(storage.getItem(SAVE_BACKUP_KEY), backup)
})

test('backs up the previous valid save before writing a new one', () => {
  const storage = new MemoryStorage()
  writeSave({ chapter: 1 }, storage)
  writeSave({ chapter: 2 }, storage)

  assert.equal(JSON.parse(storage.getItem(SAVE_KEY)).data.chapter, 2)
  assert.equal(JSON.parse(storage.getItem(SAVE_BACKUP_KEY)).data.chapter, 1)
})

test('reports storage write failures and clears both save copies', () => {
  const failingStorage = {
    getItem() { return null },
    setItem() { throw new Error('quota exceeded') },
  }
  assert.throws(() => writeSave({}, failingStorage), /Could not write/)

  const storage = new MemoryStorage()
  storage.setItem(SAVE_KEY, '{}')
  storage.setItem(SAVE_BACKUP_KEY, '{}')
  clearSave(storage)
  assert.equal(storage.getItem(SAVE_KEY), null)
  assert.equal(storage.getItem(SAVE_BACKUP_KEY), null)
})
