# The Last Night

The portfolio of [Faryaan Khan](https://github.com/Faryaan-Khan), told as one night: Kuala Lumpur, New Year's Eve, the last minute before midnight. You scroll, the camera moves, and what looks like a story turns out to be about its author.

This is version 0.3 of my portfolio and continues from [versions 0.1 and 0.2](https://github.com/Faryaan-Khan/portfolio), which stay online at [faryaan-khan.github.io/portfolio](https://faryaan-khan.github.io/portfolio/).

## Where it stands

It is an early test: one scene, the penthouse, from the window to the first clue. The script, the hidden lab and the ending are still to come.

## How it is made

| Part | Made with |
| --- | --- |
| The page | TypeScript, Vite and three.js, with hand-written GLSL shaders |
| The city | Python and Blender (Cycles), built from real building outlines in Overture Maps |
| Fireworks, facade shows, rain, reflections | Computed live on the graphics card |
| Music and sound | Synthesised in Python and cut from CC0 recordings of real fireworks, mixed live with the Web Audio API |

The heavy light is worked out beforehand, so the browser only has to add what moves. The page also lowers its own resolution step by step if a computer cannot hold full speed.

## Run it

```sh
npm install
npm run dev
```

`npm run build` checks the types and writes the site to `dist`. Rebuilding the city itself is described in [tools/blender](tools/blender/README.md).

## Credits

See [CREDITS.md](CREDITS.md).
