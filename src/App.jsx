import { useEffect, useRef, useState } from 'react'
import Phaser from 'phaser'
import { createGame } from './game/createGame'
import './App.css'

const chapters = [
  ['01', 'THE WANTED', 'Reach the escape vehicle'],
  ['02', 'MIDNIGHT CHASE', 'Lose the police'],
  ['03', 'FORBIDDEN FOREST', 'Find the ancient portal'],
  ['04', 'AWAKENING', 'Claim both weapons'],
  ['05', 'STONE GUARDIAN', 'Defeat the guardian'],
  ['06', 'SHADOW GUARDIAN', 'Break the shadow'],
  ['07', 'THE LOOP', 'Enter the exit portal'],
]

export default function App() {
  const host = useRef(null)
  const gameRef = useRef(null)
  const [screen, setScreen] = useState('menu')
  const [activeChapter, setActiveChapter] = useState(0)
  const [menuOpen, setMenuOpen] = useState(false)
  const [muted, setMuted] = useState(false)

  useEffect(() => {
    if (screen === 'game' && host.current && !gameRef.current) {
      gameRef.current = createGame(host.current, {
        chapter: activeChapter,
        muted,
        onChapter: setActiveChapter,
        onPause: () => setMenuOpen(true),
        onGameEnd: () => setScreen('ending'),
      })
    }
  }, [screen, activeChapter, muted])

  function startGame(chapter = 0) {
    setActiveChapter(chapter)
    setScreen('game')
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

  if (screen === 'game') {
    return (
      <main className="game-shell">
        <div ref={host} className="phaser-host" />
        {menuOpen && (
          <div className="pause-backdrop">
            <section className="pause-panel">
              <p className="eyebrow">SYSTEM PAUSED</p>
              <h2>THE MYSTERY LOOP</h2>
              <button onClick={() => setMenuOpen(false)}>RESUME</button>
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
    return (
      <main className="ending-screen">
        <div className="city-silhouette" />
        <p className="eyebrow">CASE FILE 06 — 02:17 AM</p>
        <h1>THE LOOP HAS<br />ONLY BEGUN</h1>
        <p className="clue">The evidence photo on the table shows a symbol from the other world.</p>
        <div className="menu-actions">
          <button onClick={() => startGame(0)}>REPLAY DEMO</button>
          <button onClick={() => startGame(6)}>CONTINUE</button>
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
        <div className="brand-mark">M<span>LOOP</span></div>
        <nav>
          <button onClick={toggleFullscreen}>FULLSCREEN</button>
          <button onClick={() => setMuted(v => !v)}>{muted ? 'SOUND OFF' : 'SOUND ON'}</button>
        </nav>
      </header>

      <section className="title-lockup">
        <p className="eyebrow">A 2D ACTION MYSTERY</p>
        <h1>THE MYSTERY<br /><em>LOOP</em></h1>
        <p className="tagline">You escaped the city. You entered the loop.</p>
        <div className="menu-actions">
          <button className="primary" onClick={() => startGame(0)}>PLAY NOW</button>
          <button onClick={() => startGame(activeChapter)}>CONTINUE</button>
          <button onClick={() => startGame(0)}>NEW GAME</button>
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
    </main>
  )
}
