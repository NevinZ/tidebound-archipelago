# Tidebound Archipelago 《潮汐群岛》

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/NevinZ/tidebound-archipelago/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/NevinZ/tidebound-archipelago/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

An open-world sailing adventure in a single offline web page. You captain a
little brig across a hand-drawn procedural sea chart — 3800×2800 world units,
far larger than the screen — visiting six distinct islands: **Port Haven**
(red roofs, docks and a harbour bell), **Emberfall** (a smoking volcano with
lava rivers), **Frostveil** (snow peaks and pines), **Bamboo Hollow** (a
swaying bamboo grove and jade pond), **Dunehaven** (golden dunes, cacti and a
half-buried temple gate) and the **Mushroom Shoals** (giant violet mushrooms
that glow after dark).

## The voyage

1. **Light the five lighthouses** on the outlying islands — sail close and
   press **E**, or nose right up to the rocks. Each throws a pillar of light
   skyward, then sweeps twin beams across the water.
2. **Gather 8 star shells** from the sixteen glittering in the shallows and
   buoy channels. They chime higher as your count grows, and blaze at night.
3. **Slip through the storm ring** that closes over the homeward route —
   thread the calm gap in its swirling band, or boost straight through.
4. **Sail home to Port Haven** and dock for the settlement card: voyage time,
   shells gathered, reef bumps, and a one-to-three-star captain's rating.

Along the way: turning inertia and a foam wake, reefs that bite, buoy-marked
safe channels, a minimap with a pulsing objective, an edge-of-screen
direction arrow, a slow day/night cycle with dusk colours and stars, passing
rain squalls, drifting clouds with shadows, gulls, and tiny WebAudio harbour
sounds (bell, shell plinks, reef thuds) — all procedural, zero external
assets, zero network requests.

## Controls

| Input | Action |
| --- | --- |
| WASD / arrow keys | Sail (the brig swings her bow to the compass direction) |
| Shift | Boost — more canvas, punch through storm water |
| E | Light a lighthouse when close |
| R | Restart the voyage |
| Enter / click | Set sail from the title; sail again after finishing |
| Touch drag | Virtual joystick under your thumb |

## Run it

```sh
node serve.ts          # then open http://localhost:8080
```

Or just open `game/index.html` in a browser — it works fully offline.
Screenshot staging for the four dossier frames lives at
`?shot=cover`, `?shot=lighthouse`, `?shot=night`, `?shot=finish`; each stages
a real moment of the same simulation and renderer.

The make.fun entry point is `main.ts` (Node 22+, standard library only): it
copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with the vendored library in `vendor/`.

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html` — the page (inline styles, no external assets)
- `game/src/world.js` — the chart: islands, lighthouses, shells, reefs, buoys
- `game/src/render.js` — all procedural Canvas painting and the HUD
- `game/src/main.js` — simulation, quest chain, storm ring, rating
- `game/src/input.js` — keyboard and touch joystick
- `game/src/audio.js` — WebAudio bleeps, no audio files
- `screenshots/` — four real 1280×800 frames of the game
- `main.ts`, `vendor/makefun-game.ts` — make.fun dossier entry point

MIT licensed; see `LICENSE`.
