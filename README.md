# Starlight Cartographer

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/sanqiy/space-exploration-game-20261204/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/sanqiy/space-exploration-game-20261204/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

[make.fun — Make the best space exploration game](https://make.fun/c/best-space-exploration-game-20261204-1200)
Pot: $175 · 50 paid places · Entries close 2026-12-07 20:00 CST

**Starlight Cartographer** is a complete space exploration game that plays
offline in a desktop browser from its own files. You pilot the survey ship
*Aurora's Quill* through the uncharted Veyl Reach: one star, nine worlds, and
Haven Ring station.

Scan worlds to learn what they are, fly out to them — by hand or on
autopilot — and survey them to chart them and collect their yield: credits,
data, fuel and artifacts. Fuel is the clock: manual thrust burns it fast,
autopilot sips it, and only docking at Haven Ring (or surveying gas giants
and frost worlds) refills it. Chart all nine worlds, then dock at Haven Ring
to bring the atlas home and earn your rank, from Junior Cartographer to
Master Cartographer. Run dry in deep space and the Reach keeps you.

## Play

```sh
node serve.ts
```

Then open http://localhost:8080 — no build step, no network requests, no
libraries. Everything is plain canvas, DOM and synthesised WebAudio.

## Controls

| Input | Action |
|---|---|
| W / ↑ | Thrust (burns fuel) |
| A D / ← → | Turn |
| Click a world | Autopilot to it (click empty space for manual control) |
| SPACE or SCAN | Scan nearby worlds |
| E or SURVEY | Survey the world you arrived at |
| E or DOCK at Haven Ring | Dock: refuel to 100%; wins the game if all 9 are charted |
| Enter / LAUNCH | Start · R: play again · M: mute |

## Layout

- `main.ts` — hand-in program (Node 22, stdlib only): copies `game/` and
  `screenshots/` to the output directory and writes `dossier.json`.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `game/index.html`, `game/style.css` — page and HUD.
- `game/src/` — one module per job: `random` (seeded RNG), `world`
  (system generation), `ship` (thrust / drift / autopilot), `log` (ship's
  log), `input` (keyboard + mouse), `render` (canvas), `ui` (HUD + screens),
  `audio` (synthesised sound), `main` (loop, rules, `?shot=` presets).
- `screenshots/` — four real renders of the game's own code (1280×800).

## Screenshots

1. `1-cover.jpg` — mid-mission, parked at a gas giant with three worlds charted.
2. `2-start.jpg` — title screen.
3. `3-survey.jpg` — beside the gas giant with the scan ring out.
4. `4-victory.jpg` — the finished atlas: 9/9 charted.

## License

MIT — see `LICENSE`.
