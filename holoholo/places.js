// Every stop on the island. lon/lat are real; dx/dz nudge a model off the road in game units.
// guess:true marks spots whose real location still needs a local's word.
export const TOWNS = [ // name, lon, lat, houses, radius
  ['Kailua-Kona', -155.992, 19.642, 46, 95], ['Hilo', -155.082, 19.715, 64, 120], ['Waimea', -155.668, 20.022, 26, 70], ['Hāwī', -155.834, 20.237, 14, 42], ['Kapaʻau', -155.80, 20.233, 10, 36],
  ['Honokaʻa', -155.465, 20.077, 16, 50], ['Laupāhoehoe', -155.232, 19.985, 8, 45], ['Honomū', -155.115, 19.872, 9, 40], ['Pāhoa', -154.95, 19.495, 18, 50], ['Keaʻau', -155.037, 19.622, 12, 48],
  ['Volcano Village', -155.237, 19.432, 12, 48], ['Pāhala', -155.478, 19.203, 9, 45], ['Nāʻālehu', -155.586, 19.062, 11, 45], ['Ocean View', -155.763, 19.10, 9, 55], ['Captain Cook', -155.905, 19.495, 16, 60],
  ['Kealakekua', -155.922, 19.523, 13, 45], ['Holualoa', -155.952, 19.622, 11, 40], ['Waikoloa Village', -155.79, 19.94, 14, 55], ['Kawaihae', -155.83, 20.037, 7, 30], ['Kalapana', -154.972, 19.362, 5, 26],
  ['Pāpaʻikou', -155.093, 19.79, 7, 36], ['Mountain View', -155.108, 19.55, 8, 50],
];
export const PLACES = [
  { id: 'kona', n: 'Kailua-Kona', lon: -155.9965, lat: 19.6395, m: 'kona', t: 'Old seaside town with a stone church, a royal palace and the best sunsets on the block.' },
  { id: 'airport', n: 'Kona Airport', lon: -156.038, lat: 19.737, m: 'airport', t: 'Thatched-roof gates on a lava field. You can smell the plumeria from the plane.' },
  { id: 'hilton', n: 'Hilton Waikoloa', lon: -155.8874, lat: 19.9247, m: 'hilton', t: 'Trams, canal boats and a lagoon. There may be an elevator that goes a bit too high.' },
  { id: 'queens', n: 'Queens’ Marketplace', lon: -155.8735, lat: 19.9135, m: 'market', t: 'Shopping, ukulele and shave ice, on the way to the beach.' },
  { id: 'hapuna', n: 'Hāpuna Beach', lon: -155.823, lat: 19.991, m: 'beach', t: 'Half a mile of white sand. Bring a towel and a floaty.' },
  { id: 'heiau', n: 'Puʻukoholā Heiau', lon: -155.8218, lat: 20.0256, m: 'heiau', t: 'The great stone temple of Kamehameha I, on the Hill of the Whale. Watch for humpbacks offshore.' },
  { id: 'kohala', n: 'North Kohala', lon: -155.86, lat: 20.252, m: 'wind', t: 'Green hills, big wind and quiet old sugar towns.' },
  { id: 'pololu', n: 'Pololū Valley', lon: -155.7338, lat: 20.2035, m: 'lookout', t: 'The end of the road, and the start of the sea cliffs.' },
  { id: 'waimea', n: 'Waimea & Parker Ranch', lon: -155.665, lat: 20.02, m: 'boot', t: 'Paniolo country. Cows, fog, and one very large boot.' },
  { id: 'waipio', n: 'Waipiʻo Valley', lon: -155.5915, lat: 20.1165, m: 'waipio', t: 'The Valley of the Kings. The way down is very, very steep.' },
  { id: 'honokaa', n: 'Honokaʻa', lon: -155.4644, lat: 20.074, m: 'malasada', t: 'Hot malasadas. Eat them before you drive, sugar gets everywhere.' },
  { id: 'laupahoehoe', n: 'Laupāhoehoe Point', lon: -155.236, lat: 19.989, m: 'lighthouse', t: 'Wild surf on a leaf of lava.' },
  { id: 'akaka', n: 'ʻAkaka Falls', lon: -155.1527, lat: 19.8545, m: 'falls', big: 1, t: 'A 442-foot ribbon of water in the rainforest.' },
  { id: 'hilo', n: 'Hilo', lon: -155.072, lat: 19.7265, m: 'banyan', t: 'Banyan trees, the farmers market and a little rain to keep it green.' },
  { id: 'rainbow', n: 'Rainbow Falls', lon: -155.111, lat: 19.7195, m: 'falls', bow: 1, t: 'Waiānuenue. Come on a sunny morning and you will see why.' },
  { id: 'kaumana', n: 'Kaūmana Caves', lon: -155.1307, lat: 19.688, m: 'cave', t: 'A lava tube from the 1881 flow that nearly reached Hilo.' },
  { id: 'pahoa', n: 'Lava Tree', lon: -154.9023, lat: 19.4837, m: 'lavatree', t: 'Lava hugged the ʻōhiʻa trees here and left stone statues behind.' },
  { id: 'pohoiki', n: 'Pohoiki', lon: -154.842, lat: 19.4585, m: 'pohoiki', t: 'A brand-new black sand beach from 2018, with warm ponds behind it.' },
  { id: 'flame', n: 'Eternal Flame', lon: -154.952, lat: 19.436, m: 'flame', guess: true, t: 'A little fire that never goes out. Good for marshmallows.' },
  { id: 'kalapana', n: 'Kalapana', lon: -154.9707, lat: 19.3615, m: 'market', t: 'Live music at the end of the road, next to the newest land there is.' },
  { id: 'winery', n: 'Volcano Winery', lon: -155.2848, lat: 19.4456, m: 'winery', t: 'Grapes, guava and honey wine, grown on a volcano. The gecko is driving.' },
  { id: 'nahuku', n: 'Nāhuku Lava Tube', lon: -155.2389, lat: 19.4138, m: 'cave', t: 'A river of lava once ran through here. Now it is ferns and drips.' },
  { id: 'kilauea', n: 'Kīlauea', lon: -155.262, lat: 19.402, m: 'none', t: 'Home of Pele. Best seen after dark, when the whole crater glows.' },
  { id: 'holei', n: 'Hōlei Sea Arch', lon: -155.0978, lat: 19.2948, m: 'arch', t: 'The bottom of Chain of Craters Road, where lava stopped the highway.' },
  { id: 'temple', n: 'Wood Valley Temple', lon: -155.4685, lat: 19.2673, m: 'temple', t: 'A quiet Buddhist temple in the trees above Pāhala. Peacocks included.' },
  { id: 'punaluu', n: 'Punaluʻu Black Sand Beach', lon: -155.5045, lat: 19.1365, m: 'blacksand', t: 'Black sand, coconut palms and napping honu. Give the turtles plenty of room.' },
  { id: 'naalehu', n: 'Nāʻālehu', lon: -155.5861, lat: 19.0613, m: 'malasada', t: 'Sweet bread from the southernmost bakery in the USA.' },
  { id: 'southpoint', n: 'South Point', lon: -155.681, lat: 18.9135, m: 'wind', t: 'Ka Lae, as far south as the fifty states go. Hold on to your hat.' },
  { id: 'greensand', n: 'Papakōlea Green Sand Beach', lon: -155.6475, lat: 18.938, m: 'greensand', t: 'Sand made of olivine, like tiny green glass gems.' },
  { id: 'honaunau', n: 'Puʻuhonua o Hōnaunau', lon: -155.9095, lat: 19.421, m: 'hale', t: 'The place of refuge. Reach it, and all is forgiven.' },
  { id: 'cook', n: 'Captain Cook Monument', lon: -155.9325, lat: 19.4825, m: 'monument', t: 'A white obelisk on Kealakekua Bay, with spinner dolphins out front.' },
  { id: 'bluehole', n: 'Blue Hole', lon: -155.948, lat: 19.476, m: 'bluehole', guess: true, t: 'Deep, round and very blue. Your floaty can handle it.' },
  { id: 'coffee', n: 'Kona Coffee Country', lon: -155.952, lat: 19.6225, m: 'coffee', t: 'Morning sun, afternoon clouds, perfect beans.' },
  { id: 'manta', n: 'Manta Ray Bay', lon: -155.9675, lat: 19.5595, m: 'manta', night: true, t: 'At night the lights bring plankton, and the plankton brings giants.' },
  { id: 'maunakea', n: 'Mauna Kea', lon: -155.469, lat: 19.8232, m: 'summit', t: 'Sacred summit, 13,803 feet up. Tread lightly and look at the stars.' },
  { id: 'maunaloa', n: 'Mauna Loa Observatory', lon: -155.5765, lat: 19.5363, m: 'domes', t: 'The longest CO₂ record on Earth lives on the biggest active volcano on Earth.' },
  { id: 'saddle', n: 'Saddle Road', lon: -155.4655, lat: 19.688, m: 'saddle', t: 'The road between two giants. People say it is full of secrets.' },
];
// Secret elevators: drive onto the glowing pad.
export const LIFTS = [
  { lon: -155.4685, lat: 19.681, n: 'the Saddle Road elevator' },
  { lon: -155.8905, lat: 19.9215, n: 'the Hilton elevator' },
  { lon: -155.247, lat: 19.428, n: 'the Volcano elevator' },
];
// Shown with a curly mark because the display font has no true ʻokina glyph.
for (const p of PLACES) { p.n = p.n.replace(/ʻ/g, '‘'); p.t = p.t.replace(/ʻ/g, '‘'); }
for (const t of TOWNS) t[0] = t[0].replace(/ʻ/g, '‘');
