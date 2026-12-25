/* Plant guides: spacing, timing, families and what each one looks like.
   gap/rows/height/depth are inches, days is days to maturity.
   start = weeks from seed to transplant. out = weeks from the last frost, [from, to], negative is before it.
   fall = weeks before the first frost, [from, to], negative is after it. */
const Plants = (() => {
const categories = ['Vegetables', 'Herbs', 'Flowers', 'Fruit', 'My plants']
const sources = {
  veg: ['UGA Extension · Vegetables', 'https://site.extension.uga.edu/colquittag/files/2025/05/B577PlantingChart.pdf'],
  herb: ['UGA Extension · Herbs', 'https://fieldreport.caes.uga.edu/publications/B1170/herbs-in-southern-gardens/'],
  flower: ['Purdue Extension · Annual flowers', 'https://ag.purdue.edu/department/hla/extension/extension-publications-library/ext-pubs/ho-99-w.html'],
  timing: ['UNH Extension · When to plant', 'https://extension.unh.edu/resource/growing-vegetables-when-plant-your-vegetable-garden-fact-sheet'],
  berry: ['Iowa State Extension · Small fruit spacing', 'https://yardandgarden.extension.iastate.edu/article/1996/4-5-1996/frutspce.html'],
  bramble: ['Penn State Extension · Brambles', 'https://extension.psu.edu/planting-nutrition-harvest-postharvest-care-of-brambles-in-home-gardens'],
  tree: ['Illinois Extension · Fruit tree spacing', 'https://extension.illinois.edu/fruit-trees/planting'],
  orchard: ['UMaine Extension · Fruit tree spacing', 'https://extension.umaine.edu/fruit/growing-fruit-trees-in-maine/spacing/'],
  cut: ['UC Master Gardeners · Cut flowers', 'https://ucanr.edu/media/272286'],
  snap: ['UMass Extension · Cut flowers', 'https://www.umass.edu/agriculture-food-environment/greenhouse-floriculture/fact-sheets/field-grown-annuals-for-cut-flowers'],
  bulb: ['Cornell Extension · Spring bulbs', 'https://s3.amazonaws.com/assets.cce.cornell.edu/attachments/75407/The_Culture_Of_Spring_Flowering_Bulbs.pdf'],
  sprout: ['Oregon State Extension · Days to sprout', 'https://extension.oregonstate.edu/catalog/soil-temperature-conditions-vegetable-seed-germination'],
  roots: ['UC Master Gardeners · Watering by root depth', 'https://ucanr.edu/node/163980'],
  greens: ['High Mowing · Time to sow', 'https://www.highmowingseeds.com/blog/time-to-sow-a-gardeners-guide'],
  nourse: ['Nourse Farms · Plant spacing', 'https://www.noursefarms.com/blogs/news/plants-need-personal-space-too']
}
const all = []
function add(cat, src, name, gap, more) { all.push({ name, gap, cat, src, ...more }) }
const veg = (...a) => add(0, 'veg', ...a), herb = (...a) => add(1, 'herb', ...a), flower = (...a) => add(2, 'flower', ...a)
const C = 'cabbage', N = 'nightshade', L = 'bean', U = 'squash', R = 'carrot', O = 'onion', B = 'beet'

veg('Tomato', '30–36', { days: '70–85', rows: '36–48', family: N, start: [6, 8], out: [1, 5], how: 'set', look: ['bush', { fruit: '#cf3f2c', size: 2.5, n: 5 }], aliases: 'tomatoes cherry tomatoes roma beefsteak' })
veg('Lettuce', '10–12', { days: '60–85', rows: '24–30', depth: '½', family: 'lettuce', start: [4, 5], out: [-4, 0], how: 'set', fall: [8, 5], look: ['rosette', { a: '#8fb344', b: '#c5da7c', ruffle: 1 }], aliases: 'romaine butterhead salad greens' })
veg('Carrot', '2–3', { days: '70–80', rows: '24', depth: '½', family: R, out: [-3, 6], fall: [12, 9], look: ['feather', { a: '#5f8f3c', core: '#e07b2c' }] })
veg('Cucumber', '36–48', { days: '60–65', rows: '42–60', depth: '1½', family: U, out: [1, 6], look: ['vine', { fruit: '#3f7a38', rx: 5, ry: 1.8 }] })
veg('Pepper', '18–24', { days: '65–80', rows: '30', family: N, start: [8, 10], out: [2, 6], how: 'set', look: ['bush', { fruit: '#d9a01f', long: 1, n: 4 }], aliases: 'bell peppers jalapeno chili' })
veg('Bush bean', '2–4', { days: '50–60', rows: '36', depth: '1–1½', family: L, out: [0, 8], look: ['bush', { fruit: '#9cc35a', long: 2, n: 4, trio: 1 }], aliases: 'green beans' })
veg('Pole bean', '6–12', { days: '65–75', rows: '36', depth: '1–1½', family: L, out: [0, 8], look: ['bush', { fruit: '#6f9d3f', long: 2, n: 6, trio: 1 }], aliases: 'runner beans' })
veg('Lima bean', '3–4', { days: '65–75', rows: '24–30', depth: '1–1½', family: L, out: [2, 6], look: ['bush', { fruit: '#cfd99a', long: 2, n: 4, trio: 1 }], aliases: 'butter beans' })
veg('Beet', '2', { days: '55–65', rows: '24–30', depth: '1', family: B, out: [-4, 4], fall: [10, 7], look: ['rosette', { a: '#5c8240', b: '#7f9d50', rib: '#a02a52', n: 7, core: '#8b2447' }], aliases: 'beetroot' })
veg('Broccoli', '14–18', { days: '60–80', rows: '30', family: C, start: [4, 6], out: [-4, 0], how: 'set', fall: [12, 9], look: ['head', { a: '#6f9584', head: '#3f7148', bumpy: 1 }] })
veg('Cabbage', '12', { days: '65–80', rows: '30', family: C, start: [4, 6], out: [-4, 0], how: 'set', fall: [12, 9], look: ['head', { a: '#7fa88c', head: '#b8d2a2' }] })
veg('Cantaloupe', '42–48', { days: '80–90', rows: '48–72', depth: '1½', family: U, start: [3, 4], out: [2, 5], look: ['vine', { fruit: '#d9b377', rx: 3.6, ry: 3.3, net: 1 }], aliases: 'melon muskmelon' })
veg('Cauliflower', '12–18', { days: '55–60', rows: '36', family: C, start: [4, 6], out: [-2, 1], how: 'set', fall: [12, 9], look: ['head', { a: '#86a981', head: '#f6efd9', bumpy: 1 }] })
veg('Collard', '8–16', { days: '55–70', rows: '30', depth: '½', family: C, start: [4, 6], out: [-4, 2], how: 'set', fall: [12, 8], look: ['rosette', { a: '#4f7f5c', b: '#6d9a72', rib: '#dfe8c8', n: 7 }], aliases: 'collard greens' })
veg('Corn', '12–18', { days: '80–100', rows: '36–42', depth: '2', family: 'corn', out: [0, 5], look: ['strap', { a: '#6f9a3d', n: 7, w: 1.7, ear: '#ecc344' }], aliases: 'sweet corn popcorn' })
veg('Eggplant', '30–36', { days: '75–90', rows: '36', family: N, start: [8, 10], out: [2, 6], how: 'set', look: ['bush', { fruit: '#50294f', long: 1, n: 3, big: 1 }], aliases: 'aubergine' })
veg('Kale', '10', { days: '50–70', rows: '36', depth: '½', family: C, start: [4, 6], out: [-4, 2], how: 'set', fall: [12, 8], look: ['rosette', { a: '#3f6e58', b: '#6c977a', ruffle: 1, n: 8 }] })
veg('Mustard greens', '1', { days: '40–50', rows: '24', depth: '½', family: C, out: [-5, 0], fall: [8, 5], look: ['rosette', { a: '#96b53d', b: '#b8cc62', ruffle: 1, n: 6 }], aliases: 'mustard' })
veg('Okra', '6', { days: '55–60', rows: '36–42', depth: '1', family: 'okra', out: [2, 6], look: ['bush', { fruit: '#f1dd83', size: 2.4, n: 2, lobed: 1 }] })
veg('Onion', '3–4', { days: '100–120', rows: '12–24', depth: '¾', family: O, start: [8, 10], out: [-4, -1], how: 'set', look: ['strap', { a: '#7aa06a', n: 6, w: 1, core: '#c98f4f' }], aliases: 'onions scallions shallots' })
veg('Garden pea', '1', { days: '60–80', rows: '30', depth: '1½–2', family: L, out: [-6, -3], fall: [10, 8], look: ['bush', { fruit: '#fbf8ea', size: 1.7, n: 4, pale: 1 }], aliases: 'peas pea snap peas snow peas english peas' })
veg('Southern pea', '4–6', { days: '60–70', rows: '36', depth: '1½–2', family: L, out: [2, 8], look: ['bush', { fruit: '#b99ccf', size: 1.7, n: 3, trio: 1 }], aliases: 'cowpeas black eyed peas field peas' })
veg('Irish potato', '10–14', { days: '70–90', rows: '30–36', depth: '5', family: N, out: [-2, 3], look: ['bush', { fruit: '#efe9f5', size: 1.8, n: 4, eye: '#e2b83b' }], aliases: 'potatoes potato' })
veg('Sweet potato', '12', { days: '90–150', rows: '42', family: 'sweet potato', out: [2, 6], how: 'set', look: ['vine', { leaf: '#6d8a45', bare: 1 }], aliases: 'sweet potatoes yam' })
veg('Radish', '1', { days: '25–30', rows: '18', depth: '½', family: C, out: [-5, 4], fall: [6, 3], look: ['rosette', { a: '#7ba349', b: '#96b963', n: 5, core: '#d23d5c' }], aliases: 'radishes' })
veg('Spinach', '1–2', { days: '40–45', rows: '18–24', depth: '¾', family: B, out: [-6, -2], fall: [8, 4], look: ['rosette', { a: '#3d7a3f', b: '#5c9455', n: 7 }] })
veg('Bush squash', '24', { days: '50–55', rows: '36–48', depth: '1½–2', family: U, start: [3, 4], out: [2, 6], look: ['vine', { fruit: '#e9b93a', rx: 4.6, ry: 1.7, flower: 1 }], aliases: 'zucchini summer squash courgette' })
veg('Winter squash', '36', { days: '85–90', rows: '60', depth: '1½–2', family: U, start: [3, 4], out: [2, 5], look: ['vine', { fruit: '#d9a566', rx: 4.6, ry: 2.6 }], aliases: 'butternut acorn squash' })
veg('Turnip', '1–2', { days: '45–65', rows: '12–24', depth: '½', family: C, out: [-4, 0], fall: [10, 6], look: ['rosette', { a: '#6d9a4a', b: '#8eb368', n: 6, core: '#b578a8' }] })
veg('Watermelon', '96–120', { days: '80–90', rows: '120', depth: '1½', family: U, start: [3, 4], out: [2, 5], look: ['vine', { fruit: '#3d7a45', rx: 5, ry: 3.4, stripe: '#a8cf8c' }] })
const veg2 = (src, ...a) => add(0, src, ...a)
veg2('greens', 'Garlic', '3–6', { rows: '18', depth: '2', days: '240', family: O, fall: [0, -5], look: ['strap', { a: '#8aa86c', n: 5, w: 1.1, core: '#efe6ef' }], season: 'After the first frost, before the ground freezes' })
veg2('greens', 'Swiss chard', '4–8', { rows: '18–24', depth: '½', days: '50–60', family: B, start: [4, 6], out: [-4, 4], fall: [10, 7], look: ['rosette', { a: '#3f7f48', b: '#5f9a5a', rib: '#e0467a', n: 7, ruffle: 1 }], aliases: 'chard rainbow chard silverbeet' })
veg2(null, 'Leek', '4–6', { rows: '18–24', days: '100–120', family: O, start: [8, 10], out: [-4, 2], how: 'set', look: ['strap', { a: '#5f8f86', n: 7, w: 1.5, core: '#eef0dc' }], aliases: 'leeks' })
veg2(null, 'Celery', '8–10', { rows: '24', days: '85–120', family: R, start: [10, 12], out: [0, 3], how: 'set', look: ['rosette', { a: '#8fbb58', b: '#c4dc92', n: 9, thin: 1 }] })
veg2(null, 'Kohlrabi', '6', { rows: '18', days: '50–60', depth: '½', family: C, start: [4, 6], out: [-4, 0], how: 'set', fall: [10, 7], look: ['strap', { a: '#7ba06d', n: 6, w: 1.5, core: '#b9d79a', bulb: 1 }] })
veg2(null, 'Brussels sprouts', '18–24', { rows: '30–36', days: '90–110', family: C, start: [4, 6], out: [-4, 0], how: 'set', fall: [16, 12], look: ['head', { a: '#6b947d', head: '#a4c47c', sprouts: 1 }], aliases: 'brussel sprout' })
veg2(null, 'Pumpkin', '48–72', { rows: '96', days: '90–120', depth: '1', family: U, start: [3, 4], out: [2, 5], look: ['vine', { fruit: '#e27a26', rx: 4.4, ry: 3.8, ribs: 1 }], aliases: 'pumpkins' })
veg2(null, 'Arugula', '4–6', { rows: '12', days: '35–45', depth: '¼', family: C, out: [-5, 2], fall: [8, 4], look: ['rosette', { a: '#5e8c3a', b: '#7ea54f', n: 9, thin: 1 }], aliases: 'rocket' })
veg2(null, 'Bok choy', '6–12', { rows: '18', days: '45–60', depth: '¼', family: C, start: [4, 5], out: [-4, 0], how: 'set', fall: [9, 6], look: ['rosette', { a: '#3f8048', b: '#6aa060', rib: '#f4f5e6', n: 6 }], aliases: 'pak choi' })
veg2('nourse', 'Asparagus', '12–14', { rows: '60', perennial: 1, out: [-4, 0], how: 'set', look: ['feather', { a: '#6f9f66', n: 9 }] })
veg2(null, 'Rhubarb', '36', { rows: '48', perennial: 1, out: [-4, 0], how: 'set', look: ['rosette', { a: '#4f8547', b: '#79a55c', rib: '#c93f56', n: 6, ruffle: 1 }] })

herb('Basil', '12–24', { height: '12–36', season: 'Spring', start: [6, 8], out: [2, 8], how: 'set', family: 'mint', look: ['herb', { a: '#5f9a35', b: '#86b850', big: 1 }] })
herb('Lavender', '18–24', { height: '18–36', season: 'Spring or fall', perennial: 1, out: [0, 6], how: 'set', look: ['spike', { a: '#8ea58a', bloom: '#8f74bd' }] })
herb('Dill', '12–18', { height: '24–36', season: 'Spring through fall', out: [-2, 6], family: R, look: ['feather', { a: '#8fae4a', umbel: '#d9c23f' }] })
herb('Parsley', '6–8', { height: '12–18', season: 'Early spring or late summer', part: 1, start: [9, 10], out: [-3, 3], how: 'set', family: R, look: ['herb', { a: '#3f7f3b', b: '#5e9c4c', frill: 1 }] })
herb('Chives', '8–12', { height: '8–24', season: 'Spring or fall', part: 1, perennial: 1, start: [8, 10], out: [-4, 4], how: 'set', look: ['strap', { a: '#5d8f52', n: 11, w: .7, tip: '#b77fc0' }] })
herb('Cilantro', '4', { height: '12–24', season: 'Spring or late summer', part: 1, out: [-2, 3], fall: [8, 5], family: R, look: ['herb', { a: '#6fa445', b: '#93bd62', frill: 1, bloom: '#fdfbf2' }], aliases: 'coriander' })
herb('Mint', '12', { height: '24–36', season: 'Spring or fall', part: 1, perennial: 1, out: [0, 6], how: 'set', look: ['herb', { a: '#3f8f5b', b: '#66ab78' }], aliases: 'peppermint spearmint' })
herb('Oregano', '12', { height: '12–30', season: 'Spring or fall', perennial: 1, out: [0, 6], how: 'set', look: ['herb', { a: '#72934f', b: '#93ad6c', small: 1, bloom: '#d8a5c4' }] })
herb('Rosemary', '24–36', { height: '24–36', season: 'Spring or fall', perennial: 1, out: [0, 6], how: 'set', look: ['spike', { a: '#4f7a68', bloom: '#7f9fce', needle: 1 }] })
herb('Sage', '18', { height: '24–36', season: 'Spring or fall', perennial: 1, out: [0, 6], how: 'set', look: ['herb', { a: '#93a98d', b: '#b4c3a9', big: 1 }] })
herb('French tarragon', '12–24', { height: '12–24', season: 'Spring', part: 2, perennial: 1, out: [0, 6], how: 'set', look: ['feather', { a: '#77a15a', n: 8, plain: 1 }], aliases: 'tarragon' })
herb('Thyme', '12', { height: '3–12', season: 'Spring or fall', perennial: 1, out: [0, 6], how: 'set', look: ['herb', { a: '#6e8a62', b: '#8da67c', small: 1, bloom: '#c79bd0' }] })
herb('Borage', '18', { height: '12–24', season: 'Spring or late summer', part: 1, out: [0, 4], look: ['daisy', { petals: 5, color: '#5b79c9', eye: '#2f3350', leafy: 1, star: 1 }] })
herb('Anise hyssop', '12', { height: '36', season: 'Spring', perennial: 1, start: [6, 8], out: [0, 4], how: 'set', look: ['spike', { a: '#6f955a', bloom: '#9a82cc', fat: 1 }] })
herb('Lemon verbena', '36–48', { height: '36–60', season: 'Spring', part: 1, out: [2, 6], how: 'set', look: ['herb', { a: '#97b54b', b: '#b7cc74', thin: 1 }] })

flower('Zinnia', '8–12', { sprout: 5, out: [1, 8], look: ['daisy', { petals: 12, rings: 2, color: '#d4487c', eye: '#eac04a' }], aliases: 'zinnias' })
flower('Cosmos', '10–12', { sprout: 5, out: [0, 6], look: ['daisy', { petals: 8, color: '#e58fb5', eye: '#e8b93c', wispy: 1 }] })
flower('Calendula', '8–10', { sprout: 10, out: [-4, 2], look: ['daisy', { petals: 16, rings: 2, color: '#f09a2b', eye: '#a85c1c' }] })
flower('Marigold', '10–14', { sprout: 5, out: [0, 6], look: ['pom', { color: '#ee8d20', deep: '#c4541a' }] })
flower('Nasturtium', '8–12', { sprout: 8, out: [0, 4], look: ['daisy', { petals: 5, color: '#ec6a2c', eye: '#f3c34a', pads: 1 }] })
flower('Petunia', '12–14', { sprout: 10, start: [8, 10], out: [1, 5], how: 'set', look: ['cluster', { color: '#a45bb8', n: 5, size: 3 }] })
flower('Annual phlox', '6–8', { sprout: 10, out: [-1, 3], look: ['cluster', { color: '#e07aa6', n: 9, size: 2 }], aliases: 'phlox' })
flower('Sweet alyssum', '10–12', { sprout: 5, out: [-2, 3], look: ['cluster', { color: '#fdfbf4', n: 16, size: 1.5 }], aliases: 'alyssum' })
flower('Bachelor’s button', '8–10', { sprout: 10, out: [-4, 1], look: ['daisy', { petals: 9, color: '#4f74cf', eye: '#37408f', star: 1 }], aliases: "bachelor's button cornflower" })
flower('Cockscomb', '10–12', { sprout: 10, start: [6, 8], out: [1, 5], how: 'set', look: ['pom', { color: '#c22f5a', deep: '#7f1838' }], aliases: 'celosia' })
flower('Ageratum', '10–12', { sprout: 5, start: [8, 10], out: [1, 5], how: 'set', look: ['cluster', { color: '#8c94d8', n: 12, size: 1.8 }] })
flower('Baby’s breath', '10–12', { sprout: 10, out: [-1, 4], look: ['cluster', { color: '#ffffff', n: 20, size: .9 }], aliases: "baby's breath gypsophila" })
const flower2 = (src, ...a) => add(2, src, ...a)
flower2('cut', 'Sunflower', '18–24', { depth: '1', days: '55–80', out: [0, 8], look: ['daisy', { petals: 16, rings: 2, color: '#f1bb2b', eye: '#5d3a1c', bigEye: 1 }], aliases: 'sunflowers' })
flower2('cut', 'Dahlia', '18', { depth: '4–6', out: [0, 5], how: 'set', look: ['pom', { color: '#d9657f', deep: '#9b2f4d', big: 1 }], aliases: 'dahlias' })
flower2('snap', 'Snapdragon', '10–12', { start: [8, 10], out: [-3, 2], how: 'set', look: ['spike', { a: '#6c9450', bloom: '#ee8c86', fat: 1 }], aliases: 'snapdragons' })
flower2(null, 'Sweet pea', '6–8', { depth: '1', out: [-6, -3], look: ['cluster', { color: '#d98fd0', n: 6, size: 2.6 }], aliases: 'sweet peas' })
flower2('bulb', 'Tulip', '8', { depth: '5', perennial: 1, fall: [0, -7], look: ['cup', { color: '#d8434e' }], season: 'Fall', aliases: 'tulips' })
flower2('bulb', 'Daffodil', '8', { depth: '5', perennial: 1, fall: [1, -6], look: ['daisy', { petals: 6, color: '#f7e27a', eye: '#ec9a24', bigEye: 1 }], season: 'Fall', aliases: 'daffodils narcissus' })
flower2(null, 'Peony', '36', { depth: '1–2', perennial: 1, fall: [6, 0], look: ['pom', { color: '#f1a9bd', deep: '#d6678a', big: 1 }], aliases: 'peonies' })
flower2(null, 'Rose', '24–36', { perennial: 1, out: [-4, 4], how: 'set', look: ['pom', { color: '#ee9ca6', deep: '#c94f68' }], aliases: 'roses english roses shrub rose' })
flower2(null, 'Hydrangea', '48–60', { perennial: 1, part: 1, out: [0, 6], how: 'set', look: ['cluster', { color: '#8fb0dd', n: 18, size: 2.1, dome: 1 }], aliases: 'hydrangeas' })
flower2(null, 'Coneflower', '18–24', { perennial: 1, start: [8, 10], out: [0, 6], how: 'set', look: ['daisy', { petals: 11, color: '#c77bb0', eye: '#a4502a', bigEye: 1 }], aliases: 'echinacea' })
flower2(null, 'Black-eyed Susan', '18', { perennial: 1, start: [8, 10], out: [0, 6], how: 'set', look: ['daisy', { petals: 12, color: '#efb32c', eye: '#33221a' }], aliases: 'rudbeckia black eyed susan' })

const fruit = (src, ...a) => add(3, src, ...a)
fruit('berry', 'Strawberry', '18–24', { rows: '48', perennial: 1, out: [-4, 0], how: 'set', look: ['bush', { fruit: '#d8323c', size: 2, n: 5, trio: 1, seeds: 1 }], aliases: 'strawberries' })
fruit('nourse', 'Blueberry', '48–60', { rows: '96', perennial: 1, out: [-4, 2], how: 'set', look: ['bush', { fruit: '#4a5fa5', size: 1.3, n: 13 }], aliases: 'blueberries' })
fruit('bramble', 'Raspberry', '24–36', { rows: '96', perennial: 1, out: [-4, 2], how: 'set', look: ['bush', { fruit: '#c8325c', size: 1.4, n: 9, trio: 1 }], aliases: 'raspberries' })
fruit('bramble', 'Blackberry', '36–60', { rows: '96', perennial: 1, out: [-4, 2], how: 'set', look: ['bush', { fruit: '#33263f', size: 1.5, n: 9, trio: 1 }], aliases: 'blackberries' })
fruit(null, 'Grape', '72–96', { rows: '96', perennial: 1, out: [-4, 2], how: 'set', look: ['vine', { fruit: '#6d4a8c', grapes: 1 }], aliases: 'grapes grapevine' })
const tree = (src, name, gap, art, aliases) => fruit(src, name, gap, { perennial: 1, tree: art, out: [-6, 0], how: 'set', aliases })
tree('tree', 'Apple', '96–192', 'apple', 'apple tree crabapple')
tree('orchard', 'Pear', '180–240', 'pear', 'pear tree pears')
tree('tree', 'Peach', '168–240', 'peach', 'peach tree nectarine apricot peaches')
tree('tree', 'Plum', '168–240', 'plum', 'plum tree plums')
tree('orchard', 'Cherry', '96–180', 'cherry', 'cherry tree cherries')
tree(null, 'Fig', '120–180', 'fig', 'fig tree figs')
/* Days from sowing to a visible sprout, at ordinary spring soil or indoor temperatures. */
const germ = { tomato: 6, lettuce: 4, carrot: 10, cucumber: 6, pepper: 8, 'bush-bean': 11, 'pole-bean': 11, 'lima-bean': 17, beet: 8, broccoli: 5, cabbage: 5, cantaloupe: 6, cauliflower: 5, collard: 5, corn: 7, eggplant: 8, kale: 5, 'mustard-greens': 5, okra: 13, onion: 6, 'garden-pea': 9, 'southern-pea': 9, radish: 5, spinach: 7, 'bush-squash': 7, 'winter-squash': 7, turnip: 4, watermelon: 8, 'swiss-chard': 7, leek: 8, celery: 10, kohlrabi: 5, 'brussels-sprouts': 5, pumpkin: 7, arugula: 5, 'bok-choy': 5,
  basil: 7, dill: 14, parsley: 21, chives: 10, cilantro: 8, mint: 12, oregano: 10, rosemary: 21, sage: 14, thyme: 17, lavender: 18, borage: 8, 'anise-hyssop': 10, sunflower: 8, snapdragon: 12, 'sweet-pea': 14, coneflower: 15, 'black-eyed-susan': 14 }
/* Rough days to first picking or bloom, where the guides give none. */
const rough = { basil: '30–40', dill: '45–55', parsley: '40–50', cilantro: '45–55', borage: '50–60', zinnia: '60–70', cosmos: '55–65', calendula: '50–60', marigold: '50–60', nasturtium: '50–60', petunia: '20–30', 'annual-phlox': '55–65', 'sweet-alyssum': '45–55', 'bachelor-s-button': '65–75', cockscomb: '50–60', ageratum: '35–45', 'baby-s-breath': '45–55', dahlia: '75–90', snapdragon: '55–75', 'sweet-pea': '75–90' }
/* Root depth decides how long a plant can go between deep waterings in loam. */
const thirst = { 5: 'lettuce broccoli cabbage cauliflower celery corn onion irish-potato radish spinach garlic leek kohlrabi arugula bok-choy strawberry kale collard mustard-greens basil parsley cilantro chives mint', 7: 'tomato cantaloupe watermelon pumpkin winter-squash asparagus sweet-potato grape apple pear peach plum cherry fig blackberry peony', 12: 'lavender rosemary sage thyme oregano' }
/* These keep giving until frost, so they hold their spot in the bed. */
const long = new Set('tomato cucumber pepper pole-bean eggplant okra bush-squash southern-pea swiss-chard kale collard basil parsley borage zinnia cosmos calendula marigold nasturtium petunia annual-phlox sweet-alyssum cockscomb ageratum dahlia snapdragon'.split(' '))
for (const p of all) { p.id = p.name.toLowerCase().replace(/[^a-z]+/g, '-'); if (p.src === null) delete p.src
  p.germ = germ[p.id] || p.sprout || 10; if (!p.days && rough[p.id]) { p.days = rough[p.id]; p.rough = 1 }
  p.water = +Object.keys(thirst).find(d => thirst[d].split(' ').includes(p.id)) || 6; if (long.has(p.id)) p.long = 1 }

const lower = v => String(v || '').toLowerCase().trim().replace(/[’‘]/g, "'")
let custom = []
const list = () => all.concat(custom)
/* Names are messy ("Cherry tomatoes", "Mom's peas"), so try the exact name, then whole aliases, then whole words. */
function match(name) {
  const q = lower(name)
  if (!q) return
  const plants = custom.concat(all), plural = n => [n, n + 's', n + 'es']
  const has = p => (' ' + lower(p.aliases) + ' ').includes(' ' + q + ' ')
  return plants.find(p => plural(lower(p.name)).includes(q)) || plants.find(has) ||
    plants.filter(p => plural(lower(p.name)).some(n => (' ' + q + ' ').includes(' ' + n + ' ')))
      .sort((a, b) => b.name.length - a.name.length || q.lastIndexOf(lower(b.name)) - q.lastIndexOf(lower(a.name)))[0] ||
    plants.map(p => [p, lower(p.aliases).split(' ').filter(w => w.length > 3 && !vague.has(w) && q.split(' ').includes(w)).length])
      .filter(([, n]) => n).sort((a, b) => b[1] - a[1])[0]?.[0]
}
const vague = new Set('sweet green greens tree summer salad black eyed snap snow field english wild button breath rainbow acorn bell shrub runner butter'.split(' '))
const range = v => String(v).split('–').map(Number)
const gapMin = p => p?.gap ? range(p.gap)[0] : 0, gapMax = p => p?.gap ? range(p.gap).at(-1) : 0
const inches = v => range(v).at(-1) >= 72 ? range(v).map(n => +(n / 12).toFixed(1)).join('–') + ' ft' : v + ' in'
return { categories, sources, all, list, match, gapMin, gapMax, inches, range, lower, setCustom: c => { custom = c } }
})()
if (typeof module !== 'undefined') module.exports = Plants
