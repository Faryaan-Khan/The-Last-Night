# Rebuilding the pictures

Python 3.13 with `bpy`, `numpy`, `scipy`, `pillow`, `pyarrow`, `s3fs` and `shapely`. Run everything in this folder.

1. `python fetch.py` downloads the map data for central Kuala Lumpur.
2. `python signs.py path/to/fonts` draws the sheet of roof signs: real names on the buildings that carry them, set in open-licensed type (Varela Round, Montserrat, Cinzel, Josefin Sans and Marcellus, from Fontsource) instead of copied logos. `towers.py` holds the well-known towers, modelled from photographs. `PASS=base python city.py 5632 16` renders the city. `PASS=id` marks which wall of which building every pixel shows, so the live light shows stop exactly at each building's edge; it also writes `festive.json` and `walls_out.json`, which go to `src/` as `festive.json` and `walls.json`. `PASS=show` renders only the lamps that change colour, and `PASS=flash` renders what fireworks in three places would light up. `CROP=-9,11,-20,24` (degrees west, east, down, up) renders only a part, to try something quickly.
3. `python finish.py` adds haze and glow and writes the web files. `python sky.py ../../public/a/` then makes the smooth copy of the sky.
4. `python places.py` writes the positions of the facades and towers used by the page.
5. `python interior.py 2048 48` bakes the penthouse, and `python lightmaps.py` writes its light for the page. `python score.py` makes the music and rain, and `python shells.py <folder>` cuts the fireworks from real recordings. `python silver.py <folder>` makes the sound of the name being written and `python tick.py <folder>` the countdown.
6. `python lagoon.py photo.jpg day.png` and `python strokes.py day.png ../../public/a/painting.webp` paint Le Morne.
7. `python still.py` path trace the decanter, tumblers and leather box, and `python stillweb.py <folder>` packs them for the page.
8. `python figure.py picture.png ../../public/a/` cuts out the figure and works out where rim light lands. `python body.py ../../public/a/` then gives him a body: depth, the way every point faces and the light the folds let in. The hair was redrawn on the head of the same picture before cutting out.

Building positions and outlines are real. Heights are recorded for the best-known towers and estimated for the rest.

The towers in `towers.py` follow photographs on Wikimedia Commons for their outline, crown, cladding and sign. Those photographs are reference only and none of them is part of the site. Signs that no photograph confirms are left off.
