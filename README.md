# Train Defense

A complete 2D side-scrolling tower defense game for desktop and mobile browsers, built with Phaser 3 and Vite. Protect a moving train as it crosses hostile wasteland: build weapons on the car rooftops, repair damage, raise shields, manage your money, survive 10 waves, and destroy the **Armoured War Rig** boss.

All graphics are procedural (Phaser Graphics) and all sound is synthesized with the Web Audio API — no external assets of any kind.

## Install

```bash
npm install
```

## Run locally

```bash
npm run dev
```

Then open the URL Vite prints (usually `http://localhost:5173`).

## Build

```bash
npm run build
```

Output lands in `dist/` with relative paths, so it can be hosted from any static host (including GitHub Pages).

## Preview build

```bash
npm run preview
```

## Controls

### Desktop

| Input | Action |
| --- | --- |
| Click a glowing roof slot | Open the build menu for that slot |
| Click a built module | Open upgrade / sell / target-mode menu |
| Click a train car | Open the car panel (repair / rebuild) |
| Click empty space | Close panels |
| `1` `2` `3` `4` | Abilities: Artillery, Repair All, Speed Boost, EMP |
| Artillery: press, then click a location | Call the strike on that spot |
| `P` | Pause / resume |
| `Esc` | Close panels / cancel artillery targeting |

### Mobile

Everything is touch-driven: tap slots, modules, cars, the ability buttons, and the Start Wave button. The layout scales to phone screens (Phaser FIT scaling + responsive HUD). For artillery, tap the ability and then tap a target location.

## Gameplay

### The train

The train moves automatically — you never steer it. It has five connected cars, each with its own health, armor, and build slots:

| Car | Health | Armor | Slots | Notes |
| --- | --- | --- | --- | --- |
| Engine | 500 | 6 | 1 | **If it is destroyed, you lose.** Engine damage slows the train. |
| Gun Car | 350 | 4 | 2 | Slots accept weapons only. |
| Cargo Car | 320 | 3 | 1 | Any module. |
| Repair Car | 280 | 2 | 1 | Slot accepts utility modules only (Repair / Shield). |
| Armour Car | 450 | 8 | 1 | Toughest hull. |

Cars show health bars, flash when hit, smoke when damaged, and turn dark and burning when destroyed. A destroyed car disables its slots and modules; non-engine cars can be rebuilt from the car panel for a steep price.

### Build slots and weapons

Tap an empty slot to build, a filled slot to manage. Every module has 3 upgrade levels (damage ×1.25, range ×1.1, fire rate ×1.12, +1 armor piercing per level; utility modules scale their own stats). Selling refunds 75% of everything spent on the module.

| Module | Cost | Role |
| --- | --- | --- |
| Machine Gun | $80 | Fast anti-everything; weak vs armor |
| Cannon | $130 | Heavy ground damage; cannot hit air |
| Flak Gun | $140 | Anti-air with splash (unlocks after wave 3) |
| Rocket Launcher | $220 | Slow rockets, large splash (unlocks after wave 5) |
| Laser Turret | $280 | Continuous beam, high armor piercing (unlocks after first victory) |
| Repair Module | $150 | Heals its car and neighbours over time |
| Shield Generator | $250 | Train-wide shield pool that absorbs damage first |

Weapons support six target modes: First, Closest, Strongest, Weakest, Air Priority, Ground Priority.

### Damage model

`finalDamage = max(damage + armorPiercing − targetArmor, 1)` — armored enemies shrug off pea-shooters, so bring piercing or heavy hits. Incoming train damage drains shields before hull.

### Economy

You start with **$300**. Kills pay bounties, each cleared wave pays a bonus, and repairs cost $0.5 per missing hit point. Score comes from bounties (×10), wave clears (×100), and — on victory — remaining train health (×2) and surviving cars (×250). Best score is saved in `localStorage`.

### Enemies

Ground: **Raiders** (fast melee swarm), **Bikers** (fast riders that shoot alongside), **Armoured Trucks** (long-range, armored), **Demolition Buggies** (suicide bombers that ram the train), **Tanks** (very tough, heavy cannon).

Air: **Drones** (strafing fly-bys), **Helicopters** (hover and pour fire), **Bombers** (drop heavy bombs straight onto the cars). Not every weapon can hit air — check the build cards.

Waves scale up in health, damage, speed and bounty as the mission progresses.

### Abilities

| Ability | Cooldown | Effect |
| --- | --- | --- |
| ☄ Artillery Strike | 30s | Tap a location; three shells land there |
| 🔧 Emergency Repair | 45s | All cars heal 20% of max health |
| ⚡ Speed Boost | 35s | Train sprints for 5s — pursuers fall behind |
| 🌀 EMP Blast | 40s | Stuns vehicles and aircraft for 3s |

### The boss

Wave 10 is the **Armoured War Rig** — a giant rig with its own health bar and three phases: long-range cannon fire, then raider/biker reinforcements, then ramming runs and homing missiles. Kill it to win.

## Tech Stack

- Node.js
- Vite 6
- Phaser 3 (canvas/WebGL, FIT scaling)
- Plain JavaScript (ES modules), HTML, CSS
- Web Audio API for all sound
- localStorage for saves (best score, missions completed, weapon unlocks, settings)

## Notes

No external paid assets and no art packs — every sprite is generated at boot with Phaser Graphics, and every sound is synthesized at runtime. Object pooling is used for projectiles, particles, and floating text to stay smooth on mobile.
