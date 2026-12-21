import Phaser from 'phaser'
import LoopScene from './scenes/LoopScene'

export function createGame(parent, callbacks) {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: 1280,
    height: 720,
    backgroundColor: '#071011',
    pixelArt: true,
    roundPixels: true,
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    physics: {
      default: 'arcade',
      arcade: { gravity: { y: 900 }, debug: false },
    },
    scene: [new LoopScene(callbacks)],
  })
  if (game.canvas) {
    game.canvas.tabIndex = 0
    game.canvas.focus()
  }
  return game
}
