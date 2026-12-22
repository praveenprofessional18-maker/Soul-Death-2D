import { useEffect, useRef, useState } from 'react'
import { createGame } from './game/createGame'
import { clearSave, readSave, writeSave } from './game/systems/saveData'
import './App.css'

const QUALITY_KEY = 'mystery-loop-quality'

function readQuality() {
  try {
    return localStorage.getItem(QUALITY_KEY) === 'LOW' ? 'LOW' : 'HIGH'
  } catch {
    return 'HIGH'
  }
}

const chapters = [
  ['01', 'THE BEGINNING', 'Learn movement and combat'],
  ['02', 'HAUNTED FOREST', 'Explore and defeat shadows'],
  ['03', 'LOST DUNGEON', 'Solve the dungeon path'],
  ['04', 'FORGOTTEN KINGDOM', 'Stand with your companion'],
  ['05', 'SHADOW CASTLE', 'Defeat the Red Striker'],
  ['06', 'SOUL DEATH', 'Break the Blue Sentinel'],
]

function OpeningCinematic({ onSkip, closing, muted, onToggleMuted }) {
  const particles = Array.from({ length: 28 }, (_, index) => ({
    left: `${(index * 37 + 11) % 100}%`,
    top: `${(index * 61 + 17) % 100}%`,
    delay: `${(index % 9) * -0.7}s`,
    duration: `${5 + (index % 7)}s`,
  }))

  return (
    <section className={`opening-cinematic${closing ? ' is-closing' : ''}`} aria-label="SOUL DEATH opening">
      <div className="opening-art" aria-hidden="true">
        <div className="opening-smoke smoke-one" />
        <div className="opening-smoke smoke-two" />
        <div className="opening-smoke smoke-three" />
        <svg className="opening-entity" viewBox="0 0 1000 750" preserveAspectRatio="xMidYMid slice">
          <defs>
            <radialGradient id="entity-shadow">
              <stop offset="0" stopColor="#282123" />
              <stop offset=".62" stopColor="#100e11" />
              <stop offset="1" stopColor="#050507" />
            </radialGradient>
            <filter id="eye-glow" x="-150%" y="-150%" width="400%" height="400%">
              <feGaussianBlur stdDeviation="9" result="blur" />
              <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
          </defs>
          <g className="opening-arms">
            <g className="opening-arm arm-left-high">
              <path d="M470 330 C370 278 305 219 235 167 C190 133 155 108 112 102 C144 131 149 161 124 181 C168 172 210 197 251 227 C322 281 380 333 452 376Z" />
              <path d="M133 120 91 79 101 132 72 112 91 160 127 151Z" />
            </g>
            <g className="opening-arm arm-right-high">
              <path d="M528 330 C630 278 695 219 765 167 C810 133 845 108 888 102 C856 131 851 161 876 181 C832 172 790 197 749 227 C678 281 620 333 548 376Z" />
              <path d="M867 120 909 79 899 132 928 112 909 160 873 151Z" />
            </g>
            <g className="opening-arm arm-left-low">
              <path d="M454 389 C355 383 276 351 204 319 C155 297 108 284 72 301 C112 302 133 326 130 350 C160 322 203 338 245 356 C318 390 381 423 468 435Z" />
              <path d="M84 302 48 271 55 317 26 298 48 344 84 332Z" />
            </g>
            <g className="opening-arm arm-right-low">
              <path d="M546 389 C645 383 724 351 796 319 C845 297 892 284 928 301 C888 302 867 326 870 350 C840 322 797 338 755 356 C682 390 619 423 532 435Z" />
              <path d="M916 302 952 271 945 317 974 298 952 344 916 332Z" />
            </g>
            <g className="opening-arm arm-left-bottom">
              <path d="M466 423 C376 458 326 510 278 560 C239 599 194 625 149 617 C184 605 196 579 183 554 C223 571 261 537 298 499 C347 449 395 410 469 395Z" />
              <path d="M165 608 124 649 132 594 102 621 119 568 158 582Z" />
            </g>
            <g className="opening-arm arm-right-bottom">
              <path d="M534 423 C624 458 674 510 722 560 C761 599 806 625 851 617 C816 605 804 579 817 554 C777 571 739 537 702 499 C653 449 605 410 531 395Z" />
              <path d="M835 608 876 649 868 594 898 621 881 568 842 582Z" />
            </g>
          </g>
          <path className="opening-body" d="M500 240 C424 238 397 310 405 384 C411 441 442 486 500 513 C558 486 589 441 595 384 C603 310 576 238 500 240Z" fill="url(#entity-shadow)" />
          <path className="opening-robe" d="M425 456 360 646 500 592 640 646 575 456Z" />
          <g className="opening-eyes">
            <ellipse className="white-eye eye-one" cx="255" cy="177" rx="14" ry="22" />
            <ellipse className="white-eye eye-two" cx="744" cy="177" rx="14" ry="22" />
            <ellipse className="white-eye eye-three" cx="107" cy="305" rx="14" ry="21" />
            <ellipse className="white-eye eye-four" cx="893" cy="305" rx="14" ry="21" />
            <ellipse className="white-eye eye-five" cx="337" cy="312" rx="11" ry="18" />
            <ellipse className="white-eye eye-six" cx="663" cy="312" rx="11" ry="18" />
            <path className="red-eye" d="M471 356 Q500 331 529 356 Q500 381 471 356Z" />
            <circle className="red-eye-core" cx="500" cy="356" r="8" />
          </g>
        </svg>
        <div className="opening-particles">
          {particles.map((particle, index) => <i key={index} style={{ left: particle.left, top: particle.top, animationDelay: particle.delay, animationDuration: particle.duration }} />)}
        </div>
        <div className="opening-vignette" />
      </div>
      <div className="opening-title">
        <p>THE NIGHT REMEMBERS</p>
        <h1>SOUL <em>DEATH</em></h1>
      </div>
      <div className="opening-actions">
        <button type="button" onClick={onToggleMuted}>{muted ? 'GAME AUDIO OFF' : 'GAME AUDIO ON'}</button>
        <button type="button" className="skip-intro" onClick={onSkip}>SKIP INTRO <span>↗</span></button>
      </div>
    </section>
  )
}

export default function App() {
  const host = useRef(null)
  const gameRef = useRef(null)
  const [screen, setScreen] = useState('menu')
  const [activeChapter, setActiveChapter] = useState(0)
  const [menuOpen, setMenuOpen] = useState(false)
  const [muted, setMuted] = useState(false)
  const [introVisible, setIntroVisible] = useState(true)
  const [introClosing, setIntroClosing] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const settingsTrigger = useRef(null)

  function closeSettings() {
    setSettingsOpen(false)
    settingsTrigger.current?.focus()
  }

  function handleSettingsKeyDown(event) {
    if (event.key === 'Escape') {
      closeSettings()
      return
    }
    if (event.key !== 'Tab') return

    const buttons = event.currentTarget.querySelectorAll('button:enabled')
    const first = buttons[0]
    const last = buttons[buttons.length - 1]
    if (event.target === (event.shiftKey ? first : last)) {
      event.preventDefault()
      const next = event.shiftKey ? last : first
      next.focus()
    }
  }
  const [ending, setEnding] = useState('falseEscape')
  const [difficulty, setDifficulty] = useState(() => readSave().difficulty || 'NORMAL')
  const [quality, setQuality] = useState(readQuality)
  const [qualityUnsaved, setQualityUnsaved] = useState(false)

  useEffect(() => {
    if (screen === 'game' && host.current && !gameRef.current) {
      gameRef.current = createGame(host.current, {
        chapter: activeChapter,
        muted,
        difficulty,
        quality,
        onChapter: setActiveChapter,
        onPause: () => {
          gameRef.current?.scene.pause('Loop')
          setMenuOpen(true)
        },
        onGameEnd: (result = 'trueEscape') => {
          const game = gameRef.current
          gameRef.current = null
          game?.destroy(true)
          setEnding(result)
          setScreen('ending')
        },
      })
    } else if (screen === 'game' && gameRef.current) {
      const scene = gameRef.current.scene.getScene('Loop')
      if (scene) {
        scene.callbacks.muted = muted
        scene.callbacks.quality = quality
        scene.setQuality(quality)
      }
    }
  }, [screen, activeChapter, muted, difficulty, quality])

  function startGame(chapter = 0) {
    setActiveChapter(chapter)
    setScreen('game')
  }

  function continueGame() {
    const save = readSave()
    startGame(Number.isInteger(save.chapter) ? save.chapter : 0)
  }

  function newGame() {
    try {
      clearSave()
    } catch (error) {
      console.error('Could not start a new SOUL DEATH game.', error)
      return
    }
    startGame(0)
  }

  function destroyGame() {
    gameRef.current?.destroy(true)
    gameRef.current = null
  }

  function goMenu() {
    destroyGame()
    setMenuOpen(false)
    setScreen('menu')
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.()
    else document.exitFullscreen?.()
  }

  function saveGame() {
    gameRef.current?.scene.getScene('Loop')?.saveProgress()
  }

  function resumeGame() {
    gameRef.current?.scene.resume('Loop')
    setMenuOpen(false)
  }

  function cycleDifficulty() {
    const next = difficulty === 'NORMAL' ? 'HARD' : 'NORMAL'
    try {
      writeSave({ ...readSave(), difficulty: next })
      setDifficulty(next)
    } catch (error) {
      console.error('Could not save the SOUL DEATH difficulty setting.', error)
    }
  }

  function cycleQuality() {
    const next = quality === 'HIGH' ? 'LOW' : 'HIGH'
    setQuality(next)
    try {
      localStorage.setItem(QUALITY_KEY, next)
      setQualityUnsaved(false)
    } catch {
      setQualityUnsaved(true)
    }
  }

  const qualityButton = (
    <button onClick={cycleQuality}>
      EFFECTS: {quality}
      {qualityUnsaved && <small role="status"> (session only)</small>}
    </button>
  )

  useEffect(() => {
    if (!introVisible || screen !== 'menu') return undefined
    const timer = window.setTimeout(() => {
      setIntroClosing(true)
      window.setTimeout(() => setIntroVisible(false), 850)
    }, 9000)
    return () => window.clearTimeout(timer)
  }, [introVisible, screen])

  if (screen === 'game') {
    return (
      <main className="game-shell">
        <div ref={host} className="phaser-host" />
        {menuOpen && (
          <div className="pause-backdrop">
            <section className="pause-panel">
              <p className="eyebrow">SYSTEM PAUSED</p>
              <h2>SOUL DEATH</h2>
              <button onClick={resumeGame}>RESUME</button>
              <button onClick={saveGame}>SAVE GAME</button>
              {qualityButton}
              <button onClick={() => setMuted(v => !v)}>{muted ? 'UNMUTE' : 'MUTE'}</button>
              <button onClick={toggleFullscreen}>FULLSCREEN</button>
              <button onClick={goMenu}>EXIT TO MENU</button>
            </section>
          </div>
        )}
      </main>
    )
  }

  if (screen === 'ending') {
    const endingCopy = {
      falseEscape: ['FALSE ESCAPE', 'The city releases you. The night remembers.', 'The world has reset; your memories remain.'],
      eternalLoop: ['ETERNAL LOOP', 'You found the ending, but not the way out.', 'The loop closes around every forgotten clue.'],
      trueEscape: ['TRUE ESCAPE', 'The memories align. The curse is broken.', 'For the first time, dawn reaches the kingdom.'],
    }[ending]
    return (
      <main className="ending-screen">
        <div className="city-silhouette" />
        <p className="eyebrow">CASE FILE 06 — LOOP {readSave().loopCount || 0}</p>
        <h1>{endingCopy[0]}</h1>
        <p className="clue">{endingCopy[1]}<br />{endingCopy[2]}</p>
        <div className="menu-actions">
          <button onClick={continueGame}>CONTINUE LOOP</button>
          <button onClick={newGame}>NEW GAME</button>
          <button onClick={goMenu}>MAIN MENU</button>
        </div>
        <p className="credits">DIRECTOR / SYSTEMS / ART / AUDIO — Autonomous Team</p>
      </main>
    )
  }

  return (
    <main className="menu-screen">
      <div className="rain" />
      <header>
        <div className="brand-mark">S<span>DEATH</span></div>
        <nav>
          <button onClick={toggleFullscreen}>FULLSCREEN</button>
          <button onClick={() => setMuted(v => !v)}>{muted ? 'SOUND OFF' : 'SOUND ON'}</button>
          <button onClick={cycleDifficulty}>DIFFICULTY: {difficulty}</button>
          {qualityButton}
        </nav>
      </header>

      <section className="title-lockup">
        <p className="eyebrow">A 2D DARK-FANTASY ACTION RPG</p>
        <h1>SOUL<br /><em>DEATH</em></h1>
        <p className="tagline">The kingdom is dying. Your soul remembers.</p>
        <div className="menu-actions">
          <button className="primary" onClick={() => startGame(0)}>PLAY</button>
          <button onClick={continueGame}>CONTINUE</button>
          <button ref={settingsTrigger} onClick={() => setSettingsOpen(true)}>SETTINGS</button>
          <button onClick={newGame}>NEW GAME</button>
        </div>
      </section>

      <aside className="chapter-drawer">
        <p className="eyebrow">CHAPTER SELECT</p>
        {chapters.map((chapter, index) => (
          <button key={chapter[0]} onClick={() => startGame(index)}>
            <b>{chapter[0]}</b>
            <span>{chapter[1]}<small>{chapter[2]}</small></span>
          </button>
        ))}
      </aside>

      <footer>
        <span>A / D MOVE · W JUMP · J ATTACK · K SPECIAL · L DODGE · Q SWITCH · E INTERACT</span>
        <span>DEMO BUILD 1.0</span>
      </footer>
      {introVisible && (
        <OpeningCinematic
          onSkip={() => {
            setIntroClosing(true)
            window.setTimeout(() => setIntroVisible(false), 850)
          }}
          closing={introClosing}
          muted={muted}
          onToggleMuted={() => setMuted(value => !value)}
        />
      )}
      {settingsOpen && (
        <div className="settings-backdrop" role="presentation" onClick={closeSettings}>
          <section className="settings-panel" role="dialog" aria-modal="true" aria-labelledby="settings-title" onKeyDown={handleSettingsKeyDown} onClick={event => event.stopPropagation()}>
            <p className="eyebrow">SYSTEM SETTINGS</p>
            <h2 id="settings-title">THE NIGHT LISTENS</h2>
            <button autoFocus onClick={cycleDifficulty}>DIFFICULTY: {difficulty}</button>
            {qualityButton}
            <button onClick={() => setMuted(value => !value)}>{muted ? 'SOUND OFF' : 'SOUND ON'}</button>
            <button className="settings-close" onClick={closeSettings}>RETURN TO MENU</button>
          </section>
        </div>
      )}
    </main>
  )
}
