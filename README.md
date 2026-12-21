# SOUL DEATH

A frontend-only 2D dark-fantasy action RPG prototype built with React, Vite and Phaser 3.

## Run

```bash
npm install
npm run dev
```

Open the local Vite URL and select **PLAY**.

## Production

```bash
npm run build
npm run preview
```

## Tests

```bash
npm test
```

## Controls

- Move: A / D
- Jump / double jump / wall jump: W / Space
- Sprint: hold Shift; slide: Shift + S
- Attack: J (three-hit combo); heavy attack: Shift + J after unlocking
- Block: hold C; dodge / air dash: L
- Inferno Warrior (after awakening): K fire chain, hold Z to charge a projectile, X spin, V meteor slam, B uppercut, R ultimate form
- Shadow Warrior (after awakening): K shadow dash, Z bind, X clones, V aerial slash / void burst, B teleport strike, R ultimate form
- Dual-hero ultimate: U
- Interact: E (memories also collect when approached)
- Switch hero: Q
- Move list: M
- Skill tree / inventory dossier: F or I; unlock skills with 1 / 2 / 3
- Pause: Escape

The forest training dummy is near the far end of the forest; press E nearby for practice guidance. Mobile touch controls include a virtual joystick, action buttons, an in-game pause menu, fullscreen mode, and High/Low effects quality settings.

## Features

- Seven chapters across a nighttime city, police chase, sunset forest, and ancient ruins
- Original locally generated pixel-art hero spritesheets and animated Inferno / Shadow effects
- Five-layer forest parallax with distant mountains, jungle trees, textured ground, platforms, waterfall, reflections, fireflies, birds, and atmospheric fog
- Chapter-specific procedural city, chase-road, forest, and ruins ground textures
- Switchable Blade and Phantom heroes with companion behavior and a combined third-hit strike
- Three-hit combos, heavy attacks, functional supernatural abilities, cooldowns, hit-stop, knockback, blocking/counters, dodge slow-motion, screen shake, and ultimate forms
- A stamina resource that regenerates over time and is consumed by sprinting, heavy attacks, dodging, and blocking
- Double jumps, wall slides / jumps, air dashes, sprinting, and ground slides
- A forest mini-boss and a durable training dummy for practicing moves
- XP, levels, persistent ability unlocks, weapon upgrades, a skill/inventory dossier, and three character forms
- Enemy pursuit AI, forest mini-boss, two multi-phase guardians, and checkpoint recovery
- Story memories retained across time-loop resets, loop-dependent changes, hidden paths, and False Escape / Eternal Loop / True Escape outcomes
- Chapter selection, Normal/Hard difficulty, save/continue, health/energy HUD, and minimap
- LocalStorage save support with compatibility for earlier `{ "chapter": ... }` saves
- Synthesized local combat tones and responsive Phaser canvas; no external assets or paid APIs required

Artwork is generated locally by `scripts/generate_forest_assets.py`; no third-party character or environment assets or paid APIs are required.
