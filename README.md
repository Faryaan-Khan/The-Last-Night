# The Last Night

[![Check](https://github.com/Faryaan-Khan/The-Last-Night/actions/workflows/check.yml/badge.svg)](https://github.com/Faryaan-Khan/The-Last-Night/actions/workflows/check.yml)
[![Release](https://img.shields.io/github/v/release/Faryaan-Khan/The-Last-Night)](https://github.com/Faryaan-Khan/The-Last-Night/releases)

![Midnight over Kuala Lumpur, seen from behind a man in a long black cape](docs/screenshots/v0.3.0/04-midnight.jpg)

The portfolio of [Faryaan Khan](https://github.com/Faryaan-Khan), told as one night: Kuala Lumpur, New Year's Eve, the last minute before midnight. You scroll, the camera moves, and what looks like a story turns out to be about its author.

This is version 0.3 of my portfolio and continues from [versions 0.1 and 0.2](https://github.com/Faryaan-Khan/portfolio), which stay online at [faryaan-khan.github.io/portfolio](https://faryaan-khan.github.io/portfolio/).

## Where it stands

Two scenes: the penthouse, from the window to the first clue, and the painting with what is behind it. The hidden lab and the ending are still to come. What is planned is in the [open issues](https://github.com/Faryaan-Khan/The-Last-Night/issues), what changed is in the [changelog](CHANGELOG.md).

| | |
| --- | --- |
| ![The countdown on the towers](docs/screenshots/v0.3.0/03-countdown.jpg) | ![Le Morne, behind the painting](docs/screenshots/v0.3.0/06-le-morne.jpg) |
| ![The gold pocket watch](docs/screenshots/v0.3.0/07-the-watch.jpg) | ![The vault, with empty places for certificates](docs/screenshots/v0.3.0/09-the-vault.jpg) |

## Certificates, trophies and medals

They are listed in [src/keepsakes.json](src/keepsakes.json). Put a picture of a certificate in `public/b/keep/`, then set `title`, `from`, `date` and `image` (such as `b/keep/name.webp`) on one of the entries. The first eight hang on the wall, the rest lie in the drawer. An entry without a picture shows an empty certificate that keeps its place.

## Pace and menu

How fast the film may go at each moment is one table in [src/pace.ts](src/pace.ts). The parts in the menu are the lines of `#parts` in [index.html](index.html): a name, and in `data-at` the place in the film where it starts.

## Subtitles

Each subtitle is a `.line` in [index.html](index.html): `data-in` and `data-out` are its place in the film, `data-light` (`sea` or `lamp`, city gold without it) is the light its letters take. [src/subtitles.ts](src/subtitles.ts) writes them in.

## How it is made

| Part | Made with |
| --- | --- |
| The page | TypeScript, Vite and three.js, with hand-written GLSL shaders |
| The city | Python and Blender (Cycles), built from real building outlines in Overture Maps |
| Fireworks, facade shows, rain, reflections | Computed live on the graphics card |
| Music and sound | Synthesised in Python and cut from CC0 recordings of real fireworks, sea, clockwork, locks and doors, mixed live with the Web Audio API |

The heavy light is worked out beforehand, so the browser only has to add what moves. The page also lowers its own resolution step by step if a computer cannot hold full speed.

## Run it

```sh
npm install
npm run dev
```

`npm run build` checks the types and writes the site to `dist`. To watch a released version without building it, run `docker run --rm -p 8080:80 ghcr.io/faryaan-khan/the-last-night` and open `localhost:8080`, or serve the zip attached to a [release](https://github.com/Faryaan-Khan/The-Last-Night/releases) with any web server.

Rebuilding the city itself is described in [tools/blender](tools/blender/README.md).

## Credits

See [CREDITS.md](CREDITS.md).
