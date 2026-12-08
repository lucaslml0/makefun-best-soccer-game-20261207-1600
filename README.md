# makefun-best-soccer-game-20261207-1600

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/lucaslml0/makefun-best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/lucaslml0/makefun-best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Riverside Strikers: a fast top-down 2D street-soccer match, five-a-side, two minutes on the clock — pass, sprint, shoot and beat the keeper.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 and press Space to kick off. Beat Dockside Rovers before the full-time whistle — the results screen shows the score, shots, possession and the best player, and Space starts a rematch.

## Controls

- **WASD / arrows** — run (hold **Shift** to sprint; sprinting drains stamina)
- **Space** — pass to the most open teammate in your aim direction
- **Click** — shoot toward the mouse (hold to charge for a harder shot)
- **P** — pause · **M** — mute

## Screenshots

The four shots in `screenshots/` are real renders of this game in headless Chrome (`?shot=start|play|end|goal&seed=1`), taken with `node tools/shots.mjs`, which also play-tests the match with real keys and mouse.

---

<sub>Entered on [make.fun](https://make.fun/?ref=w8dfntsk&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
