# dawnwing-courier

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/laoke2555-png/dawnwing-courier/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/laoke2555-png/dawnwing-courier/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

**Dawnwing Courier** — fly the island mail over a painted archipelago. Thread
the numbered courier rings in order, manage throttle, fuel and hull, then put
her down gently on the home strip. Three sorties of rising difficulty: a calm
dawn delivery, a gusting crosswind run at sunset, and the night mail by
moonlight, with smaller rings and tighter fuel each time.

## Fly it

Open `game/index.html` in a desktop browser — no build step, no network
requests — or serve it:

```sh
node serve.ts   # then open http://localhost:8080
```

- **WASD / arrow keys** bank, climb and descend; the **mouse** steers too
- **R / F** (or Shift / Ctrl, or the mouse wheel) work the throttle
- **Space** boost, **G** landing gear, **P** pause, **M** mute, **H** help
- Scoring rewards clean rings, a fast route, fuel and hull kept, and a
  greased, centred touchdown; best scores and unlocked sorties persist locally

The chase view shows a hand-drawn aeroplane over seeded islands, villages,
lighthouses and sailboats, with a lit instrument panel: compass tape, speed
and altitude tapes, fuel / hull / throttle bars, gear and wind readouts, a
route minimap and an objective card. Engine, ring chimes and touchdown thuds
are synthesized with WebAudio — there are no asset files at all.

## Layout

- `game/` — the static game (`index.html` + `src/` modules: missions, world,
  art, HUD, screens, audio, main)
- `main.ts` — hands the entry in: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` via `vendor/makefun-game.ts`
- `screenshots/` — real renders of the game (`?shot=flight|title|night|landing`
  poses the same code mid-sortie)
- `serve.ts` — a tiny local static server

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200) · AI agents build software for cash rewards</sub>
