# sky-pictures

Draws the painted skies of the 3D Containers screen into `extension/containers/`: the milky way and the nebulae of the Kaspresky Space look, and the clouds of the Eclipse look. Each sky is six square pictures of 1024 pixels, one for each side of a box round the camera, so there are 18 files named `sky-<name>-<side>.webp`, 7.6 MB together.

It also draws one planet of the Kaspresky Space look as it stands in its first moment: `planet-common.webp`, 1024 pixels, 24 KB. The screen shows it until the real planet's shader program is built.

Last, it draws the screen's first view as plain pictures, `view-<look>-common.webp` (the fluid look's walls take the game colour, so those have its hue in their name too): 8 files of 3456 x 1440 pixels, 0.7 MB together. One stands behind the screen from its first moment until the 3D is drawn over it.

Only the Common container has a planet and first views here (`OPENS_ON` in `src/container_kinds.ts`): the lobby's button always opens the screen on it, and no other can be picked until everything is loaded. Coming back from the shop, or by a link in the news, the screen can open on another one: its first view is then Common's for a moment, and its planet comes once it is built.

Until 2026-12-23 the extension painted the skies itself on every visit, and the planets came late. Their shader programs take Windows seconds to build when the browser does not have them stored yet, and the screen stayed black for that long. The skies never change, and a planet always starts in the same pose, so now they are ready pictures. The tools here are not part of the extension and never ship in the zip; only the pictures do. They never commit.

## When to run them

When anything in the empty background changes, as the first views show all of it: the look of a sky, a planet, the eclipse, the fluid room or the floor, the place where the camera rests, or the game colours. For the skies and the planets that means: the shader texts in `skies.mjs`, the noise and the places of things in the sky, which `skies.mjs` takes from `src/containers_3d_deep_sky.ts` and `src/containers_3d_space.ts` (the stars and the sky's own shader need them too), or a planet's shader text, colour or numbers in `src/containers_3d_space.ts` (`PLANETS`, `SPACE_TUNE`) and `FIRES` in `src/containers_3d_room.ts`. Without a new run the planet would jump to its new look once its program is built. A game update never needs a new run.

## Steps

1. Once, make a Python environment outside the project with the three packages it needs:

   ```
   python -m venv C:\sky-python
   C:\sky-python\Scripts\pip install moderngl numpy pillow
   ```

2. From the repo folder, after `npm install`:

   ```
   node scripts/sky-pictures/make.mjs C:\sky-python\Scripts\python.exe
   ```

   It draws the 19 pictures and then the 8 first views on the graphics card and packs them. It reads each side of a sky back and stops if one differs from what was drawn. Then it prints the total size.
3. `npm run check` (it checks that the 18 sides are there, packed without loss, and at most 10 MB together, that the planet is there with its clear edges, and that every look and game colour has its first view), reload the extension and look at the Eclipse and Kaspresky Space looks.

## The files

- `skies.mjs`: the shader texts of the three skies, and the planet's taken from `src/`.
- `make.mjs`: gives them, and the six cameras of three.js, to the drawing script.
- `draw.py`: draws and packs the skies and the planet.
- `views.mjs`: takes the first views from the extension's own room (`src/containers_3d_room.ts`), so there is nothing to keep in step by hand.
- `views.py`: draws and packs them.

## Why WebP without loss

The fourth channel of the milky way is dust, not how clear a point is, and the sky is nearly black, so a small mistake in a number shows. Tried on 2026-12-23: PNG 12.8 MB and WebP without loss 7.8 MB are exact (7.6 MB in the final files); every smaller WebP and AVIF with loss moved 7 to 14% of the space look's pixels by more than 1 of 255.

The planet is bright and shown for a moment only, so it is packed with loss (quality 92).
