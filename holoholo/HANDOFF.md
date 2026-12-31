# Holoholo Big Island: handoff

Give this file to a new Claude chat so it can carry on. It covers what the game is, what the owner wants next, and how the code works.

## Where things are

- **Playable game (private to the owner):** https://claude.ai/artifact/37ECW4awxtK3E4gN21PNt7
- **Code:** https://github.com/kurtashes/3d-model-hosting, branch `claude/blissful-maxwell-aotst4`, folder `holoholo/`. It is not merged to the main branch and has no pull request.
- If the chat cannot reach GitHub, attach these from the folder: `index.html`, `main.js`, `world.js`, `models.js`, `places.js`, `audio.js`, `data/roads.json`, `data/heights.json` (1 MB).

## What the owner wants

The owner is from the Big Island. In the order they said it:

1. A fun, pretty 3D game with a bit of a pixel-art look and big sunsets, driving the main roads of the Big Island.
2. Toy proportions, not one-to-one scale. Cute and fun.
3. Specific places: the volcano, manta rays at night, Hilton Waikoloa, Queens' Marketplace, Saddle Road, Kohala, Kona, South Point, Captain Cook, Volcano Winery, the Eternal Flame, the Buddhist temple, turtles at the black sand beach, the green sand beach, Pohoiki, and "anything you can think of".
4. Corrections: the hole you jump into is at **South Point** and is called South Point (not "Blue Hole"). The Eternal Flame is **at Volcano**.
5. Easier to drive, steer and avoid things.
6. Drive wherever you want, all over the island, with more recognizable things.
7. **It's about exploring memories.**
8. **Less Super Mario / Nintendo, a bit more nostalgic.** This changes item 2: keep the toy scale, lose the arcade feel.
9. **Focus on beauty and quality.**

They also shared a video: **"25 Words to Make Your AI Game Look Better"** by Stefan 3D AI, https://www.youtube.com/watch?v=YKhldkWFodg. Only the title and channel could be read here, so its actual list of words is unknown. It fits item 9: it is about naming the visual qualities you want. Ask the owner to paste the transcript or the 25 words, then apply them to the look.

Until then, these are common terms for the same job, matched to this game. They are Claude's own picks, **not** taken from the video:

| Ask for | What it means here |
|---|---|
| Color grading | One warm, faded palette over the whole picture |
| Golden hour, rim light | Low sun that outlines palms, cars and roofs |
| Atmospheric perspective | Far hills go paler and bluer; Mauna Kea fades into haze |
| Ambient occlusion | Soft dark where things meet the ground, so they stop looking pasted on |
| Bloom, light shafts | A gentle glow around the sun, lanterns and lava |
| Film grain, vignette | An old-photo finish, kept light |
| Subsurface glow | Leaves that light up when the sun is behind them |
| Color variation | No two trees or lawns the same flat green |
| Silhouette, focal point | Each place reads at a glance, with one clear thing to look at |

## Status

**Done and checked in a test browser**
- Real coastline, elevation and main roads; 57 stops; day and night; rain near Hilo; traffic and animals.
- Three vehicles, touch and gamepad support, map with fast travel, passport.
- Driving help (can be switched off in Passport): follows the road when you let go, leans away from obstacles, slows for bends. In a test holding only the gas on 21 roads, the car was off the road 6% of the time. In a forest test, bumps fell from 37 to 8.
- Off-road is nearly as fast as the road, with flower trails out in the wild.
- 21 everyday stops (farmers market, bayfront canoes, ball field, old theatre, sugar mill, little blue church...) plus roadside fruit stands, mailboxes, laundry lines, bus stops and old trucks.
- **Memories:** press B or "+ Memory" to name a spot, write what happened and add a photo. It becomes a lantern sign in the world, on the map and in the passport. It survived a reload in testing.

**Not started: the main next job**
- The nostalgic look. The game still has its bright arcade style.

**Not tested**
- Speed on a real graphics card or phone, the sound (nobody has listened to it), and a real gamepad.

**Known rough spots**
- Queen K coral writing is too small to read from the road.
- Hilo stops crowd together, so signs and stamp rings overlap.
- Hiʻilawe Falls was hard to see on approach; check its placement in the valley.
- Kolekole, Kīholo and Onekahakaha share one pavilion model and deserve their own.
- Houses and trees can hide the car when you leave the road in town.
- Memories live only in that browser's localStorage. They do not sync, and clearing browser data loses them. Artifact storage (a database capability) would fix this.
- Some positions are approximate, because models are pulled next to the nearest road. The Eternal Flame and the South Point hole are the right area, not surveyed spots.

## Suggested next steps

These are proposals, not things the owner has approved.

1. **Color and light.** Softer, warmer, slightly faded, like an old print: lift the blacks, lower saturation, add warm highlights, light grain and a gentle vignette. Do it in the final shader first, since that changes everything at once.
2. **Take the arcade out.** Remove or hide pink beacon columns, spinning flowers, speed readout, boost flames and big pop-up text. Use thinner, quieter type and paper-like cards. Consider a person or no driver instead of the gecko; ask first.
3. **Slow it down.** Lower top speed, softer camera, quieter music, longer golden hour.
4. **Hand-finish a few places** before adding any more. Ask the owner which ones matter most: home, school, beach, where the family ate.
5. **Lead with memories.** Make the first thing on screen an invitation to place one.

## How the code works

Plain ES modules, no build step. Three.js 0.170.0 loads from jsDelivr through an import map. Serve the folder over HTTP (opening the file directly will not work).

| File | What it holds |
|---|---|
| `index.html` | Page, HUD, panels and all CSS |
| `main.js` | Rendering, time of day, driving, camera, pickups, stamps, memories, HUD |
| `world.js` | Terrain, roads, sea, sky, plants, towns, landmark models |
| `models.js` | Cars, plants, houses, animals, and the `Kit` shape builder |
| `places.js` | Every stop, town and secret elevator |
| `audio.js` | Synthesised music and effects |
| `data/` | `heights.json` (elevation grid, tenths of a unit) and `roads.json` |

**Where to change things**
- Overall look: the `post` shader in `main.js` (outline, dither, color steps, saturation).
- Time-of-day colors: the `SKY` table in `main.js`. Start hour is `hour = 17.1`.
- Ground colors: `col` and `groundColor()` in `world.js`. Sky and clouds: `SKYFN` and `sky()`.
- Pixel size: `PX` in `main.js`.
- Driving feel: `drive()` and `help()` in `main.js`.
- Add a stop: one line in `places.js` with real lon/lat and a model name `m` from `MODELS` in `world.js`. `m: 'none'` means no model, `scenery: true` means no stamp or sign, `night: true` means after dark only.

**Good to know**
- 24 units = 1 km, heights exaggerated about 2.7 times. `proj(lon, lat)` gives world x, z. North is -z, east is +x.
- `hAt(x, z)` is terrain height. `ground(x, z, y)` also includes ramps and cloud decks.
- `window.game` exposes the player, world, `tick()` and `render()` for testing from the console.
- Saves use the localStorage key `holoholo-v1`. Keep the key and place ids so existing stamps and memories still load.
- **Hawaiian spelling:** the first font (Baloo 2) drew kahakō over the wrong letters, so the game uses Nunito. Nunito lacks a true ʻokina, so names are shown with a curly ‘ instead. Check both marks if the font changes.
- Treat sacred places with respect: no pickups or jokes at heiau, and gentle wording for Mauna Kea and Pele.

## Credits to keep

Roads © OpenStreetMap contributors (ODbL), via Overture Maps. Elevation: Terrain Tiles on AWS (Mapzen, USGS). Shown at the bottom of the passport.
