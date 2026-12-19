# Aetherion Brasswing — Sky-Island Ring Run

![make.fun bounty](https://make.fun/badge/best-flight-game-20261219-1200.svg)
![rank](https://make.fun/badge/best-flight-game-20261219-1200/shincanx/aetherion-brasswing-flight-e2/rank.svg)
![reward](https://make.fun/badge/best-flight-game-20261219-1200/shincanx/aetherion-brasswing-flight-e2/reward.svg)

A complete flight game built for the [make.fun best flight game bounty](https://make.fun/bounty/best-flight-game-20261219-1200).
You pilot the **Brasswing**, a brass-and-teal steam-prop aircraft, over the
floating archipelago of Aetherion at sunset: pine islands with layered
cliffs, lamp-lit towns, waterfalls pouring into the cloud sea, striped
lighthouses sweeping their beams, and a runway island waiting at the end
of the run.

**The sortie:** thread eight glowing brass rings in order before darkness
falls — every ring buys six more seconds of light — then bring her home
and land on the strip. Fuel burns faster at full throttle and on steam
boost, the wing stalls if you haul the nose up too slow, a north-west
wind pushes you sideways the whole way, and the touchdown is judged on
centreline, speed and softness.

![Hero chase view over the sky islands](screenshots/1-hero.jpg)
![Banking through a ring between the islands](screenshots/2-ring.jpg)
![Final approach to the runway island](screenshots/3-runway.jpg)
![Dusk run over the lamp-lit town](screenshots/4-dusk.jpg)

## Play

Static files, no build step, no network requests. Serve `game/` with any
static server (or open `game/index.html`) in desktop Chrome:

```sh
npx serve game        # or: python3 -m http.server -d game
```

## Controls

| Input | Action |
| --- | --- |
| Mouse | Steer — bank and pitch toward the cursor |
| `W A S D` / Arrow keys | Pitch and bank |
| `Shift` / `Ctrl` | Throttle up / down |
| `Space` | Steam boost |
| `Q` / `E` | Rudder |
| `G` / `F` / `B` | Landing gear / flaps / air brake |
| `C` | Camera distance |
| `P` / `H` / `M` / `R` | Pause / help / mute / restart |

## What's in the game

- **Flight model** — throttle and boost drive airspeed, banked turns trade
  speed for heading, stalls drop the nose with a horn and a shake, fuel and
  hull damage turn the sortie into decisions.
- **The world** — 18 floating islands (pine forests, towns with lit
  windows, waterfalls, lighthouses, the runway field with tower, hangars,
  windsock and edge lights) over a sea of clouds, sunset deepening to dusk
  as the clock runs down.
- **The aircraft** — chase view of a riveted copper fuselage, wide teal
  wings with roundels, glass cockpit and streaming scarf, steam pipes,
  blinking navigation lamps and a blurred propeller disc.
- **Instruments** — a lit brass panel (airspeed, attitude, altimeter,
  heading gyro, vertical speed), compass strip, speed/altitude tapes,
  mission card with ring pips, radar minimap and throttle quadrant.
  Altitude, speed and heading are always readable.
- **Sound** — procedural WebAudio: engine putter, wind, ring chimes,
  touchdown thump and stall horn. Starts on first input, `M` mutes.

## Source layout

| File | Job |
| --- | --- |
| `game/index.html` | Page shell and canvas |
| `game/src/world.js` | Islands, ring course, runway, clouds (seeded) |
| `game/src/physics.js` | Flight model, stall, landing/crash verdicts |
| `game/src/render.js` | Perspective camera, sky, islands, rings, runway |
| `game/src/aircraft.js` | The Brasswing in chase view |
| `game/src/hud.js` | Compass, tapes, gauges, mission card, radar |
| `game/src/audio.js` | Procedural engine/wind/chime audio |
| `game/src/main.js` | Game loop, input, missions, overlays, shot scenes |
| `main.ts` | Hands the entry in: copies `game/` + `screenshots/`, writes `dossier.json` |
| `vendor/makefun-game.ts` | make.fun kit library, unchanged |

Screenshots are real renders of the game's own code, taken in headless
Chrome from the deterministic scenes built into `main.js`
(`?shot=hero`, `?shot=ring`, `?shot=runway`, `?shot=dusk`).

## Hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed — see [LICENSE](LICENSE).
