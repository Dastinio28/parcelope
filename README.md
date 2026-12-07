# Parcelope

A free 3D rooftop courier game for the browser. You play Lopi, a courier in spring-loaded sneakers, running, jumping and zipping across the rooftops of Port Pastel to deliver parcels. It runs on PC, phone, tablet and gamepad, with no download and no account, and works offline once loaded.

**Play:** [parcelope-web.web.app](https://parcelope-web.web.app)

| Home | Run (desktop) | Run (phone) |
|---|---|---|
| ![Home](docs/screenshots/chromium-desktop-home.png) | ![Run](docs/screenshots/chromium-desktop-run.png) | ![Phone](docs/screenshots/chromium-phone-run.png) |

## Goal

Build a 3D game that feels good on a mid-range phone as well as on a desktop, loads instantly, and generates everything in code: no 3D model files, no audio files.

## Features

- Levels with star ratings, an endless mode, a daily challenge shareable as a `?d=` link, and ghost replays of previous runs.
- Missions, achievements and a cosmetic shop; everything unlocks by playing.
- Tutorial, French and English.
- Keyboard, touch and gamepad input, with automatic quality tiers.
- Procedural city, character, sky and particles built with three.js primitives.
- Synthesised music and sound effects with Web Audio oscillators.
- Installable and playable offline through a service worker; progress saved locally after every event, with an export code.

## Architecture

Client-only, about 7,800 lines of JavaScript in ES modules connected by an event bus:

```
src/core/         loop, input, events, seeded RNG, quality tiers, storage
src/game/         world, run logic, camera/view, tutorial
src/lib3d/        procedural buildings, props, sky, light, particles, character (lopi.js)
src/audio/        Web Audio engine, music, sound effects
src/progression/  levels, missions, achievements, shop, save
src/ui/           screens, HUD, settings, shop (DOM built with createElement, no innerHTML)
```

Security and delivery: a strict Content Security Policy with Trusted Types, no inline scripts or styles, no `eval`, all assets self-hosted (no CDN), and cache headers tuned in `firebase.json`. Rendering was optimised from about 263k to 73k triangles per frame.

## Tech stack

three.js 0.187, Vite 8, plain JavaScript, Web Audio API, Service Worker, Firebase Hosting.

## Getting started

```powershell
npm install
npm run dev       # http://localhost:5310
npm run build     # production build + service worker generation
npm run preview   # http://localhost:5311
node src/progression/selftest.mjs   # progression unit checks
```

## Quality assurance

Three rounds of cross-device QA were run with Playwright on Chromium desktop, Chromium phone emulation and WebKit tablet emulation. The QA scripts and evidence are kept outside this repository; there is no automated test command in `package.json` yet.

## Status

Complete and live. Known gaps: no visible pause button on desktop, no new mechanics after the sixth delivery, no account sync or global leaderboard.

## Future work

- Global leaderboard for the daily challenge.
- New traversal mechanics in later levels.
- Automated test command and CI.

Design documents (in French): [Architecture](docs/ARCHI.md) · [Game design](docs/GDD.md)

## License

No license has been granted: all rights reserved. Parcelope is an independent game, not affiliated with any other publisher.
