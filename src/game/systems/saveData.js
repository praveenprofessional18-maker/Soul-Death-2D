export const SAVE_KEY = 'mystery-loop-save'
export const SAVE_BACKUP_KEY = `${SAVE_KEY}-backup`
export const SAVE_VERSION = 1
export const LAST_CHAPTER = 5

const DEFAULT_CHECKPOINT = { x: 150, y: 520 }

export function createDefaultSave() {
  return {
    chapter: 0,
    loopCount: 0,
    memories: [],
    xp: 0,
    level: 1,
    abilities: [],
    weaponLevel: 0,
    bossCleared: false,
    stoneBossCleared: false,
    shadowBossCleared: false,
    powersAwakened: false,
    difficulty: 'NORMAL',
    checkpoint: { ...DEFAULT_CHECKPOINT },
  }
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function boundedInteger(value, fallback, minimum, maximum = Number.MAX_SAFE_INTEGER) {
  if (!Number.isFinite(value)) return fallback
  return Math.min(maximum, Math.max(minimum, Math.floor(value)))
}

function uniqueStrings(value) {
  return Array.isArray(value)
    ? [...new Set(value.filter(item => typeof item === 'string'))]
    : []
}

export function normalizeSave(value) {
  const isEnvelope = isRecord(value) && value.version === SAVE_VERSION && isRecord(value.data)
  const data = isEnvelope ? value.data : isRecord(value) ? value : {}
  const legacyFinalChapter = !isEnvelope && data.chapter === LAST_CHAPTER + 1
  const chapter = legacyFinalChapter
    ? LAST_CHAPTER
    : Number.isInteger(data.chapter) && data.chapter >= 0 && data.chapter <= LAST_CHAPTER
      ? data.chapter
      : 0
  const fallbackCheckpoint = legacyFinalChapter
    ? { x: 3400, y: 520 }
    : DEFAULT_CHECKPOINT
  const checkpoint = isRecord(data.checkpoint) ? data.checkpoint : fallbackCheckpoint
  const shadowBossCleared = Boolean(data.shadowBossCleared || (legacyFinalChapter && data.bossCleared))

  return {
    chapter,
    loopCount: boundedInteger(data.loopCount, 0, 0),
    memories: uniqueStrings(data.memories),
    xp: boundedInteger(data.xp, 0, 0),
    level: boundedInteger(data.level, 1, 1),
    abilities: uniqueStrings(data.abilities),
    weaponLevel: boundedInteger(data.weaponLevel, 0, 0),
    bossCleared: Boolean(data.bossCleared || shadowBossCleared),
    stoneBossCleared: Boolean(data.stoneBossCleared),
    shadowBossCleared,
    powersAwakened: Boolean(data.powersAwakened),
    difficulty: data.difficulty === 'HARD' ? 'HARD' : 'NORMAL',
    checkpoint: {
      x: Number.isFinite(checkpoint.x)
        ? Math.min(4160, Math.max(0, checkpoint.x))
        : fallbackCheckpoint.x,
      y: Number.isFinite(checkpoint.y)
        ? Math.min(680, Math.max(0, checkpoint.y))
        : fallbackCheckpoint.y,
    },
  }
}

function decodeSave(raw) {
  const value = JSON.parse(raw)
  if (!isRecord(value)) throw new Error('Expected a save object.')
  if (value.version !== undefined) {
    if (value.version !== SAVE_VERSION || !isRecord(value.data)) {
      throw new Error(`Unsupported save version: ${value.version}`)
    }
    return { save: normalizeSave(value), needsMigration: false }
  }
  return { save: normalizeSave(value), needsMigration: true }
}

function getBrowserStorage() {
  try {
    return globalThis.localStorage
  } catch (error) {
    console.warn('SOUL DEATH local storage is unavailable.', error)
    return null
  }
}

export function readSave(storage = getBrowserStorage()) {
  if (!storage) return createDefaultSave()

  for (const key of [SAVE_KEY, SAVE_BACKUP_KEY]) {
    let raw
    try {
      raw = storage.getItem(key)
    } catch (error) {
      console.warn('Could not read the SOUL DEATH save.', error)
      return createDefaultSave()
    }
    if (raw === null) continue

    try {
      const { save, needsMigration } = decodeSave(raw)
      if (needsMigration || key === SAVE_BACKUP_KEY) {
        try {
          writeSave(save, storage)
        } catch (error) {
          console.warn('Could not restore the SOUL DEATH save.', error)
        }
      }
      return save
    } catch (error) {
      console.warn(`Could not decode the SOUL DEATH save at ${key}.`, error)
    }
  }

  return createDefaultSave()
}

export function writeSave(value, storage = getBrowserStorage()) {
  if (!storage) throw new Error('Local storage is unavailable; progress was not saved.')

  const save = normalizeSave(value)
  const serialized = JSON.stringify({ version: SAVE_VERSION, data: save })
  let previous

  try {
    previous = storage.getItem(SAVE_KEY)
    if (previous !== null) {
      decodeSave(previous)
      storage.setItem(SAVE_BACKUP_KEY, previous)
    }
  } catch (error) {
    console.warn('Could not create a SOUL DEATH save backup.', error)
  }

  try {
    storage.setItem(SAVE_KEY, serialized)
  } catch (error) {
    throw new Error('Could not write the SOUL DEATH save.', { cause: error })
  }

  return save
}

export function clearSave(storage = getBrowserStorage()) {
  if (!storage) throw new Error('Local storage is unavailable; the save was not cleared.')

  try {
    storage.removeItem(SAVE_KEY)
    storage.removeItem(SAVE_BACKUP_KEY)
  } catch (error) {
    throw new Error('Could not clear the SOUL DEATH save.', { cause: error })
  }
}
