# Snow maker

A 3D design site for children. They choose a snowflake or a snowman, pull its parts into shape, watch it print layer by layer, and download a 3MF file that opens in Bambu Studio (A1, 0.4 mm nozzle, PLA, 5% infill, no supports) or an STL. The snowman prints as a body with a push-in hat, nose and arms, which children paint and put together.

- `index.html` is the whole site in one file. It works offline and sends no data anywhere: names and designs stay in the browser.
- **Class plate** (on the front page) puts many children's 3MF files on one print bed, with a map of whose is whose. Files are read in the browser and never uploaded.
- **Standard fit:** every snowman, whatever its size, has the same holes and pegs, so any hat, nose or arm fits any body. The sizes are in `FITTING` at the top of the snowman part of `src/engine.js`; change `gap` there to make every fit looser or tighter.
- **Saving:** the design being worked on is saved in the browser after every change and comes back after a refresh. **My saves** keeps up to 24 copies.
- `src/` holds the source. After a change, run `python src/build.py` to rebuild `index.html`.
- `node src/test.js flake 25` and `node src/test.js man 12` check that random designs make solid, one-piece print files.

Uses [earcut](https://github.com/mapbox/earcut) (ISC License, © Mapbox) and the [Fredoka](https://fonts.google.com/specimen/Fredoka) typeface (SIL Open Font License).
