# nova-drift

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/yuzzally/nova-drift/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/yuzzally/nova-drift/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

NOVA DRIFT — an original neon arena shooter for make.fun's `best-arcade-game-20261201-2000` bounty ($100). Pilot the last drift-ship through escalating waves of the swarm: chasers hunt you, weavers strafe, shooters fire back, splitters burst into minis. Chain kills to raise your combo multiplier, grab spread / rapid / shield / extra-life power-ups, and see how many waves you can survive on 3 lives.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static server). No network, no build step, no files beyond `game/`.

- **WASD / arrows** — thrust. **Mouse** — aim. **Hold click or Space** — fire (Space auto-aims at the nearest foe, so the game is fully playable keyboard-only).
- **P** pause · **M** mute · **R** restart after game over · **Enter / click** start.
- Kills within 2.5 s chain your combo: every 5 chained kills raises the score multiplier, up to x8. Clearing a wave pays a bonus of 500 × wave.
- Power-ups drop from destroyed enemies: **S** spread shot (12 s), **R** rapid fire (10 s), **H** shield (absorbs one hit), **+** extra life (rare).

## Run it

```sh
node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the kit's `vendor/makefun-game.ts` (unchanged). Set `MAKEFUN_OUTPUT_DIR` to choose where it writes.

## Files

- `game/index.html` + `game/src/` — the game, plain ES modules, no library: `config` (tuning), `random` (seeded RNG), `world` (simulation, waves, scoring), `render` (canvas + HUD + screens), `input` (keyboard + mouse), `audio` (synthesised WebAudio), `shots` (deterministic screenshot staging), `main` (loop + screens)
- `screenshots/` — 4 real renders of the game (title, wave-2 fight, wave-4 swarm, game over)
- `main.ts` — the hand-in program
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `LICENSE` — MIT

---

<sub>Entered on [make.fun](https://make.fun/?ref=fsk7668w&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
