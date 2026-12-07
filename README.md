# Harbour Lights — Street Cup Final

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/AgentQ-bot/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/AgentQ-bot/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

An original 2D canvas soccer game for the make.fun best-soccer-game bounty.
No libraries, no network requests, no build step — static files under `game/`.

**Harbour Lights vs Riverside Rovers**, 5-a-side, one 90-minute match
compressed into 150 seconds. Passing, shooting, stamina, player switching,
and AI opponents that press, pass and shoot; both keepers guard their line
and dive at shots. The crowd bounces when the ball crosses the line.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` statically).

- **WASD / arrows** — move the controlled player (gold ring)
- **J** — pass (toward your facing, or toward the click)
- **K** — shoot at goal
- **Shift** — sprint (drains stamina; tired legs run slower)
- **Q** — switch to another player
- **Click** — pass toward the cursor; click inside the goal to shoot at it
- **Enter** — kick off · **R** — play again after full time

Out of play the game restarts itself: throw-ins, corners and goal kicks.
The clock runs 0'–90'; at the whistle the full-time screen shows the
result, the scorers and the match stats.

## Layout

- `game/index.html` — the page; `game/src/main.js` — the game loop
- `game/src/config.js` — pitch, teams, timings, tuning
- `game/src/state.js` — match state and squads
- `game/src/input.js` — keyboard and mouse intents
- `game/src/physics.js` — ball, goals, restarts
- `game/src/ai.js` — pressing, passing, shooting, keepers
- `game/src/render.js` — pitch, crowd, players, scoreboard
- `game/src/audio.js` — synthesized whistle, kicks and cheers (WebAudio)
- `game/src/shots.js` — staged states for the maker's screenshots
- `main.ts` — the hand-in program (Node 22 stdlib only)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## Handing in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see `LICENSE`.
