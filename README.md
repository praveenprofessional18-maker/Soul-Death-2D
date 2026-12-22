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

## Checking saves across dev and preview

Press **Escape** during play and select **SAVE GAME**. Reload the page and select **CONTINUE** to open the saved chapter. **PLAY** starts at the first chapter. **NEW GAME** clears both the save and its backup.

If **CONTINUE** starts at the first chapter after switching from `npm run dev` to `npm run preview`, reopen the original URL in the same browser profile. Each origin (protocol, host and port) has separate `localStorage`, so different Vite ports can show different progress.

In browser developer tools, check the original site's local storage for `mystery-loop-save`. If that entry is missing or fails to decode, the game tries `mystery-loop-save-backup`. Run `node --test src/game/systems/saveData.test.js` to check recovery and legacy save migration in isolation.

## Controls

| Action | Keyboard controls |
| --- | --- |
| Move and sprint | Hold **A** for left or **D** for right. Hold **Shift** to sprint. |
| Slide | On the ground, hold **Shift** and press **S** or **↓**. |
| Jump | Press **W** or **Space**. Press again in midair to double jump or against a wall to wall jump. |
| Attack | Tap **J** once per strike. Keep strikes within 1.05 seconds of each other for a three-hit combo. |
| Heavy attack | After awakening and unlocking Heavy Strike, hold **Shift** and tap **J**. Each strike costs 24 stamina. |
| Interact | Press **E** near a memory, the forest training dummy, or the hidden path. Memories also collect automatically up close. The path requires at least one memory. |
| Restart after death | Your hero automatically returns to the checkpoint with full health. **R** activates ultimate form after awakening. |

### Other controls

- Block: hold C; dodge / air dash: L
- Inferno Warrior (after awakening): K fire chain, hold Z to charge a projectile, X spin, V meteor slam, B uppercut, R ultimate form
- Shadow Warrior (after awakening): K shadow dash, Z bind, X clones, V aerial slash / void burst, B teleport strike, R ultimate form
- Dual-hero ultimate: U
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
