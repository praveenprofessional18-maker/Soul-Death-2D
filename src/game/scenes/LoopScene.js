import Phaser from 'phaser'
import { attackDamage, forEachActiveEnemy } from '../systems/combat'
import { joystickState } from '../systems/joystick'
import { LAST_CHAPTER, readSave, writeSave } from '../systems/saveData'

const CHAPTERS = [
  'THE BEGINNING',
  'HAUNTED FOREST',
  'LOST DUNGEON',
  'FORGOTTEN KINGDOM',
  'SHADOW CASTLE',
  'SOUL DEATH',
]

const CHAPTER_CHECKPOINTS = [
  { x: 150, y: 520 },
  { x: 150, y: 520 },
  { x: 150, y: 520 },
  { x: 150, y: 520 },
  { x: 700, y: 500 },
  { x: 1100, y: 500 },
]

function chapterCheckpoint(index) {
  const checkpoint = CHAPTER_CHECKPOINTS[index] || CHAPTER_CHECKPOINTS[0]
  return { ...checkpoint }
}

export default class LoopScene extends Phaser.Scene {
  constructor(callbacks) {
    super('Loop')
    this.callbacks = callbacks
  }

  preload() {
    const root = '/assets/forest/'
    this.load.spritesheet('blade-sheet', `${root}blade-spritesheet.png`, { frameWidth: 32, frameHeight: 64 })
    this.load.spritesheet('phantom-sheet', `${root}phantom-spritesheet.png`, { frameWidth: 32, frameHeight: 64 })
    this.load.spritesheet('inferno-effects', `${root}inferno-effects.png`, { frameWidth: 64, frameHeight: 64 })
    this.load.spritesheet('shadow-effects', `${root}shadow-effects.png`, { frameWidth: 64, frameHeight: 64 })
    ;[
      'sunset-sky',
      'distant-mountains',
      'forest-canopy-back',
      'forest-foreground',
      'forest-ground',
      'moss-platform',
      'waterfall',
      'river-reflection',
      'firefly',
      'jungle-tree',
      'city-road',
      'chase-road',
      'ruins-ground',
    ].forEach(name => this.load.image(name, `${root}${name}.png`))
    this.load.spritesheet('forest-tileset', `${root}forest-tileset.png`, { frameWidth: 64, frameHeight: 64 })
  }

  create() {
    const saved = readSave()
    const requestedChapter = this.callbacks.chapter
    this.chapter = Number.isInteger(requestedChapter) && requestedChapter >= 0 && requestedChapter <= LAST_CHAPTER
      ? requestedChapter
      : saved.chapter
    this.loopCount = saved.loopCount || 0
    this.memories = Array.isArray(saved.memories) ? saved.memories : []
    this.xp = saved.xp || 0
    this.level = saved.level || 1
    this.abilities = Array.isArray(saved.abilities) ? saved.abilities : []
    this.weaponLevel = saved.weaponLevel || 0
    this.bossCleared = Boolean(saved.bossCleared)
    this.stoneBossCleared = Boolean(saved.stoneBossCleared)
    this.shadowBossCleared = Boolean(saved.shadowBossCleared)
    this.powersAwakened = Boolean(saved.powersAwakened || this.chapter >= 2)
    this.difficulty = this.callbacks.difficulty || saved.difficulty || 'NORMAL'
    this.quality = this.callbacks.quality || 'HIGH'
    this.active = 0
    this.health = [100, 100]
    this.energy = [80, 80]
    this.dead = false
    this.exitTriggered = false
    this.loopResetPending = false
    this.checkpoint = chapterCheckpoint(this.chapter)
    this.worldWidth = 4200
    this.physics.world.setBounds(0, 0, this.worldWidth, 720)
    this.cameras.main.setBounds(0, 0, this.worldWidth, 720)

    this.makeTextures()
    this.drawLevel()
    this.createActors()
    this.createCombatEffects()
    this.createHud()
    this.createInputs()
    this.createMobileControls()
    this.createStoryFragments()
    this.createDossier()
    this.setChapter(this.chapter)
    if (saved.chapter === this.chapter) this.checkpoint = { ...saved.checkpoint }
    this.heroes.forEach(hero => hero.setPosition(this.checkpoint.x, this.checkpoint.y))
    this.cameras.main.startFollow(this.heroes[0], true, 0.08, 0.08)
    this.cameras.main.setDeadzone(280, 140)
    this.callbacks.onChapter?.(this.chapter)
  }

  makeTextures() {
    const characterAnimations = [
      ['idle', 0, 1, 2],
      ['walk', 2, 5, 9],
      ['run', 6, 9, 12],
      ['jump', 10, 10, 1],
      ['fall', 11, 11, 1],
      ['attack', 12, 13, 14],
      ['block', 14, 14, 1],
      ['dodge', 15, 15, 1],
      ['hit', 16, 16, 1],
      ['transform', 17, 17, 1],
      ['death', 18, 18, 1],
      ['awakened', 19, 20, 2],
      ['ultimate', 21, 22, 3],
      ['windup', 23, 24, 8],
      ['recover', 25, 26, 10],
      ['land', 27, 28, 8],
    ]
    for (const hero of ['blade', 'phantom']) {
      for (const [action, start, end, frameRate] of characterAnimations) {
        this.anims.create({
          key: `${hero}-${action}`,
          frames: this.anims.generateFrameNumbers(`${hero}-sheet`, { start, end }),
          frameRate,
          repeat: ['idle', 'walk', 'run'].includes(action) ? -1 : 0,
        })
      }
    }
    for (const [sheet, prefix] of [['inferno-effects', 'inferno'], ['shadow-effects', 'shadow']]) {
      for (let row = 0; row < 7; row++) {
        this.anims.create({
          key: `${prefix}-${row}`,
          frames: this.anims.generateFrameNumbers(sheet, { start: row * 16, end: row * 16 + 15 }),
          frameRate: 22,
          repeat: 0,
        })
      }
    }

    const g = this.make.graphics({ add: false })
    g.clear().fillStyle(0x8b1d31).fillRect(0, 0, 44, 42)
    g.fillStyle(0xd0a0a0).fillRect(8, 8, 28, 8)
    g.fillStyle(0x3a202e).fillRect(5, 18, 34, 20)
    g.fillStyle(0xf0b766).fillRect(10, 11, 6, 3).fillRect(28, 11, 6, 3)
    g.generateTexture('enemy', 44, 42)

    g.clear().fillStyle(0x9b9385).fillRect(0, 0, 90, 130)
    g.fillStyle(0x504c43).fillRect(8, 28, 74, 62)
    g.fillStyle(0x716a5b).fillRect(0, 46, 90, 28)
    g.fillStyle(0x282925).fillRect(17, 91, 24, 35).fillRect(52, 91, 24, 35)
    g.fillStyle(0xd7b978).fillRect(23, 38, 12, 8).fillRect(55, 38, 12, 8)
    g.generateTexture('stoneBoss', 90, 130)

    g.clear().fillStyle(0x24152f).fillRect(0, 0, 86, 126)
    g.fillStyle(0x8e68b2).fillRect(14, 18, 58, 42)
    g.fillStyle(0x100d1c).fillRect(8, 45, 70, 52)
    g.fillStyle(0xbb8cff).fillRect(22, 40, 13, 5).fillRect(52, 40, 13, 5)
    g.fillStyle(0x46305b).fillRect(10, 94, 24, 30).fillRect(54, 94, 24, 30)
    g.generateTexture('shadowBoss', 86, 126)

    g.clear().fillStyle(0x122022).fillRect(0, 0, 64, 24)
    g.fillStyle(0xc7dae0).fillRect(8, 5, 48, 10)
    g.generateTexture('car', 64, 24)

    g.clear().fillStyle(0xb6e5d7).fillRect(3, 3, 6, 6)
    g.generateTexture('spark', 12, 12)

    g.clear().fillStyle(0x101d22).fillRect(0, 0, 256, 150)
    for (let x = 0; x < 256; x += 31) {
      const height = 28 + (x * 17 % 72)
      g.fillStyle(x % 2 ? 0x15252a : 0x1b2b30).fillRect(x, 150 - height, 25, height)
      for (let y = 155 - height; y < 145; y += 14) {
        g.fillStyle(0x8ab2a0, 0.2).fillRect(x + 6, y, 4, 5)
        g.fillStyle(0x8ab2a0, 0.16).fillRect(x + 16, y, 4, 5)
      }
    }
    g.generateTexture('skyline', 256, 150)

    g.clear().fillStyle(0x88e2c7).fillRect(6, 2, 4, 20)
    g.fillStyle(0xb9f2d9).fillRect(2, 8, 12, 4).fillRect(4, 15, 8, 4)
    g.generateTexture('rune', 16, 24)

    g.clear().fillStyle(0x182d32).fillRect(1, 3, 5, 2)
    g.fillStyle(0x182d32).fillRect(6, 1, 5, 3)
    g.fillStyle(0x182d32).fillRect(10, 4, 4, 2)
    g.generateTexture('bird', 16, 8)
  }

  drawLevel() {
    this.cameras.main.setBackgroundColor(this.chapter === 1 ? (this.loopCount % 2 ? '#0d121d' : '#080e18') : this.chapter >= 4 ? '#120e1c' : '#091315')
    this.cityObjects = []
    this.chaseObjects = []
    this.forestObjects = []
    this.forestParallax = []
    this.forestPlatforms = []
    this.ruinsObjects = []
    const ground = this.add.rectangle(this.worldWidth / 2, 660, this.worldWidth, 120, 0x10191a, 0)
    this.physics.add.existing(ground, true)
    ground.setVisible(false)
    this.ground = ground
    const cityFloor = this.add.tileSprite(this.worldWidth / 2, 660, this.worldWidth, 120, 'city-road').setDepth(0)
    this.cityObjects.push(cityFloor)
    const skyline = this.add.tileSprite(640, 510, 1280, 300, 'skyline').setOrigin(.5).setScrollFactor(.15).setDepth(-4).setAlpha(.8)
    this.cityObjects.push(skyline)

    for (let x = 100; x < 1100; x += 180) {
      const h = 35 + (x * 7 % 45)
      const building = this.add.rectangle(x, 610 - h / 2, 145, h, this.chapter >= 3 ? 0x11150f : (this.loopCount % 2 ? 0x142126 : 0x101a1d))
      building.setDepth(-2)
      this.cityObjects.push(building)
      if (this.chapter <= 2) {
        for (let wx = x - 55; wx < x + 55; wx += 28) {
          if (wx % 56) this.cityObjects.push(this.add.rectangle(wx, 575 - h / 2, 8, 12, 0x55766c).setAlpha(0.35))
        }
      }
    }

    this.drawChase()
    this.drawForest()
    this.drawRuins()
    this.cityObjects.push(this.add.rectangle(640, 580, 1280, 60, 0x3f6970, .08).setScrollFactor(0).setDepth(2))
    this.fog = this.add.ellipse(430, 604, 530, 34, 0xa2c2bd, .07).setDepth(3)
    this.cityObjects.push(this.fog)
    this.tweens.add({ targets: this.fog, x: 900, alpha: .13, duration: 9000, yoyo: true, repeat: -1 })
    this.rainEmitter = this.add.particles(0, 0, 'spark', {
      x: { min: 0, max: 1280 }, y: -8, lifespan: 1250,
      speedY: { min: 260, max: 420 }, speedX: { min: -35, max: -15 },
      scale: { start: .45, end: .12 }, alpha: { start: .35, end: .05 },
      quantity: 1, frequency: this.quality === 'LOW' ? 90 : 45, maxParticles: this.quality === 'LOW' ? 32 : 80,
    }).setScrollFactor(0).setDepth(4)
  }

  drawChase() {
    this.chaseObjects.push(this.add.tileSprite(this.worldWidth / 2, 660, this.worldWidth, 120, 'chase-road').setDepth(0))
    this.chaseObjects.push(this.add.rectangle(1500, 525, 3000, 8, 0x465153).setAlpha(.8))
    this.traffic = []
    for (let i = 0; i < 8; i++) {
      const car = this.physics.add.sprite(500 + i * 330, 620, 'car').setTint(i % 2 ? 0x293f55 : 0x55706d)
      car.setVelocityX(-180 - i * 12 + (this.loopCount % 2 ? 55 : 0))
      car.body.setAllowGravity(false)
      car.body.enable = false
      car.setVisible(false)
      this.traffic.push(car)
      this.chaseObjects.push(car)
    }
  }

  drawForest() {
    const layer = (key, y, height, depth, speed, alpha = 1) => {
      const sprite = this.add.tileSprite(640, y, 1280, height, key).setOrigin(.5).setScrollFactor(0).setDepth(depth).setAlpha(alpha)
      this.forestObjects.push(sprite)
      this.forestParallax.push({ sprite, speed })
      return sprite
    }
    this.forestSky = layer('sunset-sky', 360, 720, -30, .015)
    layer('distant-mountains', 515, 384, -25, .1, .9)
    layer('forest-canopy-back', 465, 384, -20, .25, .98)
    this.forestCanopyFront = layer('forest-canopy-back', 555, 330, -16, .43, .48)
    this.forestTerrain = layer('forest-ground', 660, 120, 2, 1)
    this.forestForeground = layer('forest-foreground', 360, 720, 12, .86, .9)

    this.sunlight = this.add.ellipse(855, 198, 480, 370, 0xffc681, .075).setScrollFactor(0).setDepth(-24)
    this.forestObjects.push(this.sunlight)
    this.forestFog = []
    for (const [x, y, width, alpha] of [[250, 590, 520, .075], [900, 610, 610, .06]]) {
      const fog = this.add.ellipse(x, y, width, 34, 0xc3e1cf, alpha).setScrollFactor(0).setDepth(5)
      this.forestObjects.push(fog)
      this.forestFog.push(fog)
      this.tweens.add({ targets: fog, x: x + 230, alpha: alpha * 1.6, duration: 7500 + x * 2, yoyo: true, repeat: -1 })
    }

    this.forestTrees = []
    for (let x = 280; x < this.worldWidth; x += 390) {
      const tree = this.add.image(x, 440, 'jungle-tree').setOrigin(.5).setScrollFactor(.35).setDepth(-14).setAlpha(.92).setScale(1.05)
      this.forestObjects.push(tree)
      this.forestTrees.push(tree)
    }

    this.forestPlatforms = []
    for (const [x, y, scale] of [[690, 500, 1.15], [1120, 464, .92], [1680, 520, 1.25], [2180, 478, 1.05], [2730, 510, 1.2]]) {
      const platform = this.physics.add.image(x, y, 'moss-platform').setScale(scale).setImmovable(true)
      platform.body.setAllowGravity(false)
      platform.body.enable = false
      this.forestObjects.push(platform)
      this.forestPlatforms.push(platform)
    }

    this.river = this.add.tileSprite(2260, 624, 420, 30, 'river-reflection').setDepth(1).setAlpha(.92)
    this.waterfall = this.add.tileSprite(2260, 561, 70, 126, 'waterfall').setDepth(1).setAlpha(.9)
    this.forestObjects.push(this.river, this.waterfall)
    this.waterShimmer = this.add.rectangle(2260, 607, 320, 3, 0xc1f1dc, .35).setDepth(2)
    this.forestObjects.push(this.waterShimmer)
    this.tweens.add({ targets: this.waterShimmer, alpha: .08, x: 2280, duration: 1100, yoyo: true, repeat: -1 })

    this.portal = this.add.ellipse(3190, 520, 150, 220, 0x5b9a91).setAlpha(.55).setDepth(3)
    this.tweens.add({ targets: this.portal, alpha: .25, scaleX: 1.12, duration: 900, yoyo: true, repeat: -1 })
    this.portalCore = this.add.ellipse(3190, 520, 48, 132, 0xa8e5d6, .35).setDepth(3)
    this.tweens.add({ targets: this.portalCore, scaleX: 1.6, alpha: .12, duration: 650, yoyo: true, repeat: -1 })

    this.loopRunes = []
    for (const [x, y] of [[930, 430], [1540, 390], [2540, 440]]) {
      const rune = this.add.image(x, y, 'rune').setDepth(4).setAlpha(.65).setBlendMode(Phaser.BlendModes.ADD)
      rune.setScrollFactor(.7)
      this.forestObjects.push(rune)
      this.loopRunes.push(rune)
    }
    this.birds = []
    for (let i = 0; i < 4; i++) {
      const bird = this.add.image(220 + i * 290, 180 + (i % 2) * 55, 'bird').setDepth(-18).setScrollFactor(.3).setAlpha(.75)
      this.forestObjects.push(bird)
      this.birds.push(bird)
      this.tweens.add({ targets: bird, x: bird.x + 180, y: bird.y - 22, duration: 3800 + i * 500, yoyo: true, repeat: -1, ease: 'Sine.InOut' })
    }
    this.fireflies = this.add.particles(0, 0, 'firefly', {
      x: { min: 0, max: 1280 }, y: { min: 300, max: 640 },
      lifespan: 2400, speedX: { min: -18, max: 18 }, speedY: { min: -12, max: 12 },
      scale: { start: .85, end: .2 }, alpha: { start: .85, end: .1 },
      quantity: 1, frequency: 190, maxParticles: 28,
    }).setScrollFactor(0).setDepth(9)
    this.fireflies.stop()
    this.fireflies.setVisible(false)

    if (this.loopCount > 0) {
      this.secretPath = this.add.container(1850, 520).setDepth(4).setVisible(false)
      this.secretPath.add([
        this.add.ellipse(0, 0, 78, 160, 0x8db6bc, .14),
        this.add.image(0, 0, 'rune').setScale(1.7).setBlendMode(Phaser.BlendModes.ADD),
      ])
      this.forestObjects.push(this.secretPath)
    }
  }

  drawRuins() {
    const add = object => {
      object.setDepth(-1)
      this.ruinsObjects.push(object)
    }
    add(this.add.tileSprite(this.worldWidth / 2, 660, this.worldWidth, 120, 'ruins-ground'))
    for (let x = 2750; x < this.worldWidth; x += 500) {
      add(this.add.rectangle(x, 460, 55, 280, 0x3d3a33))
      add(this.add.rectangle(x, 330, 120, 24, 0x5a5447))
      add(this.add.rectangle(x - 15, 425, 5, 28, 0xa88b5d, .7))
    }
    this.exitPortal = this.add.ellipse(3700, 520, 142, 212, 0x739caa, .45).setDepth(1)
    this.exitCore = this.add.ellipse(3700, 520, 42, 128, 0xc3eeec, .25).setDepth(1)
    this.ruinsObjects.push(this.exitPortal, this.exitCore)
    this.tweens.add({ targets: [this.exitPortal, this.exitCore], alpha: .12, scaleX: 1.25, duration: 780, yoyo: true, repeat: -1 })
  }

  createActors() {
    this.heroes = [
      this.physics.add.sprite(150, 520, 'blade-sheet', 0).setDepth(5),
      this.physics.add.sprite(110, 520, 'phantom-sheet', 0).setDepth(5),
    ]
    this.heroes.forEach((hero, i) => {
      hero.setCollideWorldBounds(true).setMaxVelocity(420, 700).setDragX(900)
      hero.body.setSize(22, 52).setOffset(5, 8)
      hero.health = this.health[i]
      hero.energy = this.energy[i]
      hero.stamina = 100
      hero.staminaRegenAt = 0
      hero.combo = 0
      hero.comboAt = 0
      hero.blocking = false
      hero.formUntil = 0
      hero.attackAnimUntil = 0
      hero.hitUntil = 0
      hero.jumpCount = 0
      hero.jumpBufferedAt = 0
      hero.slideUntil = 0
      hero.wallJumpLockUntil = 0
      hero.airDashReady = true
      this.physics.add.collider(hero, this.ground)
      this.forestPlatforms.forEach(platform => this.physics.add.collider(hero, platform))
    })
    this.inactive = this.heroes[1]
    this.enemies = this.physics.add.group()

    if (this.chapter === 4 && !this.stoneBossCleared) this.spawnBoss('stoneBoss', 700)
    if (this.chapter === 5 && !this.shadowBossCleared) this.spawnBoss('shadowBoss', 700)
    if (this.chapter >= 3 && this.chapter < 4) {
      for (let i = 0; i < 4; i++) this.spawnEnemy(900 + i * 420)
    }
    if (this.chapter === 2) {
      const miniBoss = this.spawnEnemy(820)
      miniBoss.hp = 180 + this.loopCount * 12
      miniBoss.setScale(1.65)
      miniBoss.setTint(0x9d4654)
      miniBoss.isMiniBoss = true
    }
    if (this.chapter >= 2) this.spawnTrainingDummy()
  }

  createCombatEffects() {
    this.fxPools = {}
    const poolSize = this.quality === 'LOW' ? 5 : 10
    for (const style of ['inferno', 'shadow']) {
      this.fxPools[style] = Array.from({ length: poolSize }, () => {
        const sprite = this.add.sprite(0, 0, `${style}-effects`).setVisible(false).setDepth(15)
        sprite.on(Phaser.Animations.Events.ANIMATION_COMPLETE, () => sprite.setVisible(false))
        return sprite
      })
    }
    this.fxPoolIndex = { inferno: 0, shadow: 0 }
  }

  playCombatEffect(style, row, x, y, scale = 1, flipX = false) {
    const pool = this.fxPools[style]
    if (!pool) return null
    const sprite = pool[this.fxPoolIndex[style]]
    this.fxPoolIndex[style] = (this.fxPoolIndex[style] + 1) % pool.length
    sprite.stop()
    sprite.setPosition(x, y).setScale(scale).setFlipX(flipX).setAlpha(1).setVisible(true).setDepth(15)
    sprite.play(`${style}-${row}`)
    return sprite
  }

  spawnTrainingDummy() {
    if (this.trainingDummy) return
    this.trainingDummy = this.physics.add.sprite(1980, 560, 'enemy').setTint(0x97a68c).setScale(1.3).setPushable(false)
    this.trainingDummy.body.setAllowGravity(false)
    this.trainingDummy.hp = 100000
    this.trainingDummy.isTraining = true
    this.trainingDummy.hitCount = 0
    this.trainingLabel = this.add.text(1980, 502, 'TRAINING ARENA  /  E', {
      fontFamily: 'Impact', fontSize: '13px', color: '#f0d7a1', backgroundColor: '#14231ccc', padding: { x: 5, y: 3 },
    }).setOrigin(.5).setDepth(20)
    this.trainingDummy.setVisible(this.chapter === 2)
    this.trainingLabel.setVisible(this.chapter === 2)
  }

  spawnEnemy(x) {
    const enemy = this.physics.add.sprite(x, 520, 'enemy').setTint(0x7d2d3d)
    enemy.setCollideWorldBounds(true)
    this.physics.add.collider(enemy, this.ground)
    enemy.hp = 60 + this.loopCount * 8
    enemy.nextHit = 0
    enemy.setScale(1.05)
    this.enemies.add(enemy)
    return enemy
  }

  spawnBoss(texture, x) {
    this.bossDefeating = false
    this.boss = this.physics.add.sprite(x, 500, texture)
    this.boss.setCollideWorldBounds(true).setPushable(false)
    this.boss.hp = (this.chapter === 4 ? 320 : 480) + this.loopCount * 30
    this.boss.maxHp = this.boss.hp
    this.boss.phase = 1
    this.boss.nextAttack = 0
    this.boss.setTexture(texture)
    this.physics.add.collider(this.boss, this.ground)
  }

  createHud() {
    this.hud = this.add.container(24, 24).setScrollFactor(0).setDepth(50)
    this.hudBg = this.add.rectangle(0, 0, 390, 150, 0x08100f, .82).setOrigin(0)
    this.chapterText = this.add.text(18, 10, `CHAPTER 0${this.chapter + 1}  ${CHAPTERS[this.chapter]}`, { fontFamily: 'Impact', fontSize: '17px', fill: '#b9ceca', letterSpacing: 2 })
    this.heroText = this.add.text(18, 38, '01  THE BLADE', { fontFamily: 'Impact', fontSize: '14px', fill: '#70b1bd' })
    this.hudHeroIndex = 0
    this.hudHeroStage = null
    this.healthText = this.add.text(18, 64, 'HEALTH', { fontFamily: 'Impact', fontSize: '10px', fill: '#839d98' })
    this.healthBar = this.add.rectangle(74, 68, 260, 8, 0xa7c9c2).setOrigin(0)
    this.energyText = this.add.text(18, 82, 'ENERGY', { fontFamily: 'Impact', fontSize: '10px', fill: '#839d98' })
    this.energyBar = this.add.rectangle(74, 86, 260, 5, 0x5c86a7).setOrigin(0)
    this.staminaText = this.add.text(18, 96, 'STAMINA', { fontFamily: 'Impact', fontSize: '10px', fill: '#839d98' })
    this.staminaBar = this.add.rectangle(74, 100, 260, 5, 0xc3a777).setOrigin(0)
    this.objective = this.add.text(18, 114, 'Objective: Move toward the city exit', { fontFamily: 'Impact', fontSize: '11px', fill: '#9ab3ad' })
    this.progressText = this.add.text(18, 130, '', { fontFamily: 'Impact', fontSize: '10px', fill: '#77aaa3' })
    this.hud.add([this.hudBg, this.chapterText, this.heroText, this.healthText, this.healthBar, this.energyText, this.energyBar, this.staminaText, this.staminaBar, this.objective, this.progressText])
    this.mapBg = this.add.rectangle(1130, 40, 230, 28, 0x07100f, .8).setScrollFactor(0).setDepth(50)
    this.mapTrack = this.add.rectangle(1022, 40, 194, 2, 0x46635c).setOrigin(0).setScrollFactor(0).setDepth(51)
    this.mapMarker = this.add.triangle(1022, 40, 0, 8, 8, 8, 4, 0, 0xbfe5d6).setScrollFactor(0).setDepth(52)
    this.mapText = this.add.text(1022, 19, 'CITY  /  FOREST  /  RUINS', { fontFamily: 'Impact', fontSize: '10px', color: '#91aaa2' }).setScrollFactor(0).setDepth(52)
    const pauseButton = this.add.rectangle(1240, 38, 42, 30, 0x091513, .8).setScrollFactor(0).setDepth(55).setInteractive()
    this.add.text(1240, 38, 'Ⅱ', { fontFamily: 'Impact', fontSize: '16px', color: '#c4dbd3' }).setOrigin(.5).setScrollFactor(0).setDepth(56)
    pauseButton.on('pointerdown', () => this.callbacks.onPause?.())

    this.bossHud = this.add.container(640, 660).setScrollFactor(0).setDepth(50).setVisible(false)
    this.bossHudBg = this.add.rectangle(0, 0, 520, 38, 0x080809, .85).setOrigin(.5)
    this.bossName = this.add.text(-240, -19, 'STONE GUARDIAN', { fontFamily: 'Impact', fontSize: '14px', fill: '#d5cbb6' })
    this.bossBar = this.add.rectangle(-240, 3, 480, 8, 0xaaa090).setOrigin(0)
    this.bossHud.add([this.bossHudBg, this.bossName, this.bossBar])

    this.dialogue = this.add.text(640, 640, '', { fontFamily: 'Georgia', fontSize: '18px', fill: '#dfe8e5', backgroundColor: '#07100fdd', padding: { x: 18, y: 10 }, align: 'center', wordWrap: { width: 620 } }).setOrigin(.5).setScrollFactor(0).setDepth(60)
  }

  createInputs() {
    this.keys = this.input.keyboard.addKeys('A,D,S,W,UP,DOWN,SPACE,SHIFT,J,K,L,E,Q,F,I,C,R,U,Z,X,V,B,M,ONE,TWO,THREE,ESC')
  }

  createMobileControls() {
    this.mobile = {}
    const joystick = this.add.container(105, 650).setScrollFactor(0).setDepth(82)
    const joystickBase = this.add.circle(0, 0, 48, 0x091513, .72).setInteractive()
    const joystickKnob = this.add.circle(0, 0, 21, 0x9fbab4, .82)
    joystick.add([joystickBase, joystickKnob])
    joystick.setPosition(105, 650)
    let joystickPointer = null
    joystickBase.on('pointerdown', pointer => {
      if (joystickPointer) return
      joystickPointer = pointer
      joystickBase.setScrollFactor(0)
      this.updateMobileJoystick(pointer, joystick, joystickKnob)
    })
    joystickBase.on('pointermove', pointer => {
      if (pointer === joystickPointer && pointer.isDown) this.updateMobileJoystick(pointer, joystick, joystickKnob)
    })
    const releaseJoystick = pointer => {
      if (pointer !== joystickPointer) return
      joystickPointer = null
      this.resetMobileJoystick(joystick, joystickKnob)
    }
    this.input.on('pointerup', releaseJoystick)
    this.input.on('pointerupoutside', releaseJoystick)

    // Focus loss or the pause menu can swallow touch releases.
    const resetMobileInput = () => {
      joystickPointer = null
      this.resetMobileJoystick(joystick, joystickKnob)
      this.mobile.block = false
      this.mobile.jumpPressed = false
    }
    const gameEvents = this.game.events
    this.events.on(Phaser.Scenes.Events.PAUSE, resetMobileInput)
    gameEvents.on(Phaser.Core.Events.BLUR, resetMobileInput)
    gameEvents.on(Phaser.Core.Events.HIDDEN, resetMobileInput)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.events.off(Phaser.Scenes.Events.PAUSE, resetMobileInput)
      gameEvents.off(Phaser.Core.Events.BLUR, resetMobileInput)
      gameEvents.off(Phaser.Core.Events.HIDDEN, resetMobileInput)
    })

    const makeButton = (x, y, label, key) => {
      const zone = this.add.circle(x, y, 34, 0x091513, .72).setScrollFactor(0).setDepth(80).setInteractive()
      zone.label = this.add.text(x, y, label, { fontFamily: 'Impact', fontSize: '18px', fill: '#a7bbb7' }).setOrigin(.5).setScrollFactor(0).setDepth(81)
      zone.on('pointerdown', () => {
        const hero = this.heroes[this.active]
        if (key === 'interact') this.interact()
        else if (key === 'attack') this.attack(hero, this.time.now)
        else if (key === 'heavy') this.attack(hero, this.time.now, true)
        else if (key === 'special') this.special(hero)
        else if (key === 'dodge') this.dodge(hero)
        else if (key === 'jump') this.mobile.jumpPressed = true
        else if (key === 'primary') this.castPower(hero, 'primary')
        else if (key === 'secondary') this.castPower(hero, 'secondary')
        else if (key === 'aerial') this.castPower(hero, 'aerial')
        else if (key === 'uppercut') this.castPower(hero, 'uppercut')
        else if (key === 'dual') this.dualUltimate(this.time.now)
        else this.mobile[key] = true
      })
      zone.on('pointerup', () => { this.mobile[key] = false })
      zone.on('pointerout', () => { this.mobile[key] = false })
      return zone
    }
    makeButton(195, 650, '▲', 'jump')
    makeButton(900, 650, 'E', 'interact')
    makeButton(980, 650, 'H', 'heavy')
    makeButton(1060, 650, 'L', 'dodge')
    makeButton(1140, 650, 'J', 'attack')
    makeButton(1220, 650, 'K', 'special')
    makeButton(900, 584, 'C', 'block')
    this.powerControls = [
      [980, 'Z', 'primary'], [1040, 'X', 'secondary'], [1100, 'V', 'aerial'],
      [1160, 'B', 'uppercut'], [1220, 'U', 'dual'],
    ].map(([x, label, key]) => makeButton(x, 584, label, key))
    this.powerControls.forEach(control => {
      control.setVisible(false)
      control.label.setVisible(false)
    })
  }

  updateMobileJoystick(pointer, joystick, knob) {
    const { x, y, left, right } = joystickState(pointer.x - joystick.x, pointer.y - joystick.y)
    knob.setPosition(x, y)
    this.mobile.left = left
    this.mobile.right = right
  }

  resetMobileJoystick(joystick, knob) {
    knob.setPosition(0, 0)
    this.mobile.left = false
    this.mobile.right = false
  }

  createStoryFragments() {
    this.fragments = [
      { id: 'case-file', x: 620, y: 545, text: 'CASE FILE 01: the sirens began before the call.' },
      { id: 'forest-mark', x: 1660 + (this.loopCount % 2) * 90, y: 545, text: 'FOREST MARK: the trees move between loops.' },
      { id: 'stone-memory', x: 3020, y: 545, text: 'STONE MEMORY: the guardians remember you.' },
    ]
    this.fragments.forEach(fragment => {
      const marker = this.add.container(fragment.x, fragment.y).setDepth(8)
      const halo = this.add.ellipse(0, 0, 32, 32, 0x7adacb, .15)
      const glyph = this.add.rectangle(0, 0, 10, 10, 0xb8eddd).setAngle(45)
      marker.add([halo, glyph])
      this.tweens.add({ targets: marker, y: fragment.y - 8, alpha: .65, duration: 720, yoyo: true, repeat: -1 })
      fragment.marker = marker
      marker.setVisible(!this.memories.includes(fragment.id))
    })
    this.npc = this.add.container(3420, 555).setDepth(6)
    this.npc.add([
      this.add.rectangle(0, 0, 24, 42, 0x374846),
      this.add.rectangle(0, -25, 16, 16, 0x9cae9e),
      this.add.ellipse(0, -31, 30, 8, 0x80b9a2, .28),
    ])
    this.npc.setAlpha(.8)
  }

  createDossier() {
    this.dossier = this.add.container(640, 360).setScrollFactor(0).setDepth(100).setVisible(false)
    const panel = this.add.rectangle(0, 0, 520, 360, 0x07100f, .96).setStrokeStyle(2, 0x577d75)
    this.dossierText = this.add.text(-220, -158, '', {
      fontFamily: 'Impact', fontSize: '18px', color: '#c1d9d2', lineSpacing: 10,
    })
    const hint = this.add.text(-220, 147, '1 COUNTER  ·  2 HEAVY  ·  3 AWAKEN  ·  F / I CLOSE', {
      fontFamily: 'Impact', fontSize: '12px', color: '#7fa198',
    })
    const close = this.add.text(160, -158, 'CLOSE ×', { fontFamily: 'Impact', fontSize: '14px', color: '#9ebbb1' })
      .setInteractive({ useHandCursor: true })
    close.on('pointerdown', () => this.closeDossier())
    this.dossier.add([panel, this.dossierText, hint, close])
    this.moveList = this.add.container(640, 360).setScrollFactor(0).setDepth(100).setVisible(false)
    const movePanel = this.add.rectangle(0, 0, 620, 430, 0x07100f, .97).setStrokeStyle(2, 0x7358aa)
    this.moveText = this.add.text(-270, -195, '', {
      fontFamily: 'Impact', fontSize: '17px', color: '#e5dcf4', lineSpacing: 8,
    })
    const moveClose = this.add.text(205, -195, 'CLOSE ×', { fontFamily: 'Impact', fontSize: '14px', color: '#c4b0e1' })
      .setInteractive({ useHandCursor: true })
    moveClose.on('pointerdown', () => this.closeDossier())
    this.moveList.add([movePanel, this.moveText, moveClose])
  }

  toggleDossier() {
    this.dossierOpen = !this.dossierOpen
    this.dossier.setVisible(this.dossierOpen)
    this.moveList.setVisible(false)
    this.moveListOpen = false
    if (this.dossierOpen) this.physics.world.pause()
    else this.physics.world.resume()
  }

  toggleMoveList() {
    this.moveListOpen = !this.moveListOpen
    this.moveList.setVisible(this.moveListOpen)
    this.dossier.setVisible(false)
    this.dossierOpen = this.moveListOpen
    if (this.moveListOpen) this.physics.world.pause()
    else this.physics.world.resume()
    this.updateMoveList()
  }

  closeDossier() {
    this.dossierOpen = false
    this.dossier.setVisible(false)
    this.moveListOpen = false
    this.moveList.setVisible(false)
    this.physics.world.resume()
  }

  updateMoveList() {
    const awakened = this.powersAwakened
    const selected = this.active === 0 ? 'INFERNO WARRIOR' : 'SHADOW WARRIOR'
    const actions = this.active === 0
      ? ['J  Flaming fist combo (third hit launches)', 'K  Golden chain: pull / aerial launch',       'Hold Z  Charged fire projectile', 'X  Spinning flame sweep', 'V  Aerial meteor / grounded fire eruption', 'B  Fire uppercut']
      : ['J  Purple blade combo', 'K  Shadow dash with afterimages', 'Z  Shadow chain: bind a target', 'X  Shadow clones attack together', 'V  Aerial slash / ground void burst', 'B  Teleporting blade strike']
    this.moveText.setText([
      `MOVE LIST  /  ${selected}`,
      `FORM: ${awakened ? 'AWAKENED' : 'HUMAN — powers unlock in the forest'}`,
      '',
      ...actions.map(line => `${awakened ? '' : '[LOCKED]  '}${line}`),
      '',
      'SPACE / W  Jump, double jump, wall slide / wall jump',
      'SHIFT  Sprint   ·   SHIFT + S  Ground slide',
      'L  Dodge / air dash   ·   C  Block   ·   Q  Switch hero',
      'U  Dual-hero ultimate (both heroes need 40 energy)',
      'M  Move list   ·   F  Skills   ·   E  Interact / training arena',
      '',
      this.trainingMode ? `TRAINING: ${this.trainingDummy.hitCount} registered hits` : 'Find the TRAINING ARENA marker in the forest to practice.',
    ])
  }

  saveProgress(chapter = this.chapter) {
    // Late autosaves during the false-exit message must keep the new loop's checkpoint.
    if (this.loopResetPending) chapter = 0
    const savedChapter = Number.isInteger(chapter) && chapter >= 0 && chapter <= LAST_CHAPTER
      ? chapter
      : this.chapter
    const save = {
      chapter: savedChapter,
      loopCount: this.loopCount,
      memories: this.memories,
      xp: this.xp,
      level: this.level,
      abilities: this.abilities,
      weaponLevel: this.weaponLevel,
      bossCleared: this.bossCleared,
      stoneBossCleared: this.stoneBossCleared,
      shadowBossCleared: this.shadowBossCleared,
      powersAwakened: this.powersAwakened,
      difficulty: this.difficulty,
      checkpoint: savedChapter === this.chapter
        ? this.checkpoint
        : chapterCheckpoint(savedChapter),
    }
    try {
      writeSave(save)
    } catch (error) {
      console.error('Could not save SOUL DEATH progress.', error)
      this.dialogue?.setText('SAVE FAILED — PROGRESS MAY NOT BE STORED')
    }
  }

  earnXp(amount) {
    this.xp += amount
    while (this.xp >= this.level * 100) {
      this.xp -= this.level * 100
      this.level += 1
      this.weaponLevel = Math.max(this.weaponLevel, Math.floor((this.level - 1) / 2))
      this.dialogue.setText(`LEVEL ${this.level} — YOUR FORM AWAKENS`)
      this.time.delayedCall(1500, () => this.dialogue.setText(''))
    }
    this.saveProgress()
  }

  updateDossier() {
    const abilities = this.abilities.length ? this.abilities.join(', ').toUpperCase() : 'NONE — unlock with XP'
    this.dossierText.setText([
      'FIELD DOSSIER  /  THE TWO REMEMBER',
      `LOOP ${this.loopCount + 1}     LEVEL ${this.level}     XP ${this.xp}`,
      `MEMORIES ${this.memories.length}/3     WEAPON +${this.weaponLevel}`,
      '',
      `UNLOCKED: ${abilities}`,
      '1  COUNTER STANCE  —  75 XP',
      '2  HEAVY STRIKE    —  100 XP',
      `3  AWAKENED FORM   —  150 XP (LEVEL 3)`,
      '',
      'Hold C to block. Dodge just before a hit for slow motion.',
      'R activates ultimate form after the Awakened skill is learned.',
      'E inspects memories and speaks with the forest watcher.',
    ])
  }

  unlockAbility(name, cost, requiredLevel = 1) {
    if (!this.powersAwakened) {
      this.dialogue.setText('THE FOREST MUST AWAKEN YOUR POWERS FIRST')
    } else if (this.abilities.includes(name)) {
      this.dialogue.setText(`${name.toUpperCase()} IS ALREADY UNLOCKED`)
    } else if (this.xp < cost || this.level < requiredLevel) {
      this.dialogue.setText(`NEED ${cost} XP AND LEVEL ${requiredLevel}`)
    } else {
      this.xp -= cost
      this.abilities.push(name)
      this.saveProgress()
      this.dialogue.setText(`${name.toUpperCase()} UNLOCKED`)
    }
    this.updateDossier()
    this.time.delayedCall(1200, () => this.dialogue.setText(''))
  }

  setChapter(index) {
    this.chapter = index
    this.checkpoint = chapterCheckpoint(index)
    this.applyChapterEnvironment(index)
    this.chapterText?.setText(`LEVEL 0${index + 1}  ${CHAPTERS[index] || 'SOUL DEATH'}`)
    this.objective?.setText([
      'Objective: Reach the escape vehicle',
      'Objective: Lose the police and search the road',
      'Objective: Find a memory in the forest',
      'Objective: Reach the ancient ruins',
      'Objective: Defeat the Stone Guardian',
      'Objective: Defeat the Shadow Guardian',
      'Objective: Reach the exit with your memories',
    ][index] || 'Objective: Follow the clues')
    const dialogue = [
      'ELIAS: We had no choice. The car is behind the barricade.',
      'SIRENS: The city is closing in. Stay on the highway.',
      'You found a ring carved in the ancient stone: “THE NIGHT REMEMBERs”.',
      'The weapons answer you. Blue. Purple. Q — switch heroes.',
      'A voice in the stone: “The first guardian judges your fear.”',
      'The shadow splits—two heroes may be required.',
      'The exit is open. But the street outside is the same night.',
    ]
    this.dialogue.setText(dialogue[index] || 'The night is listening.')
    this.time.delayedCall(4500, () => this.dialogue.setText(''))
  }

  setQuality(quality) {
    this.quality = quality
    if (this.rainEmitter) {
      this.rainEmitter.frequency = quality === 'LOW' ? 90 : 45
      this.rainEmitter.maxParticles = quality === 'LOW' ? 32 : 80
    }
    if (this.fireflies) {
      this.fireflies.frequency = quality === 'LOW' ? 400 : 190
      this.fireflies.maxParticles = quality === 'LOW' ? 10 : 28
    }
  }

  applyChapterEnvironment(index) {
    const forest = index === 2
    const city = index === 0
    const chase = index === 1
    const ruins = index >= 3
    this.cityObjects.forEach(object => object.setVisible(city))
    this.chaseObjects.forEach(object => object.setVisible(chase))
    this.traffic.forEach(car => {
      car.body.enable = chase
      if (chase && car.body) car.setVelocityX(-180 - this.traffic.indexOf(car) * 12 + (this.loopCount % 2 ? 55 : 0))
    })
    this.ruinsObjects.forEach(object => object.setVisible(ruins))
    this.forestObjects.forEach(object => object.setVisible(forest))
    this.forestPlatforms.forEach(platform => { platform.body.enable = forest })
    this.loopRunes.forEach(rune => rune.setVisible(forest && this.loopCount > 0))
    if (this.secretPath) this.secretPath.setVisible(forest && this.loopCount > 0)
    this.forestSky.setTint(this.loopCount === 0 ? 0xffffff : this.loopCount === 1 ? 0xe7d2ef : 0xb7d2cf)
    this.forestCanopyFront.setTint(this.loopCount > 0 ? 0x9ec5c8 : 0xffffff)
    this.npc?.setVisible(forest)
    this.trainingDummy?.setVisible(forest)
    this.trainingLabel?.setVisible(forest)
    this.powerControls?.forEach(control => {
      control.setVisible(index >= 2)
      control.label.setVisible(index >= 2)
    })
    this.fireflies.setVisible(forest)
    if (forest) this.fireflies.start()
    else this.fireflies.stop()
    this.rainEmitter.setVisible(!forest || this.loopCount % 2 === 1)
    this.forestMode = forest
    this.cameras.main.setBackgroundColor(forest ? '#e99272' : index === 1 ? '#080e18' : index >= 4 ? '#120e1c' : '#091315')
    if (index >= 2 && !this.powersAwakened) {
      this.powersAwakened = true
      this.dialogue?.setText('THE MYSTERIOUS WORLD AWAKENS YOUR POWERS')
      this.saveProgress(index)
    }
  }

  update(time, delta) {
    if (this.dead) return
    if (Phaser.Input.Keyboard.JustDown(this.keys.ESC)) {
      this.callbacks.onPause?.()
      return
    }
    if (Phaser.Input.Keyboard.JustDown(this.keys.F) || Phaser.Input.Keyboard.JustDown(this.keys.I)) {
      this.toggleDossier()
      if (this.dossierOpen) this.updateDossier()
    }
    if (this.dossierOpen) {
      if (Phaser.Input.Keyboard.JustDown(this.keys.M)) {
        this.closeDossier()
        return
      }
      if (Phaser.Input.Keyboard.JustDown(this.keys.ONE)) this.unlockAbility('counter', 75)
      if (Phaser.Input.Keyboard.JustDown(this.keys.TWO)) this.unlockAbility('heavy', 100)
      if (Phaser.Input.Keyboard.JustDown(this.keys.THREE)) this.unlockAbility('awakened', 150, 3)
      return
    }
    if (Phaser.Input.Keyboard.JustDown(this.keys.M)) {
      this.toggleMoveList()
      return
    }
    this.updateForestParallax(time, delta)
    this.updateHeroes(time, delta)
    this.heroes.forEach((hero, index) => {
      if (index !== this.active) this.updateStamina(hero, time, delta)
    })
    this.collectNearbyMemory()
    this.updateEnemies(time)
    this.updateCompanion()
    this.updateBoss(time)
    this.checkChapterProgress()

    if (Phaser.Input.Keyboard.JustDown(this.keys.Q)) this.switchHero()
    if (Phaser.Input.Keyboard.JustDown(this.keys.E) || this.mobile.interact) this.interact()
  }

  updateForestParallax(time, delta) {
    if (!this.forestMode) return
    const scroll = this.cameras.main.scrollX
    this.forestParallax.forEach(({ sprite, speed }) => {
      sprite.tilePositionX = scroll * speed
    })
    this.river.tilePositionX += delta * .035
    this.waterfall.tilePositionY += delta * .12
  }

  updateHeroes(time, delta) {
    const hero = this.heroes[this.active]
    if (!hero.body) return
    this.trainingMode = Boolean(this.trainingDummy?.visible && Math.abs(hero.x - this.trainingDummy.x) < 300)
    const left = this.keys.A.isDown || this.mobile.left
    const right = this.keys.D.isDown || this.mobile.right
    const sprint = this.keys.SHIFT.isDown && hero.stamina > 0
    const down = this.keys.S.isDown || this.keys.DOWN.isDown
    hero.blocking = (this.keys.C.isDown || this.mobile.block) && hero.stamina > 0

    const moving = left !== right
    this.updateStamina(hero, time, delta, hero.blocking ? 14 : sprint && moving ? 9 : 0)
    if (hero.stamina <= 0) hero.blocking = false

    const grounded = hero.body.blocked.down || hero.body.touching.down
    if (grounded) {
      hero.jumpCount = 0
      hero.airDashReady = true
    }
    const direction = left === right ? 0 : left ? -1 : 1
    const wallSide = hero.body.blocked.left || hero.body.touching.left ? -1 : hero.body.blocked.right || hero.body.touching.right ? 1 : 0
    hero.wallSide = wallSide
    if (direction) {
      hero.setFlipX(direction < 0)
      hero.setAccelerationX(direction * (sprint ? 2400 : 1850))
      hero.setMaxVelocity(sprint ? 330 : 245, 760)
    } else {
      hero.setAccelerationX(0)
      hero.setVelocityX(Phaser.Math.Linear(hero.body.velocity.x, 0, grounded ? .28 : .12))
    }
    if (sprint && down && grounded && !hero.sliding) {
      hero.sliding = true
      hero.slideUntil = time + 520
      hero.body.setSize(22, 32).setOffset(5, 28)
      hero.setVelocityX((hero.flipX ? -1 : 1) * 360)
      this.playCombatEffect(this.active === 0 ? 'inferno' : 'shadow', 4, hero.x, hero.y + 20, .8, hero.flipX)
    }
    if (hero.sliding && time >= hero.slideUntil) {
      hero.sliding = false
      hero.body.setSize(22, 52).setOffset(5, 8)
    }
    if (hero.attackPhase && time >= hero.attackRecoverAt) hero.attackPhase = ''
    if (wallSide && !grounded && hero.body.velocity.y > 0) {
      hero.wallSliding = true
      hero.setVelocityY(Math.min(hero.body.velocity.y, 100))
    } else {
      hero.wallSliding = false
    }

    if (Phaser.Input.Keyboard.JustDown(this.keys.W) || Phaser.Input.Keyboard.JustDown(this.keys.SPACE) || this.mobile.jumpPressed) {
      hero.jumpBufferedAt = time + 140
      this.mobile.jumpPressed = false
    }
    if (hero.jumpBufferedAt >= time) {
      if (hero.wallSliding && time >= hero.wallJumpLockUntil) {
        hero.setVelocity(wallSide * -320, -470)
        hero.wallJumpLockUntil = time + 180
        hero.jumpBufferedAt = 0
        hero.jumpCount = 1
      } else if (grounded) {
        hero.setVelocityY(-520)
        hero.jumpCount = 1
        hero.jumpBufferedAt = 0
      } else if (hero.jumpCount === 1) {
        hero.setVelocityY(-470)
        hero.jumpCount = 2
        hero.jumpBufferedAt = 0
        this.playCombatEffect(this.active === 0 ? 'inferno' : 'shadow', 2, hero.x, hero.y + 24, .65)
      }
    }

    const animationPrefix = this.active === 0 ? 'blade' : 'phantom'
    let animation = `${animationPrefix}-idle`
    if (hero.dying) animation = `${animationPrefix}-death`
    else if (hero.formUntil > time) animation = `${animationPrefix}-ultimate`
    else if (hero.hitUntil > time) animation = `${animationPrefix}-hit`
    else if (hero.dodging || hero.sliding) animation = `${animationPrefix}-dodge`
    else if (hero.wallSliding) animation = `${animationPrefix}-fall`
    else if (hero.blocking) animation = `${animationPrefix}-block`
    else if (hero.attackPhase === 'windup') animation = `${animationPrefix}-windup`
    else if (hero.attackPhase === 'attack') animation = `${animationPrefix}-attack`
    else if (hero.attackPhase === 'recover') animation = `${animationPrefix}-recover`
    else if (hero.landingUntil > time) animation = `${animationPrefix}-land`
    else if (hero.body.velocity.y < -35) animation = `${animationPrefix}-jump`
    else if (hero.body.velocity.y > 35) animation = `${animationPrefix}-fall`
    else if (Math.abs(hero.body.velocity.x) > 25) animation = `${animationPrefix}-${sprint ? 'run' : 'walk'}`
    else if (this.powersAwakened) animation = `${animationPrefix}-awakened`
    hero.anims.play(animation, true)

    if (hero.wasGrounded === false && grounded) {
      hero.landingUntil = time + 180
      this.playCombatEffect(this.active === 0 ? 'inferno' : 'shadow', 4, hero.x, hero.y + 24, .48)
      if (hero.slamLanding) {
        hero.slamLanding = false
        this.playCombatEffect('inferno', 3, hero.x, hero.y + 26, 1.4)
        this.hitTargets(hero, 68, { range: 205, vertical: 140, knockback: 360, launch: -320 })
        this.cameras.main.shake(210, .009)
      }
    }
    hero.wasGrounded = grounded

    if (this.active === 0 && this.powersAwakened && Phaser.Input.Keyboard.JustDown(this.keys.Z)) {
      hero.projectileChargeAt = time
    }
    if (this.active === 0 && hero.projectileChargeAt && this.keys.Z.isDown) {
      hero.projectileCharge = Phaser.Math.Clamp(time - hero.projectileChargeAt, 0, 1400)
    }
    if (this.active === 0 && hero.projectileChargeAt && Phaser.Input.Keyboard.JustUp(this.keys.Z)) {
      this.infernoProjectile(hero, hero.projectileCharge || 0)
      hero.projectileChargeAt = 0
      hero.projectileCharge = 0
    }

    if (Phaser.Input.Keyboard.JustDown(this.keys.J) || this.mobile.attack) {
      hero.attackBufferedAt = time + 140
      this.mobile.attack = false
    }
    if (hero.attackBufferedAt >= time) {
      this.attack(hero, time)
      if (hero.attackReadyAt > time) hero.attackBufferedAt = 0
    }
    if (Phaser.Input.Keyboard.JustDown(this.keys.K) || this.mobile.special) this.special(hero)
    if (Phaser.Input.Keyboard.JustDown(this.keys.L) || this.mobile.dodge) this.dodge(hero)
    if (Phaser.Input.Keyboard.JustDown(this.keys.Z) && this.active === 1) this.castPower(hero, 'primary')
    if (Phaser.Input.Keyboard.JustDown(this.keys.X)) this.castPower(hero, 'secondary')
    if (Phaser.Input.Keyboard.JustDown(this.keys.V)) this.castPower(hero, 'aerial')
    if (Phaser.Input.Keyboard.JustDown(this.keys.B)) this.castPower(hero, 'uppercut')
    if (Phaser.Input.Keyboard.JustDown(this.keys.U)) this.dualUltimate(time)
    if (Phaser.Input.Keyboard.JustDown(this.keys.R)) this.ultimate(hero, time)

    this.heroes.forEach((other, i) => {
      if (i !== this.active) {
        other.setVelocityX(0)
        other.setVelocityY(other.body.velocity.y)
      }
    })
    this.updateHud(hero)
  }

  updateStamina(hero, time, delta, drainPerSecond = 0) {
    if (drainPerSecond > 0 && hero.stamina > 0) {
      hero.stamina = Math.max(0, hero.stamina - drainPerSecond * delta / 1000)
      hero.staminaRegenAt = time + 650
      return
    }
    if (time >= hero.staminaRegenAt) {
      hero.stamina = Math.min(100, hero.stamina + 28 * delta / 1000)
    }
  }

  updateCompanion() {
    const companion = this.heroes[this.active === 0 ? 1 : 0]
    const hero = this.heroes[this.active]
    const gap = hero.x - companion.x
    if (Math.abs(gap) > 90) companion.setVelocityX(Math.sign(gap) * 170)
  }

  attack(hero, time, forceHeavy = false) {
    if (!hero || hero.cooldown || time < (hero.attackReadyAt || 0)) return
    const heavy = (forceHeavy || this.keys.SHIFT.isDown) && this.abilities.includes('heavy') && this.powersAwakened
    if (forceHeavy && !heavy) {
      this.dialogue.setText('HEAVY STRIKE IS LOCKED')
      return
    }
    if (heavy && !this.spendStamina(hero, 24, time)) {
      this.dialogue.setText('NOT ENOUGH STAMINA')
      return
    }
    if (time - hero.comboAt > 1050) hero.combo = 0
    hero.combo = (hero.combo % 3) + 1
    hero.comboAt = time
    const combined = hero.combo === 3 && Phaser.Math.Distance.Between(hero.x, hero.y, this.heroes[1 - this.active].x, this.heroes[1 - this.active].y) < 120
    hero.attackReadyAt = time + (heavy ? 520 : 240)
    hero.attackAnimUntil = time + (heavy ? 440 : 360)
    hero.attackPhase = 'windup'
    hero.attackImpactAt = time + (heavy ? 120 : 82)
    hero.attackRecoverAt = time + (heavy ? 440 : 360)
    hero.actionBusyUntil = time + (heavy ? 430 : 290)
    hero.cooldown = true
    this.time.delayedCall(240, () => { hero.cooldown = false })
    const damage = attackDamage({ heavy, combined, combo: hero.combo, weaponLevel: this.weaponLevel })
    const facing = hero.flipX ? -1 : 1
    const style = this.active === 0 ? 'inferno' : 'shadow'
    hero.energy = Math.min(100, hero.energy + 2)
    this.energy[this.active] = hero.energy
    this.playCombatTone(this.active === 0 ? (heavy ? 72 : 145 + hero.combo * 35) : (heavy ? 190 : 260 + hero.combo * 55), heavy ? .2 : .12)
    this.time.delayedCall(hero.attackImpactAt - time, () => {
      if (!hero.active) return
      if (this.powersAwakened) {
        this.playCombatEffect(style, heavy ? 0 : hero.combo === 3 ? 6 : 0, hero.x + facing * (heavy ? 58 : 44), hero.y - 5, heavy || hero.combo === 3 ? 1.3 : .9, hero.flipX)
      } else {
        this.playCombatEffect(style, 0, hero.x + facing * 38, hero.y, .58, hero.flipX)
      }

      if (combined) {
        this.heroes.forEach(companion => { companion.energy = Math.max(0, companion.energy - 8) })
        this.playCombatEffect('inferno', 6, hero.x, hero.y - 5, 1.6)
        this.playCombatEffect('shadow', 6, this.heroes[1 - this.active].x, this.heroes[1 - this.active].y - 5, 1.5)
        this.cameras.main.shake(120, .004)
      }
      this.hitTargets(hero, damage, {
        range: heavy ? 190 : hero.combo === 3 ? 175 : 138,
        vertical: hero.combo === 3 ? 78 : 58,
        knockback: heavy ? 330 : hero.combo === 3 ? 255 : 170,
        launch: hero.combo === 3 ? -255 : 0,
      })
      hero.attackPhase = 'attack'
      this.time.delayedCall(100, () => { if (hero.active) hero.attackPhase = 'recover' })
    })
  }

  spendStamina(hero, amount, time) {
    if (hero.stamina < amount) return false
    hero.stamina -= amount
    hero.staminaRegenAt = time + 650
    return true
  }

  getCombatTargets() {
    const targets = this.enemies.getChildren().filter(enemy => enemy.active)
    if (this.boss?.active) targets.push(this.boss)
    if (this.trainingDummy?.active && this.trainingDummy.visible) targets.push(this.trainingDummy)
    return targets
  }

  hitTargets(hero, damage = this.active === 0 ? 28 : 20, options = {}) {
    const direction = hero.flipX ? -1 : 1
    const range = options.range || 145
    const vertical = options.vertical || 64
    let hitCount = 0
    this.getCombatTargets().forEach(target => {
      const forwardDistance = (target.x - hero.x) * direction
      if (forwardDistance < -18 || forwardDistance > range || Math.abs(target.y - hero.y) > vertical) return
      hitCount += 1
      if (target.isTraining) {
        target.hitCount += 1
        target.setTintFill(0xffe6ad)
        this.trainingLabel?.setText(`TRAINING  /  ${target.hitCount} HITS`)
      } else {
        target.hp -= target === this.boss ? Math.ceil(damage * .72) : damage
        target.setTintFill(this.active === 0 ? 0xffc15e : 0xd5a8ff)
      }
      const pushDirection = options.pull ? -direction : direction
      if (target.body) {
        target.setVelocityX(pushDirection * (options.pull ? 230 : options.knockback || 200))
        if (options.launch) target.setVelocityY(options.launch)
        if (options.immobilize) {
          target.aiFrozenUntil = this.time.now + options.immobilize
          target.setVelocity(0, 0)
        }
      }
      target.hitUntil = this.time.now + 180
      this.time.delayedCall(90, () => {
        if (target.active) target.clearTint()
      })
      this.playCombatEffect(this.active === 0 ? 'inferno' : 'shadow', options.impactRow ?? 6, target.x, target.y, target.isMiniBoss ? 1 : .65)
      this.hitStop(target === this.boss ? 65 : 42)

      if (!target.isTraining && target === this.boss) {
        this.updateBossHealth()
        if (target.hp <= 0 && !this.bossDefeating) this.defeatBoss()
      } else if (!target.isTraining && target.hp <= 0) {
        this.spawnCombatBurst(target.x, target.y)
        target.destroy()
        this.earnXp(30)
      }
    })
    return hitCount
  }

  hitStop(duration = 55) {
    this.physics.world.timeScale = .2
    this.hitStopUntil = Math.max(this.hitStopUntil || 0, this.time.now + duration)
    this.time.delayedCall(duration, () => {
      if (this.time.now >= this.hitStopUntil) this.physics.world.timeScale = 1
    })
    this.cameras.main.shake(70, .0025)
  }

  nearestTarget(hero, range = 450, vertical = 180) {
    const direction = hero.flipX ? -1 : 1
    return this.getCombatTargets()
      .filter(target => {
        const distance = (target.x - hero.x) * direction
        return distance >= 0 && distance <= range && Math.abs(target.y - hero.y) <= vertical
      })
      .sort((a, b) => Math.abs(a.x - hero.x) - Math.abs(b.x - hero.x))[0]
  }

  beginPower(hero, name, energyCost, cooldown) {
    if (!this.powersAwakened) {
      this.dialogue.setText('THE FOREST MUST AWAKEN YOUR POWERS FIRST')
      this.time.delayedCall(1500, () => this.dialogue.setText(''))
      return false
    }
    hero.powerCooldowns = hero.powerCooldowns || {}
    if ((!this.trainingMode && hero.energy < energyCost) || this.time.now < (hero.powerCooldowns[name] || 0)) return false
    if (!this.trainingMode) {
      hero.energy -= energyCost
      this.energy[this.active] = hero.energy
    }
    hero.powerCooldowns[name] = this.time.now + cooldown
    hero.actionBusyUntil = this.time.now + 340
    hero.attackAnimUntil = this.time.now + 300
    hero.attackPhase = 'attack'
    hero.attackRecoverAt = this.time.now + 340
    return true
  }

  special(hero) {
    if (this.active === 0) this.infernoChain(hero)
    else this.shadowDash(hero)
  }

  infernoChain(hero) {
    if (!this.beginPower(hero, 'inferno-chain', 18, 1200)) return
    const direction = hero.flipX ? -1 : 1
    const target = this.nearestTarget(hero, 520, 190)
    const endX = target ? target.x : hero.x + direction * 360
    const endY = target ? target.y : hero.y - 10
    this.playCombatEffect('inferno', 1, (hero.x + endX) / 2, (hero.y + endY) / 2, 1.15, hero.flipX)
    if (target) {
      const aerial = target.body && target.body.velocity.y !== 0
      this.hitTargets(hero, 42, {
        range: Math.abs(target.x - hero.x) + 8,
        vertical: Math.abs(target.y - hero.y) + 8,
        pull: true,
        launch: aerial ? -370 : -250,
        knockback: 240,
      })
      this.cameras.main.shake(100, .003)
    }
    this.playCombatTone(96, .24)
  }

  shadowDash(hero) {
    if (!this.beginPower(hero, 'shadow-dash', 16, 950)) return
    const direction = hero.flipX ? -1 : 1
    const startX = hero.x
    const target = this.nearestTarget(hero, 300, 100)
    const endX = target ? target.x - direction * 34 : Phaser.Math.Clamp(hero.x + direction * 250, 40, this.worldWidth - 40)
    this.spawnAfterimages(hero, startX, endX, 4)
    hero.setPosition(endX, target ? target.y : hero.y)
    this.playCombatEffect('shadow', 5, (startX + endX) / 2, hero.y, 1.05, hero.flipX)
    this.hitTargets(hero, 48, { range: target ? 95 : 60, vertical: 75, knockback: 250, impactRow: 0 })
    this.playCombatTone(310, .16)
  }

  castPower(hero, move) {
    if (!this.powersAwakened) {
      this.beginPower(hero, move, 0, 0)
      return
    }
    if (this.active === 0) {
      if (move === 'primary') this.infernoProjectile(hero)
      if (move === 'secondary') this.infernoSpin(hero)
      if (move === 'aerial') this.infernoMeteor(hero)
      if (move === 'uppercut') this.infernoUppercut(hero)
    } else {
      if (move === 'primary') this.shadowBind(hero)
      if (move === 'secondary') this.shadowClones(hero)
      if (move === 'aerial') this.shadowSlashOrVoid(hero)
      if (move === 'uppercut') this.shadowStrike(hero)
    }
  }

  infernoProjectile(hero, charge = 0) {
    const charged = charge >= 480
    if (!this.beginPower(hero, 'fire-projectile', charged ? 24 : 16, charged ? 1150 : 760)) return
    const direction = hero.flipX ? -1 : 1
    const target = this.nearestTarget(hero, 500, 140)
    const x = target ? target.x : hero.x + direction * 390
    const y = target ? target.y : hero.y - 15
    const shot = this.playCombatEffect('inferno', 2, hero.x + direction * 30, hero.y - 15, charged ? 1.45 : .9, hero.flipX)
    if (shot) this.tweens.add({ targets: shot, x, y, duration: Phaser.Math.Clamp(Math.abs(x - hero.x) * .42, 110, 340), ease: 'Cubic.Out' })
    const impactDelay = Phaser.Math.Clamp(Math.abs(x - hero.x) * .42, 110, 340)
    this.time.delayedCall(impactDelay, () => {
      const hit = target ? this.hitTargets(hero, (charged ? 88 : 48) + Math.floor(charge / 70), {
        range: Math.abs(target.x - hero.x) + 20,
        vertical: Math.abs(target.y - hero.y) + 34,
        knockback: charged ? 420 : 280,
        launch: charged ? -390 : -210,
      }) : 0
      if (!target) this.playCombatEffect('inferno', 2, x, y, .9, hero.flipX)
      if (hit) this.playCombatTone(118, .2)
    })
    this.playCombatTone(charged ? 105 : 155, .12)
  }

  infernoSpin(hero) {
    if (!this.beginPower(hero, 'flame-spin', 22, 1450)) return
    this.playCombatEffect('inferno', 4, hero.x, hero.y, 1.35)
    this.hitTargets(hero, 38, { range: 150, vertical: 104, knockback: 290, launch: -120, impactRow: 6 })
    this.cameras.main.shake(125, .004)
  }

  infernoMeteor(hero) {
    if (!this.beginPower(hero, 'meteor-slam', 24, 1700)) return
    if (hero.body.blocked.down || hero.body.touching.down) {
      this.playCombatEffect('inferno', 3, hero.x, hero.y + 35, 1.25)
      this.hitTargets(hero, 54, { range: 170, vertical: 125, knockback: 310, launch: -260 })
      this.cameras.main.shake(160, .006)
      return
    }
    hero.slamLanding = true
    hero.setVelocityY(720)
    this.playCombatEffect('inferno', 5, hero.x, hero.y - 52, 1)
  }

  infernoUppercut(hero) {
    if (!this.beginPower(hero, 'fire-uppercut', 18, 1100)) return
    hero.setVelocityY(-565)
    this.playCombatEffect('inferno', 0, hero.x + (hero.flipX ? -45 : 45), hero.y - 4, 1.35, hero.flipX)
    this.hitTargets(hero, 50, { range: 145, vertical: 135, knockback: 260, launch: -480 })
    this.cameras.main.shake(90, .003)
  }

  shadowBind(hero) {
    if (!this.beginPower(hero, 'shadow-chain', 17, 1050)) return
    const target = this.nearestTarget(hero, 420, 160)
    const direction = hero.flipX ? -1 : 1
    this.playCombatEffect('shadow', 1, target ? (hero.x + target.x) / 2 : hero.x + direction * 180, hero.y - 10, 1.15, hero.flipX)
    if (target) this.hitTargets(hero, 34, {
      range: Math.abs(target.x - hero.x) + 8,
      vertical: Math.abs(target.y - hero.y) + 8,
      immobilize: 1800,
      knockback: 0,
    })
  }

  shadowClones(hero) {
    if (!this.beginPower(hero, 'shadow-clones', 22, 1500)) return
    const direction = hero.flipX ? -1 : 1
    this.playCombatEffect('shadow', 4, hero.x + direction * 65, hero.y, 1.3, hero.flipX)
    for (const offset of [-80, 80]) {
      const clone = this.add.image(hero.x + offset, hero.y, hero.texture.key, hero.frame.name).setFlipX(hero.flipX).setAlpha(.58).setTint(0x9c6bee).setDepth(7)
      this.tweens.add({ targets: clone, x: clone.x + direction * 55, alpha: 0, duration: 300, onComplete: () => clone.destroy() })
    }
    this.hitTargets(hero, 42, { range: 260, vertical: 110, knockback: 250, impactRow: 6 })
  }

  shadowSlashOrVoid(hero) {
    if (!this.beginPower(hero, 'void-slash', 21, 1300)) return
    const airborne = !hero.body.blocked.down && !hero.body.touching.down
    const direction = hero.flipX ? -1 : 1
    if (airborne) {
      this.playCombatEffect('shadow', 0, hero.x + direction * 54, hero.y - 14, 1.3, hero.flipX)
      this.hitTargets(hero, 58, { range: 155, vertical: 130, knockback: 255, launch: -160, impactRow: 0 })
    } else {
      this.playCombatEffect('shadow', 6, hero.x, hero.y, 1.45)
      this.hitTargets(hero, 50, { range: 180, vertical: 110, knockback: 285, launch: -190, impactRow: 6 })
      this.cameras.main.shake(140, .005)
    }
  }

  shadowStrike(hero) {
    if (!this.beginPower(hero, 'void-strike', 20, 1050)) return
    const target = this.nearestTarget(hero, 380, 180)
    if (target) {
      const direction = hero.flipX ? -1 : 1
      const startX = hero.x
      const endX = target.x - direction * 32
      this.spawnAfterimages(hero, startX, endX, 3)
      hero.setPosition(endX, target.y)
    }
    this.playCombatEffect('shadow', 0, hero.x + (hero.flipX ? -45 : 45), hero.y, 1.2, hero.flipX)
    this.hitTargets(hero, 62, { range: 115, vertical: 105, knockback: 310, launch: -210 })
  }

  spawnAfterimages(hero, startX, endX, count) {
    for (let i = 0; i < count; i++) {
      const ratio = i / count
      const image = this.add.image(
        Phaser.Math.Linear(startX, endX, ratio),
        hero.y + (i % 2 ? -7 : 5),
        hero.texture.key,
        hero.frame.name,
      ).setFlipX(hero.flipX).setTint(0xa982eb).setAlpha(.58 - ratio * .2).setDepth(4)
      this.tweens.add({ targets: image, alpha: 0, duration: 240 + i * 30, onComplete: () => image.destroy() })
    }
  }

  dualUltimate(time) {
    if (!this.powersAwakened) {
      this.beginPower(this.heroes[this.active], 'dual-ultimate', 0, 0)
      return
    }
    const [first, second] = this.heroes
    if (first.energy < 40 || second.energy < 40 || time < (this.dualUltimateReadyAt || 0)) return
    first.energy -= 40
    second.energy -= 40
    this.energy[0] = first.energy
    this.energy[1] = second.energy
    this.dualUltimateReadyAt = time + 20000
    first.formUntil = time + 5000
    second.formUntil = time + 5000
    first.anims.play('blade-ultimate', true)
    second.anims.play('phantom-ultimate', true)
    const x = (first.x + second.x) / 2
    this.playCombatEffect('inferno', 6, x, first.y, 1.8)
    this.playCombatEffect('shadow', 6, x, first.y - 20, 1.8)
    this.hitTargets(this.heroes[this.active], 145, { range: 620, vertical: 250, knockback: 390, launch: -320 })
    this.cameras.main.flash(220, 244, 208, 164)
    this.cameras.main.shake(320, .012)
    this.playCombatTone(68, .42)
  }

  dodge(hero) {
    if (hero.dodging) return
    const airborne = !hero.body.blocked.down && !hero.body.touching.down
    if (airborne) {
      if (!hero.airDashReady) {
        return
      }
    }
    if (!this.spendStamina(hero, 18, this.time.now)) {
      this.dialogue.setText('NOT ENOUGH STAMINA')
      return
    }
    hero.dodging = true
    hero.dodgeAt = this.time.now
    if (airborne) {
      hero.airDashReady = false
      hero.setVelocity(hero.flipX ? -520 : 520, 0)
      this.spawnAfterimages(hero, hero.x, hero.x + (hero.flipX ? -150 : 150), 3)
    } else {
      hero.setVelocityX(hero.flipX ? -420 : 420)
    }
    hero.setAlpha(.45)
    this.spawnCombatBurst(hero.x, hero.y)
    this.time.delayedCall(airborne ? 260 : 350, () => { hero.dodging = false; hero.setAlpha(1) })
  }

  ultimate(hero, time) {
    const cooldownLeft = (hero.ultimateReadyAt || 0) - time
    let message
    if (!this.abilities.includes('awakened')) {
      message = 'UNLOCK THE AWAKENED SKILL FIRST'
    } else if (cooldownLeft > 0) {
      message = `ULTIMATE COOLDOWN: ${Math.ceil(cooldownLeft / 1000)}s REMAINING`
    } else if (hero.energy < 60) {
      message = `ULTIMATE NEEDS ${Math.ceil(60 - hero.energy)} MORE ENERGY`
    }
    if (message) {
      this.dialogue.setText(message)
      this.time.delayedCall(1400, () => {
        if (this.dialogue.text === message) this.dialogue.setText('')
      })
      return
    }
    hero.energy -= 60
    hero.ultimateReadyAt = time + 18000
    hero.formUntil = time + 7000
    hero.anims.play(`${this.active === 0 ? 'blade' : 'phantom'}-ultimate`, true)
    const style = this.active === 0 ? 'inferno' : 'shadow'
    this.playCombatEffect(style, 6, hero.x + (hero.flipX ? -100 : 100), hero.y, 1.8, hero.flipX)
    this.cameras.main.flash(180, this.active === 0 ? 255 : 152, this.active === 0 ? 149 : 106, this.active === 0 ? 55 : 255)
    this.dialogue.setText('ULTIMATE SOUL MODE — THE CURSE TREMBLES')
    this.time.delayedCall(7000, () => hero.clearTint())
    this.hitTargets(hero, 108, { range: 390, vertical: 220, knockback: 390, launch: -300, impactRow: 6 })
    this.time.delayedCall(1500, () => this.dialogue.setText(''))
  }

  spawnCombatBurst(x, y) {
    const emitter = this.add.particles(x, y, 'spark', {
      speed: { min: 35, max: this.quality === 'LOW' ? 105 : 150 }, lifespan: 280, scale: { start: .65, end: 0 },
      quantity: this.quality === 'LOW' ? 3 : 7, maxParticles: this.quality === 'LOW' ? 4 : 8, tint: [0x73cdd0, 0xc3a3e7],
    })
    emitter.explode(this.quality === 'LOW' ? 3 : 7, x, y)
    this.time.delayedCall(400, () => emitter.destroy())
  }

  playCombatTone(frequency, duration) {
    if (this.callbacks.muted) return
    const context = this.sound.context
    if (!context || context.state !== 'running') return
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    oscillator.type = 'triangle'
    oscillator.frequency.setValueAtTime(frequency, context.currentTime)
    gain.gain.setValueAtTime(.035, context.currentTime)
    gain.gain.exponentialRampToValueAtTime(.001, context.currentTime + duration)
    oscillator.connect(gain)
    gain.connect(context.destination)
    oscillator.start()
    oscillator.stop(context.currentTime + duration)
  }

  switchHero() {
    this.active = this.active === 0 ? 1 : 0
    const hero = this.heroes[this.active]
    const other = this.heroes[this.active === 0 ? 1 : 0]
    hero.setPosition(other.x + (hero.flipX ? -35 : 35), other.y)
    this.cameras.main.startFollow(hero, true, .08, .08)
    if (this.moveListOpen) this.updateMoveList()
  }

  updateEnemies(time) {
    forEachActiveEnemy(this.enemies.getChildren(), enemy => {
      if (enemy.aiFrozenUntil > time) {
        enemy.setVelocityX(0)
        return
      }
      const hero = this.heroes[this.active]
      if (enemy.hitUntil > time) return
      if (Math.abs(hero.x - enemy.x) < 300) {
        const speed = this.loopCount % 2 ? 110 : 80
        enemy.setVelocityX(Math.sign(hero.x - enemy.x) * speed)
        if (Math.abs(hero.x - enemy.x) < 42 && time > (enemy.nextHit || 0)) {
          enemy.nextHit = time + (this.difficulty === 'HARD' ? 700 : 900)
          this.damageHero(12, enemy.x)
        }
      }
    })
  }

  updateBoss(time) {
    if (!this.boss || !this.boss.active) return
    const hero = this.heroes[this.active]
    if (!this.bossHud.visible) {
      this.updateBossHealth()
      this.bossHud.setVisible(true)
    }
    this.boss.setVelocityX(Math.sign(hero.x - this.boss.x) * (this.boss.phase === 1 ? 55 : 95 + this.loopCount * 8))
    if (time > this.boss.nextAttack) {
      this.boss.nextAttack = time + (this.chapter === 4 ? 2200 : 1500)
      this.telegraphAndAttack()
    }
  }

  telegraphAndAttack() {
    const warning = this.add.rectangle(this.boss.x, 620, 150, 35, 0xb84d55, .45)
    this.tweens.add({ targets: warning, alpha: .15, duration: 450, yoyo: true, onComplete: () => {
      warning.destroy()
      const hero = this.heroes[this.active]
      if (Math.abs(hero.x - this.boss.x) < 180) {
        this.damageHero(this.chapter === 4 ? 18 : 24, this.boss.x)
      } else {
        this.cameras.main.shake(180, .008)
      }
    } })
  }

  updateBossHealth() {
    if (!this.boss) return
    if (this.boss.hp < this.boss.maxHp * .45) {
      this.boss.phase = 2
    }
    const name = this.boss.texture.key === 'stoneBoss' ? 'STONE GUARDIAN' : 'SHADOW GUARDIAN'
    this.bossName.setText(`${name}  /  PHASE ${this.boss.phase}`)
    this.bossBar.setScale(Math.max(0, this.boss.hp / this.boss.maxHp), 1)
  }

  defeatBoss() {
    if (this.bossDefeating) return
    this.bossDefeating = true
    this.dialogue.setText(this.chapter === 4 ? 'STONE GUARDIAN: The blade remembers.' : 'SHADOW GUARDIAN: There is no end beyond the exit.')
    this.tweens.add({ targets: this.boss, alpha: 0, angle: 15, scaleY: .2, duration: 1400, onComplete: () => {
      this.boss.destroy()
      this.bossHud.setVisible(false)
      this.earnXp(100)
      if (this.chapter === 4) {
        this.stoneBossCleared = true
        this.chapter = 5
        this.spawnBoss('shadowBoss', 1100)
      } else {
        this.shadowBossCleared = true
        this.bossCleared = true
      }
      this.restoreParty()
      this.callbacks.onChapter?.(this.chapter)
      this.setChapter(this.chapter)
      this.saveProgress(this.chapter)
    } })
  }

  damageHero(amount, sourceX = null) {
    if (this.dead) return
    const hero = this.heroes[this.active]
    if (hero.dodging || hero.invulnerable) {
      if (hero.dodging && this.time.now - hero.dodgeAt < 220) {
        this.physics.world.timeScale = .35
        this.time.delayedCall(360, () => { this.physics.world.timeScale = 1 })
        hero.energy = Math.min(100, hero.energy + 12)
        this.dialogue.setText('PERFECT DODGE — TIME BREAKS')
        this.cameras.main.flash(100, 160, 220, 210)
        this.time.delayedCall(750, () => this.dialogue.setText(''))
      }
      return
    }
    let damageTaken = amount
    if (hero.blocking) {
      damageTaken = Math.ceil(amount * .2)
      if (this.abilities.includes('counter')) {
        if (this.boss?.active) {
          this.boss.hp -= 35
          if (this.boss.hp <= 0) this.defeatBoss()
        }
        this.enemies.getChildren().slice().forEach(enemy => {
          if (enemy.active && Math.abs(enemy.x - hero.x) < 100) {
            enemy.hp -= 35
            if (enemy.hp <= 0) {
              enemy.destroy()
              this.earnXp(30)
            }
          }
        })
        this.updateBossHealth()
        this.cameras.main.flash(80, 120, 180, 160)
      }
    }
    this.health[this.active] = Math.max(0, this.health[this.active] - damageTaken)
    hero.health = this.health[this.active]
    hero.hitUntil = this.time.now + 260
    hero.setVelocityX(sourceX === null ? (hero.flipX ? 180 : -180) : (hero.x < sourceX ? -220 : 220))
    hero.setVelocityY(-125)
    hero.invulnerable = true
    hero.setTintFill(0xff3b58)
    this.time.delayedCall(700, () => { hero.invulnerable = false; hero.clearTint() })
    this.cameras.main.shake(100, .006)
    if (this.health[this.active] <= 0) this.restartHero()
  }

  restartHero() {
    this.dead = true
    this.heroes[this.active].dying = true
    this.heroes[this.active].anims.play(`${this.active === 0 ? 'blade' : 'phantom'}-death`, true)
    this.dialogue.setText('SOUL DEATH RESTORES YOU — checkpoint reached')
    this.time.delayedCall(900, () => {
      this.health[this.active] = 100
      this.heroes[this.active].body.reset(this.checkpoint.x, this.checkpoint.y)
      this.heroes[this.active].health = 100
      this.heroes[this.active].dying = false
      this.saveProgress()
      this.dead = false
      this.dialogue.setText('')
    })
  }

  restoreParty() {
    this.health = [100, 100]
    this.heroes.forEach((hero, index) => {
      hero.health = 100
      hero.energy = Math.min(100, hero.energy + 35)
      this.energy[index] = hero.energy
    })
  }

  updateHud(hero) {
    const stage = hero.formUntil > this.time.now ? 'ULTIMATE' : this.powersAwakened ? 'AWAKENED' : 'HUMAN'
    const heroChanged = this.hudHeroIndex !== this.active
    if (heroChanged || this.hudHeroStage !== stage) {
      this.heroText.setText(`${this.active === 0 ? '01  THE BLADE' : '02  THE PHANTOM'}  /  ${stage}`)
      if (heroChanged) this.heroText.setColor(this.active === 0 ? '#70b1bd' : '#b191d3')
      this.hudHeroIndex = this.active
      this.hudHeroStage = stage
    }
    this.healthBar.setScale(hero.health / 100, 1)
    this.energyBar.setScale(hero.energy / 100, 1)
    this.staminaBar.setScale(hero.stamina / 100, 1)
    this.progressText.setText(`LV ${this.level}  XP ${this.xp}  MEMORIES ${this.memories.length}/3  LOOP ${this.loopCount + 1}`)
    this.mapMarker.x = 1022 + (hero.x / this.worldWidth) * 194
  }

  checkChapterProgress() {
    const hero = this.heroes[this.active]
    if (this.chapter === 0 && hero.x > 950) this.advanceChapter(1)
    if (this.chapter === 1 && hero.x > 2600) this.advanceChapter(2)
    if (this.chapter === 2 && hero.x > 3550) this.advanceChapter(3)
    if (this.chapter === 3 && hero.x > 2000) this.advanceChapter(4)
    if (this.chapter === 5 && hero.x > 3550 && !this.exitTriggered) {
      this.exitTriggered = true
      this.time.delayedCall(700, () => this.resolveExit())
    }
  }

  interact() {
    if (this.time.now < (this.nextInteractAt || 0)) return
    this.nextInteractAt = this.time.now + 600
    const hero = this.heroes[this.active]
    const fragment = this.fragments.find(item => !this.memories.includes(item.id) && Phaser.Math.Distance.Between(hero.x, hero.y, item.x, item.y) < 95)
    if (fragment) {
      this.collectMemory(fragment)
      return
    }
    if (this.secretPath && Phaser.Math.Distance.Between(hero.x, hero.y, this.secretPath.x, this.secretPath.y) < 90) {
      if (this.memories.length > 0) {
        hero.setX(2200)
        this.dialogue.setText('HIDDEN PATH — THE FOREST REMEMBERS YOUR FIRST LOOP')
      } else {
        this.dialogue.setText('A MEMORY IS NEEDED TO REVEAL THE WAY THROUGH.')
      }
      this.time.delayedCall(2200, () => this.dialogue.setText(''))
      return
    }
    if (this.trainingDummy?.visible && Phaser.Math.Distance.Between(hero.x, hero.y, this.trainingDummy.x, this.trainingDummy.y) < 125) {
      this.trainingMode = true
      this.trainingDummy.hitCount = 0
      this.trainingLabel.setText('TRAINING ARENA  /  M FOR MOVES')
      this.dialogue.setText('TRAINING ARENA: Powers do not cost energy here. Use M to see both move sets.')
      this.updateMoveList()
      this.time.delayedCall(2800, () => this.dialogue.setText(''))
      return
    }
    if (Phaser.Math.Distance.Between(hero.x, hero.y, this.npc.x, this.npc.y) < 110) {
      this.dialogue.setText(this.memories.length >= 3
        ? 'WATCHER: Three memories, two guardians. Now choose the real door.'
        : 'WATCHER: The forest changes each time. Search for what it remembers.')
      this.time.delayedCall(3000, () => this.dialogue.setText(''))
    }
  }

  collectNearbyMemory() {
    const hero = this.heroes[this.active]
    const fragment = this.fragments.find(item => !this.memories.includes(item.id) && Phaser.Math.Distance.Between(hero.x, hero.y, item.x, item.y) < 55)
    if (fragment) this.collectMemory(fragment)
  }

  collectMemory(fragment) {
    this.memories.push(fragment.id)
    fragment.marker.setVisible(false)
    this.earnXp(50)
    this.dialogue.setText(fragment.text)
    this.saveProgress()
    this.time.delayedCall(2600, () => this.dialogue.setText(''))
  }

  resolveExit() {
    if (this.memories.length >= 3 && this.bossCleared) {
      this.saveProgress(LAST_CHAPTER)
      this.callbacks.onGameEnd?.('trueEscape')
    } else if (this.loopCount >= 2) {
      this.saveProgress(0)
      this.callbacks.onGameEnd?.('eternalLoop')
    } else {
      this.loopCount += 1
      this.loopResetPending = true
      this.saveProgress(0)
      this.dialogue.setText('FALSE EXIT — THE WORLD RESETS, BUT YOU REMEMBER')
      this.time.delayedCall(1300, () => this.callbacks.onGameEnd?.('falseEscape'))
    }
  }

  advanceChapter(index) {
    if (index === this.chapter + 1) {
      this.chapter = index
      this.callbacks.onChapter?.(index)
      this.restoreParty()
      this.checkpoint = chapterCheckpoint(index)
      this.heroes.forEach(h => h.setPosition(this.checkpoint.x, this.checkpoint.y))
      this.setChapter(index)
      this.saveProgress(index)
      if (index === 2) {
        this.spawnTrainingDummy()
        const miniBoss = this.spawnEnemy(820)
        miniBoss.hp = 180 + this.loopCount * 12
        miniBoss.setScale(1.65)
        miniBoss.setTint(0x9d4654)
        miniBoss.isMiniBoss = true
      }
      if (index === 4) this.spawnBoss('stoneBoss', 700)
      if (index === 5 && !this.boss?.active) this.spawnBoss('shadowBoss', 1100)
    }
  }
}
