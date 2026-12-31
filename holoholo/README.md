# Holoholo Big Island

A toy-sized, pixel-styled 3D driving game around the Big Island of Hawaiʻi. No build step: serve this folder over HTTP and open `index.html` (Three.js loads from jsDelivr).

- `main.js` driving, camera, light, rules, HUD
- `world.js` terrain, roads, sea, sky, plants, towns, landmark models
- `models.js` cars, plants, houses, animals
- `places.js` every stop, town and secret elevator (edit this to move or add places; `guess: true` marks unconfirmed locations)
- `audio.js` synthesised music and effects
- `data/heights.json` elevation grid in tenths of a unit, vertically exaggerated
- `data/roads.json` main roads, simplified for toy scale

Data credits: elevation from Terrain Tiles on AWS (Mapzen/Tilezen; USGS and others). Roads © OpenStreetMap contributors, ODbL, via the Overture Maps Foundation.
