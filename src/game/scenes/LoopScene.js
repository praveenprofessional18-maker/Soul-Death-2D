import Phaser from 'phaser'

const CHAPTERS = [
  'THE WANTED',
  'MIDNIGHT CHASE',
  'THE FORBIDDEN FOREST',
  'AWAKENING',
  'STONE GUARDIAN',
  'SHADOW GUARDIAN',
  'THE LOOP',
]

export default class LoopScene extends Phaser.Scene {
  constructor(callbacks) {
    super('Loop')
    this.callbacks = callbacks
  }

  create() {
    this.chapter = this.callbacks.chapter ?? 0
    this.active = 0
    this.health = [100, 100]
    this.energy = [80, 80]
    this.dead = false
    this.checkpoint = { x: 150, y: 520 }
    this.worldWidth = this.chapter === 1 ? 3000 : 4200
    this.physics.world.setBounds(0, 0, this.worldWidth, 720)
    this.cameras.main.setBounds(0, 0, this.worldWidth, 720)

    this.makeTextures()
    this.drawLevel()
    this.createActors()
    this.createHud()
    this.createInputs()
    this.createMobileControls()
    this.setChapter(this.chapter)
    this.cameras.main.startFollow(this.heroes[0], true, 0.08, 0.08)
    this.callbacks.onChapter?.(this.chapter)
  }

  makeTextures() {
    const g = this.make.graphics({ add: false })
    g.fillStyle(0x9fc5bf).fillRect(0, 0, 32, 58)
    g.fillStyle(0x182425).fillRect(7, 5, 18, 20)
    g.fillStyle(0x47768d).fillRect(5, 25, 22, 28)
    g.generateTexture('blade', 32, 58)

    g.clear().fillStyle(0xb8aaad).fillRect(0, 0, 32, 58)
    g.fillStyle(0x211d28).fillRect(7, 5, 18, 20)
    g.fillStyle(0x68508a).fillRect(5, 25, 22, 28)
    g.generateTexture('phantom', 32, 58)

    g.clear().fillStyle(0x8b1d31).fillRect(0, 0, 44, 42)
    g.fillStyle(0xd0a0a0).fillRect(8, 8, 28, 8)
    g.generateTexture('enemy', 44, 42)

    g.clear().fillStyle(0x9b9385).fillRect(0, 0, 90, 130)
    g.fillStyle(0x504c43).fillRect(10, 20, 70, 35)
    g.generateTexture('stoneBoss', 90, 130)

    g.clear().fillStyle(0x24152f).fillRect(0, 0, 86, 126)
    g.fillStyle(0x8e68b2).fillRect(14, 18, 58, 42)
    g.generateTexture('shadowBoss', 86, 126)

    g.clear().fillStyle(0x122022).fillRect(0, 0, 64, 24)
    g.fillStyle(0xc7dae0).fillRect(8, 5, 48, 10)
    g.generateTexture('car', 64, 24)
  }

  drawLevel() {
    this.cameras.main.setBackgroundColor(this.chapter === 1 ? '#080e18' : this.chapter >= 4 ? '#120e1c' : '#091315')
    const ground = this.add.rectangle(this.worldWidth / 2, 660, this.worldWidth, 120, this.chapter >= 3 ? 0x151510 : 0x10191a)
    this.physics.add.existing(ground, true)
    this.ground = ground

    for (let x = 100; x < this.worldWidth; x += 180) {
      const h = 35 + (x * 7 % 45)
      const building = this.add.rectangle(x, 610 - h / 2, 145, h, this.chapter >= 3 ? 0x11150f : 0x101a1d)
      if (this.chapter <= 2) {
        for (let wx = x - 55; wx < x + 55; wx += 28) {
          if (wx % 56) this.add.rectangle(wx, 575 - h / 2, 8, 12, 0x55766c).setAlpha(0.35)
        }
      }
    }

    if (this.chapter === 1) this.drawChase()
    if (this.chapter === 2 || this.chapter === 3) this.drawForest()
    if (this.chapter >= 4) this.drawRuins()
  }

  drawChase() {
    this.add.rectangle(1500, 525, 3000, 8, 0x465153).setAlpha(.8)
    this.traffic = []
    for (let i = 0; i < 8; i++) {
      const car = this.physics.add.sprite(500 + i * 330, 620, 'car').setTint(i % 2 ? 0x293f55 : 0x55706d)
      car.setVelocityX(-180 - i * 12)
      car.body.setAllowGravity(false)
      this.traffic.push(car)
    }
  }

  drawForest() {
    for (let x = 120; x < this.worldWidth; x += 210) {
      const trunk = this.add.rectangle(x, 470, 18, 260, 0x1b241d)
      this.add.ellipse(x, 350, 150, 90, 0x1a3025)
      trunk.setDepth(-1)
    }
    this.portal = this.add.ellipse(3650, 520, 150, 220, 0x5b9a91).setAlpha(.55)
    this.tweens.add({ targets: this.portal, alpha: .25, scaleX: 1.12, duration: 900, yoyo: true, repeat: -1 })
  }

  drawRuins() {
    for (let x = 400; x < this.worldWidth; x += 500) {
      this.add.rectangle(x, 460, 55, 280, 0x3d3a33)
      this.add.rectangle(x, 330, 120, 24, 0x5a5447)
    }
  }

  createActors() {
    this.heroes = [
      this.physics.add.sprite(150, 520, 'blade').setTint(0x70aeb8).setDepth(5),
      this.physics.add.sprite(110, 520, 'phantom').setTint(0x9a78bd).setDepth(5),
    ]
    this.heroes.forEach((hero, i) => {
      hero.setCollideWorldBounds(true).setMaxVelocity(420, 700).setDragX(900)
      hero.body.setSize(24, 54).setOffset(4, 4)
      hero.health = this.health[i]
      hero.energy = this.energy[i]
      this.physics.add.collider(hero, this.ground)
    })
    this.inactive = this.heroes[1]
    this.enemies = this.physics.add.group()

    if (this.chapter === 4) this.spawnBoss('stoneBoss', 700)
    if (this.chapter === 5) this.spawnBoss('shadowBoss', 700)
    if (this.chapter >= 3 && this.chapter !== 4 && this.chapter !== 5) {
      for (let i = 0; i < 4; i++) this.spawnEnemy(900 + i * 420)
    }
  }

  spawnEnemy(x) {
    const enemy = this.physics.add.sprite(x, 520, 'enemy').setTint(0x7d2d3d)
    enemy.setCollideWorldBounds(true)
    this.physics.add.collider(enemy, this.ground)
    enemy.hp = 60
    this.enemies.add(enemy)
  }

  spawnBoss(texture, x) {
    this.boss = this.physics.add.sprite(x, 500, texture)
    this.boss.setCollideWorldBounds(true).setPushable(false)
    this.boss.hp = this.chapter === 4 ? 320 : 480
    this.boss.maxHp = this.boss.hp
    this.boss.phase = 1
    this.boss.nextAttack = 0
    this.boss.setTexture(texture)
    this.physics.add.collider(this.boss, this.ground)
  }

  createHud() {
    this.hud = this.add.container(24, 24).setScrollFactor(0).setDepth(50)
    this.hudBg = this.add.rectangle(0, 0, 380, 112, 0x08100f, .78).setOrigin(0)
    this.chapterText = this.add.text(18, 10, `CHAPTER 0${this.chapter + 1}  ${CHAPTERS[this.chapter]}`, { fontFamily: 'Impact', fontSize: '17px', fill: '#b9ceca', letterSpacing: 2 })
    this.heroText = this.add.text(18, 38, '01  THE BLADE', { fontFamily: 'Impact', fontSize: '14px', fill: '#70b1bd' })
    this.healthText = this.add.text(18, 64, 'HEALTH', { fontFamily: 'Impact', fontSize: '10px', fill: '#839d98' })
    this.healthBar = this.add.rectangle(74, 68, 260, 8, 0xa7c9c2).setOrigin(0)
    this.energyText = this.add.text(18, 82, 'ENERGY', { fontFamily: 'Impact', fontSize: '10px', fill: '#839d98' })
    this.energyBar = this.add.rectangle(74, 86, 260, 5, 0x5c86a7).setOrigin(0)
    this.objective = this.add.text(18, 98, 'Objective: Move toward the city exit', { fontFamily: 'Impact', fontSize: '11px', fill: '#687d79' })
    this.hud.add([this.hudBg, this.chapterText, this.heroText, this.healthText, this.healthBar, this.energyText, this.energyBar, this.objective])

    this.bossHud = this.add.container(640, 660).setScrollFactor(0).setDepth(50).setVisible(false)
    this.bossHudBg = this.add.rectangle(0, 0, 520, 38, 0x080809, .85).setOrigin(.5)
    this.bossName = this.add.text(-240, -19, 'STONE GUARDIAN', { fontFamily: 'Impact', fontSize: '14px', fill: '#d5cbb6' })
    this.bossBar = this.add.rectangle(-240, 3, 480, 8, 0xaaa090).setOrigin(0)
    this.bossHud.add([this.bossHudBg, this.bossName, this.bossBar])

    this.dialogue = this.add.text(640, 640, '', { fontFamily: 'Georgia', fontSize: '18px', fill: '#dfe8e5', backgroundColor: '#07100fdd', padding: { x: 18, y: 10 }, align: 'center', wordWrap: { width: 620 } }).setOrigin(.5).setScrollFactor(0).setDepth(60)
  }

  createInputs() {
    this.keys = this.input.keyboard.addKeys('A,D,W,SPACE,SHIFT,J,K,L,E,Q,F,ESC')
  }

  createMobileControls() {
    const makeButton = (x, y, label, key) => {
      const zone = this.add.circle(x, y, 34, 0x091513, .72).setScrollFactor(0).setDepth(80).setInteractive()
      this.add.text(x, y, label, { fontFamily: 'Impact', fontSize: '18px', fill: '#a7bbb7' }).setOrigin(.5).setScrollFactor(0).setDepth(81)
      zone.on('pointerdown', () => { this.mobile[key] = true })
      zone.on('pointerup', () => { this.mobile[key] = false })
      zone.on('pointerout', () => { this.mobile[key] = false })
    }
    this.mobile = {}
    makeButton(55, 650, '◀', 'left')
    makeButton(125, 650, '▶', 'right')
    makeButton(195, 650, '▲', 'jump')
    makeButton(1120, 650, 'J', 'attack')
    makeButton(1190, 650, 'K', 'special')
    makeButton(1060, 650, 'L', 'dodge')
  }

  setChapter(index) {
    this.chapter = index
    this.checkpoint = { x: 150, y: 520 }
    const dialogue = [
      'ELIAS: We had no choice. The car is behind the barricade.',
      'SIRENS: The city is closing in. Stay on the highway.',
      'You found a ring carved in the ancient stone: “THE NIGHT REMEMBERs”.',
      'The weapons answer you. Blue. Purple. Q — switch heroes.',
      'A voice in the stone: “The first guardian judges your fear.”',
      'The shadow splits—two heroes may be required.',
      'The exit is open. But the street outside is the same night.',
    ]
    this.dialogue.setText(dialogue[index])
    this.time.delayedCall(4500, () => this.dialogue.setText(''))
  }

  update(time) {
    if (this.dead) return
    this.updateHeroes(time)
    this.updateEnemies(time)
    this.updateCompanion()
    this.updateBoss(time)
    this.checkChapterProgress()

    if (Phaser.Input.Keyboard.JustDown(this.keys.Q)) this.switchHero()
    if (Phaser.Input.Keyboard.JustDown(this.keys.ESC)) this.callbacks.onPause?.()
  }

  updateHeroes(time) {
    const hero = this.heroes[this.active]
    if (!hero.body) return
    const left = this.keys.A.isDown || this.mobile.left
    const right = this.keys.D.isDown || this.mobile.right
    const sprint = this.keys.SHIFT.isDown

    if (left) hero.setVelocityX(sprint ? -260 : -190).setFlipX(true)
    else if (right) hero.setVelocityX(sprint ? 260 : 190).setFlipX(false)
    else hero.setVelocityX(0)

    if ((this.keys.W.isDown || this.keys.SPACE.isDown || this.mobile.jump) && hero.body.blocked.down) {
      hero.setVelocityY(-520)
    }

    if (Phaser.Input.Keyboard.JustDown(this.keys.J) || this.mobile.attack) this.attack(hero)
    if (Phaser.Input.Keyboard.JustDown(this.keys.K) || this.mobile.special) this.special(hero)
    if (Phaser.Input.Keyboard.JustDown(this.keys.L) || this.mobile.dodge) this.dodge(hero)

    this.heroes.forEach((other, i) => {
      if (i !== this.active) {
        other.setVelocityX(0)
        other.setVelocityY(other.body.velocity.y)
      }
    })
    this.updateHud(hero)
  }

  updateCompanion() {
    const companion = this.heroes[this.active === 0 ? 1 : 0]
    const hero = this.heroes[this.active]
    const gap = hero.x - companion.x
    if (Math.abs(gap) > 90) companion.setVelocityX(Math.sign(gap) * 170)
  }

  attack(hero) {
    if (!hero || hero.cooldown) return
    hero.cooldown = true
    this.time.delayedCall(280, () => { hero.cooldown = false })
    const attack = this.add.rectangle(hero.x + (hero.flipX ? -38 : 38), hero.y, 70, 28, this.active === 0 ? 0x69cad2 : 0xaa78cf, .8)
    attack.setAngle(hero.flipX ? 180 : 0)
    this.tweens.add({ targets: attack, scaleX: 1.5, alpha: 0, duration: 180, onComplete: () => attack.destroy() })
    this.hitTargets(hero)
  }

  hitTargets(hero) {
    const range = hero.x + (hero.flipX ? -65 : 65)
    this.enemies.getChildren().forEach(enemy => {
      if (Math.abs(enemy.x - range) < 80 && Math.abs(enemy.y - hero.y) < 60) {
        enemy.hp -= this.active === 0 ? 28 : 20
        enemy.setTintFill(0xffffff)
        this.time.delayedCall(60, () => enemy.clearTint())
        if (enemy.hp <= 0) enemy.destroy()
      }
    })
    if (this.boss && Math.abs(this.boss.x - range) < 120) {
      this.boss.hp -= this.active === 0 ? 18 : 24
      this.boss.setTintFill(0xffffff)
      this.time.delayedCall(70, () => this.boss.clearTint())
      this.updateBossHealth()
      if (this.boss.hp <= 0) this.defeatBoss()
    }
  }

  special(hero) {
    if (hero.energy < 25) return
    hero.energy -= 25
    this.energy[this.active] = hero.energy
    if (this.active === 0) {
      const slash = this.add.ellipse(hero.x + (hero.flipX ? -80 : 80), hero.y, 180, 42, 0x74d8ea, .8)
      this.tweens.add({ targets: slash, scaleX: 1.8, alpha: 0, duration: 260, onComplete: () => slash.destroy() })
    } else {
      hero.setX(hero.flipX ? hero.x - 170 : hero.x + 170)
    }
    this.hitTargets(hero)
  }

  dodge(hero) {
    if (hero.dodging) return
    hero.dodging = true
    hero.setVelocityX(hero.flipX ? -420 : 420)
    hero.setAlpha(.45)
    this.time.delayedCall(350, () => { hero.dodging = false; hero.setAlpha(1) })
  }

  switchHero() {
    this.active = this.active === 0 ? 1 : 0
    const hero = this.heroes[this.active]
    const other = this.heroes[this.active === 0 ? 1 : 0]
    hero.setPosition(other.x + (hero.flipX ? -35 : 35), other.y)
    this.cameras.main.startFollow(hero, true, .08, .08)
  }

  updateEnemies(time) {
    this.enemies.getChildren().forEach(enemy => {
      const hero = this.heroes[this.active]
      if (Math.abs(hero.x - enemy.x) < 300) {
        enemy.setVelocityX(Math.sign(hero.x - enemy.x) * 80)
        if (Math.abs(hero.x - enemy.x) < 42 && time > (enemy.nextHit || 0)) {
          enemy.nextHit = time + 900
          this.damageHero(12)
        }
      }
    })
  }

  updateBoss(time) {
    if (!this.boss || !this.boss.active) return
    const hero = this.heroes[this.active]
    this.bossHud.setVisible(true)
    this.boss.setVelocityX(Math.sign(hero.x - this.boss.x) * (this.boss.phase === 1 ? 55 : 95))
    if (time > this.boss.nextAttack) {
      this.boss.nextAttack = time + (this.chapter === 4 ? 2200 : 1500)
      this.telegraphAndAttack()
    }
  }

  telegraphAndAttack() {
    const warning = this.add.rectangle(this.boss.x, 620, 150, 35, 0xb84d55, .45)
    this.tweens.add({ targets: warning, alpha: .15, duration: 450, yoyo: true, onComplete: () => {
      warning.destroy()
      if (Math.abs(this.heroes[this.active].x - this.boss.x) < 180) this.damageHero(this.chapter === 4 ? 18 : 24)
      this.cameras.main.shake(180, .008)
    } })
  }

  updateBossHealth() {
    if (!this.boss) return
    if (this.boss.hp < this.boss.maxHp * .45) this.boss.phase = 2
    this.bossBar.setScale(Math.max(0, this.boss.hp / this.boss.maxHp), 1)
  }

  defeatBoss() {
    this.dialogue.setText(this.chapter === 4 ? 'STONE GUARDIAN: The blade remembers.' : 'SHADOW GUARDIAN: There is no end beyond the exit.')
    this.tweens.add({ targets: this.boss, alpha: 0, angle: 15, scaleY: .2, duration: 1400, onComplete: () => {
      this.boss.destroy()
      this.bossHud.setVisible(false)
      if (this.chapter === 4) {
        this.chapter = 5
        this.spawnBoss('shadowBoss', 1100)
      } else {
        this.chapter = 6
      }
      this.callbacks.onChapter?.(this.chapter)
      this.setChapter(this.chapter)
    } })
  }

  damageHero(amount) {
    const hero = this.heroes[this.active]
    if (hero.dodging || hero.invulnerable) return
    this.health[this.active] = Math.max(0, this.health[this.active] - amount)
    hero.health = this.health[this.active]
    hero.invulnerable = true
    hero.setTintFill(0xff3b58)
    this.time.delayedCall(700, () => { hero.invulnerable = false; hero.clearTint() })
    this.cameras.main.shake(100, .006)
    if (this.health[this.active] <= 0) this.restartHero()
  }

  restartHero() {
    this.dead = true
    this.dialogue.setText('THE LOOP RESTORES YOU — checkpoint reached')
    this.time.delayedCall(900, () => {
      this.health[this.active] = 100
      this.heroes[this.active].setPosition(this.checkpoint.x, this.checkpoint.y)
      this.dead = false
      this.dialogue.setText('')
    })
  }

  updateHud(hero) {
    this.heroText.setText(this.active === 0 ? '01  THE BLADE' : '02  THE PHANTOM')
    this.heroText.setColor(this.active === 0 ? '#70b1bd' : '#b191d3')
    this.healthBar.setScale(hero.health / 100, 1)
    this.energyBar.setScale(hero.energy / 100, 1)
  }

  checkChapterProgress() {
    const hero = this.heroes[this.active]
    if (this.chapter === 0 && hero.x > 950) this.advanceChapter(1)
    if (this.chapter === 1 && hero.x > 2600) this.advanceChapter(2)
    if (this.chapter === 2 && hero.x > 3550) this.advanceChapter(3)
    if (this.chapter === 3 && hero.x > 2000) this.advanceChapter(4)
    if (this.chapter === 6 && hero.x > 3550) {
      this.time.delayedCall(120, () => this.callbacks.onGameEnd?.())
    }
  }

  advanceChapter(index) {
    if (index === this.chapter + 1) {
      this.chapter = index
      this.callbacks.onChapter?.(index)
      this.checkpoint = { x: 150, y: 520 }
      this.heroes.forEach(h => h.setPosition(this.checkpoint.x, this.checkpoint.y))
      this.setChapter(index)
      localStorage.setItem('mystery-loop-save', JSON.stringify({ chapter: index }))
      if (index === 6) this.time.delayedCall(1200, () => this.callbacks.onGameEnd?.())
    }
  }
}
