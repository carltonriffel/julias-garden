const test = require('node:test'), eq = require('node:assert/strict')
const C = require('../js/core.js'), P = require('../js/plants.js'), Looks = require('../js/looks.js')
const bed = (id, w = 240, h = 80, more) => ({ id, t: 1, k: 6, x: 200, y: 100, w, h, name: id, ...more })
const plant = (id, name, n, more) => ({ id, t: 1, k: 6, plant: true, x: 200, y: 100, w: 240, h: 18, name, n, color: '#aabbcc', ...more })
const garden = (items = [], logs = [], more) => ({ settings: { t: 1, made: 1, name: 'G', w: 50, h: 24, soil: 'loam', ...more }, seasons: { 2027: { items, logs, gone: {} } }, picks: [], picksGone: {} })
const doc = (items, logs) => ({ ...C.blank(), gardens: { g: garden(items, logs) } })
const frost = { lastFrost: '04-10', firstFrost: '11-05' }
const edit = (d, fn, now) => { const n = structuredClone(d); fn(n); return C.stamp(d, n, now) }
const S = d => (d.gardens?.g || d).seasons[2027], ids = d => S(d).items.map(o => o.id).sort()

test('carrots fit at guide spacing', () => eq.equal(C.fits(240, P.gapMax(P.match('carrots'))), 48))
test('halving a row halves the count, with or without a stored spacing', () => {
  for (const more of [{ space: 12 }, {}]) { const o = plant('a', 'Carrot', 12, more), was = { ...o }; o.w = 120; C.refit(o, was); eq.equal(o.n, 6) }
})
test('a deeper box adds rows, a shallower one takes them away', () => {
  const o = plant('a', 'Carrot', 48, { space: 3, h: 15 }); let was = { ...o }; o.h = 45; C.refit(o, was); eq.deepEqual([o.rows, o.n, o.apart], [3, 144, 9])
  was = { ...o }; o.w = 120; C.refit(o, was); eq.deepEqual([o.rows, o.n], [3, 72]); was = { ...o }; o.h = 15; C.refit(o, was); eq.deepEqual([o.rows, o.n], [undefined, 24])
  const deep = plant('d', 'Carrot', 4, { space: 3, dir: 'x', w: 20, h: 60, rows: 2 }); eq.ok(C.across(deep)); eq.equal(C.clean(doc([deep])).doc.gardens.g.seasons[2027].items[0].rows, 2)
  const one = plant('t', 'Tomato', 1, { w: 40, h: 40 }); was = { ...one }; one.w = 120; one.h = 100; one.dir = 'x'; C.refit(one, was); eq.deepEqual([one.n, one.rows], [4, 2])
})
test('rows packed too tightly are flagged', () => { const o = plant('t', 'Tomato', 8, { rows: 2, h: 40 }); eq.match(C.crowding(o, [o]).text, /Rows too close/) })
test('40 watermelons in a 12 x 4 bed is flagged', () => {
  const b = bed('b'), w = plant('w', 'Watermelon', 40, { parent: 'b' })
  eq.match(C.crowding(w, [b, w]).text, /Too close/); eq.match(C.crowding(b, [b, w]).text, /Too full/)
})
test('a sensible bed is not flagged', () => {
  const b = bed('b'), t = plant('t', 'Tomato', 4, { parent: 'b' }), c = plant('c', 'Carrot', 48, { parent: 'b' })
  for (const o of [b, t, c]) eq.equal(C.crowding(o, [b, t, c]), undefined)
})
test('plant names', () => {
  const want = { peas: 'Garden pea', garlic: 'Garlic', strawberries: 'Strawberry', chard: 'Swiss chard', 'English roses': 'Rose', Pear: 'Pear', 'Cherry tomatoes': 'Tomato', 'sweet pea': 'Sweet pea', 'Butternut squash': 'Winter squash', 'lemon basil': 'Basil', 'Bachelor\'s button': 'Bachelor’s button' }
  for (const n in want) eq.equal(P.match(n)?.name, want[n], n)
  for (const n of ['Kitchen herbs', 'New bed', 'Cut flowers', '']) eq.equal(P.match(n), undefined, n)
})
test('every plant has valid data and art', () => {
  eq.equal(new Set(P.all.map(p => p.id)).size, P.all.length)
  for (const p of P.all) { eq.match(p.gap, /^\d+(–\d+)?$/, p.name); eq.ok(p.tree || !/NaN|undefined/.test(Looks.body(p)), p.name); eq.ok(p.out || p.fall, p.name); if (p.out) eq.ok(p.out[0] < p.out[1], p.name); if (p.fall) eq.ok(p.fall[0] > p.fall[1], p.name) }
})
test('two devices adding different things keep both', () => {
  const base = doc([bed('b')]), a = edit(base, d => S(d).items.push(bed('x')), 10), b = edit(base, d => S(d).items.push(bed('y')), 11)
  eq.deepEqual(ids(C.merge(a, b)), ['b', 'x', 'y']); eq.ok(C.same(C.merge(a, b), C.merge(b, a)))
})
test('newest edit wins and deletions stick', () => {
  const base = doc([bed('b'), bed('c')]), a = edit(base, d => { S(d).items[0].name = 'Old' }, 10), b = edit(base, d => { S(d).items[0].name = 'New'; S(d).items.pop() }, 20)
  for (const m of [C.merge(a, b), C.merge(b, a)]) { eq.equal(S(m).items[0].name, 'New'); eq.deepEqual(ids(m), ['b']) }
  eq.deepEqual(ids(C.merge(C.merge(a, b), base)), ['b'])
})
test('an edit after a delete brings it back, and so does undo', () => {
  const base = doc([bed('b')]), del = edit(base, d => { S(d).items = [] }, 10), later = edit(base, d => { S(d).items[0].name = 'Kept' }, 20)
  eq.deepEqual(ids(C.merge(del, later)), ['b'])
  const undone = C.stamp(del, structuredClone(base), 30); eq.deepEqual(ids(C.merge(del, undone)), ['b'])
})
test('merging is stable: same result again and again', () => {
  const a = doc([bed('b', 240, 80, { t: 5, name: 'A' })]), b = doc([bed('b', 240, 80, { t: 5, name: 'B' })]), m = C.merge(a, b)
  eq.ok(C.same(m, C.merge(b, a))); eq.ok(C.same(m, C.merge(m, a)))
})
test('settings merge by newest', () => {
  const a = edit(doc(), d => { d.gardens.g.settings.lastFrost = '04-01' }, 10), b = edit(doc(), d => { d.gardens.g.settings.lastFrost = '04-20' }, 20)
  eq.equal(C.merge(a, b).gardens.g.settings.lastFrost, '04-20'); eq.equal(C.merge(b, a).gardens.g.settings.lastFrost, '04-20')
})
test('unreadable or partly bad data', () => {
  for (const bad of [null, {}, { v: 3 }, { v: 2 }, { v: 2, seasons: { 2027: {} } }, { v: 3, gardens: { g: {} } }]) eq.equal(C.clean(bad), null)
  const r = C.clean(doc([bed('b'), { junk: 1 }, plant('p', 'x', 3, { parent: 'nope', color: '"><script>' })]))
  eq.equal(r.lost, 1); eq.equal(S(r.doc).items[1].parent, undefined); eq.equal(S(r.doc).items[1].color, '#829250')
})
test('first-version gardens come across', () => {
  const v1 = { items: [{ k: 1, x: 100, y: 100, w: 180, h: 110, name: 'Salad greens', rows: 2, gap: 12, id: 'a' }, { kind: 'Path', pts: [[1, 1], [9, 9]] }, { ...plant('p', 'Basil', 3), sow: '2026-05-01', rows: 1, gap: 12 }], logs: [{ id: 'a', name: 'Salad greens', mode: 'Water', date: '2026-06-01', notes: '' }] }
  const r = C.fromV1(v1, '2026-12-24'); const s = r.doc.gardens.home.seasons[2026]
  eq.equal(r.lost, 0); eq.equal(s.items.length, 5); eq.equal(s.logs[0].item, 'a'); eq.equal(s.items.find(o => o.id === 'p').planted, '2026-05-01')
  eq.ok(C.same(r.doc, C.clean(JSON.parse(JSON.stringify(r.doc))).doc))
})
test('timing follows the frost dates', () => {
  const [seed, out] = C.windows(P.match('tomato'), { lastFrost: '04-10' }, 2027)
  eq.deepEqual([seed.from, seed.to, out.from], ['2027-02-20', '2027-03-06', '2027-04-17'])
  eq.equal(C.windows(P.match('garlic'), { firstFrost: '11-05' }, 2027)[0].from, '2027-11-05')
  eq.deepEqual(C.windows(P.match('tomato'), {}, 2027), [])
})
test('version 2 becomes the home garden, the same on every device', () => {
  const v2 = { v: 2, seasons: { 2027: { items: [bed('b')], logs: [], gone: {} } }, settings: { t: 5, lastFrost: '04-10' }, custom: [], customGone: {} }
  const a = C.clean(v2).doc, b = C.clean(structuredClone(v2)).doc
  eq.deepEqual(Object.keys(C.merge(a, b).gardens), ['home']); eq.equal(a.gardens.home.settings.lastFrost, '04-10'); eq.ok(C.same(a, C.clean(a).doc))
})
test('gardens merge, delete and come back', () => {
  const base = doc([bed('b')]), a = edit(base, d => { d.gardens.x = C.newGarden('X') }, 10), b = edit(base, d => { d.gardens.y = C.newGarden('Y') }, 11), m = C.merge(a, b)
  eq.deepEqual(Object.keys(m.gardens).sort(), ['g', 'x', 'y'])
  const cut = edit(m, d => { delete d.gardens.x }, 20); eq.ok(!C.merge(m, cut).gardens.x); eq.ok(!C.merge(cut, m).gardens.x)
  const back = C.stamp(cut, structuredClone(m), 30); eq.ok(C.merge(cut, back).gardens.x); eq.ok(C.merge(back, cut).gardens.x)
})
test('plant lists merge, and a removed plant stays removed', () => {
  const base = doc([bed('b')]), a = edit(base, d => d.gardens.g.picks.push({ id: 'kale' }), 10), b = edit(base, d => d.gardens.g.picks.push({ id: 'garlic' }), 11), m = C.merge(a, b), P2 = d => d.gardens.g.picks.map(o => o.id).sort()
  eq.deepEqual(P2(m), ['garlic', 'kale']); const cut = edit(m, d => { d.gardens.g.picks = d.gardens.g.picks.filter(o => o.id !== 'kale') }, 20); eq.deepEqual(P2(C.merge(m, cut)), ['garlic']); eq.deepEqual(P2(C.merge(cut, m)), ['garlic'])
  const old = structuredClone(m); delete old.gardens.g.picks; delete old.gardens.g.picksGone; eq.deepEqual(P2(C.merge(m, C.clean(old).doc)), ['garlic', 'kale'])
})
test('one date moves every other date', () => {
  const g = garden([], [], frost), o = plant('t', 'Tomato', 4), r = C.plan(o, g, 2027)
  eq.deepEqual([r.start, r.sprout, r.out, r.harvest[0], r.auto, r.good], ['2027-02-27', '2027-03-05', '2027-04-17', '2027-06-26', true, true]); eq.equal(r.end, '2027-11-05')
  C.aim(o, g, 2027, 'harvest', '2027-07-10'); eq.equal(o.sow, '2027-05-01'); eq.equal(C.plan(o, g, 2027).harvest[0], '2027-07-10')
  C.aim(o, g, 2027, 'start', '2027-03-01'); eq.equal(C.plan(o, g, 2027).start, '2027-03-01')
  o.sow = '2027-04-01'; eq.match(C.plan(o, g, 2027).word, /frost could catch/); o.sow = '2027-09-01'; eq.match(C.plan(o, g, 2027).word, /Frost usually comes before/)
  delete o.sow; g.settings.lastFrost = '04-20'; eq.equal(C.plan(o, g, 2027).out, '2027-04-27')
})
test('how it starts, fine-tuning and soil', () => {
  const g = garden([], [], frost), o = plant('t', 'Tomato', 4, { from: 'plant' }); eq.equal(C.plan(o, g, 2027).start, undefined)
  o.from = 'sow'; eq.equal(C.plan(o, g, 2027).harvest[0], '2027-08-14')
  Object.assign(o, { from: 'seed', weeks: 4, germ: 10, mature: 60 }); const r = C.plan(o, g, 2027); eq.deepEqual([r.start, r.sprout, r.harvest[0]], ['2027-03-20', '2027-03-30', '2027-06-16'])
  eq.equal(r.water, 7); g.settings.soil = 'sandy'; eq.equal(C.plan(o, g, 2027).water, 4); o.water = 2; eq.equal(C.plan(o, g, 2027).water, 2)
  const k = plant('k', 'Kale', 4, { fall: true }); eq.equal(C.plan(k, g, 2027).out, '2027-08-13')
  const none = C.plan(plant('t', 'Tomato', 4), garden(), 2027); eq.equal(none.out, undefined); eq.equal(none.water, 7)
})
test('an early and a late crop can share a bed', () => {
  const g = garden([], [], frost), b = bed('b', 80, 80), s = plant('s', 'Broccoli', 9, { parent: 'b', w: 80 }), f = plant('f', 'Broccoli', 9, { parent: 'b', w: 80, fall: true })
  eq.equal(C.crowding(b, [b, s, f], g, 2027), undefined); delete f.fall; eq.match(C.crowding(b, [b, s, f], g, 2027).text, /Too full/)
})
test('what the map shows on a day', () => {
  const g = garden([], [], frost), o = plant('t', 'Tomato', 4), at = d => C.stage(o, g, 2027, d).is
  eq.deepEqual(['2027-04-01', '2027-05-20', '2027-07-20', '2027-12-01'].map(at), ['before', 'growing', 'ripe', 'done'])
})
test('to do: planting, harvest and watering', () => {
  const g = garden([bed('b'), plant('t', 'Tomato', 4, { parent: 'b', planted: '2027-04-20' }), plant('z', 'Zinnia', 5, { parent: 'b', sow: '2027-06-20' })], [{ id: 'l', t: 1, item: 'b', mode: 'Water', date: '2027-06-26', name: 'b' }], frost)
  const w = C.week(g, '2027', '2027-06-28')
  eq.deepEqual(w.now.map(t => t.title), ['Sow Zinnia in b', 'Check Tomato in b']); eq.ok(w.now[0].late)
  eq.ok(C.week(g, '2027', '2027-08-20').ideas.some(i => i.plant.name === 'Kale'))
  eq.ok(C.week(g, '2027', '2027-07-04').now.some(t => t.type === 'water'))
  g.seasons[2027].logs = []; eq.ok(!C.week(g, '2027', '2027-07-04').now.some(t => t.type === 'water'))
})
test('planning ahead in December shows next spring', () => {
  const w = C.week(garden([bed('b'), plant('l', 'Leek', 8, { parent: 'b' })], [], frost), '2027', '2026-12-24'); eq.equal(w.now.length, 0); eq.equal(w.soon[0].title, 'Start seeds indoors: Leek')
})
test('a new season keeps beds and perennials, and remembers rotation', () => {
  const g = garden([bed('b'), plant('t', 'Tomato', 4, { parent: 'b', sow: '2027-05-01', planted: '2027-05-02' }), plant('a', 'Asparagus', 9, { parent: 'b', planted: '2027-03-20' }), { id: 'tree', t: 1, k: 3, x: 50, y: 50, w: 90, h: 90, name: 'Pear' }])
  C.nextSeason(g, '2027', '2028'); eq.deepEqual(g.seasons[2028].items.map(o => o.id), ['b', 'a', 'tree']); eq.equal(S(g).items.length, 4)
  const p = plant('n', 'Eggplant', 3, { parent: 'b' }); eq.deepEqual(C.rotation(g, '2028', p), { year: 2027, name: 'Tomato', family: 'nightshade' })
  C.nextSeason(g, '2027', '2029', true); const t = g.seasons[2029].items[1]; eq.equal(t.sow, '2029-05-01'); eq.equal(t.planted, undefined)
})
test('harvest totals compare years and combine units', () => {
  const log = (id, qty, unit) => ({ id, t: 1, item: 't', name: 'Tomato', mode: 'Harvest', date: '2027-07-01', qty, unit })
  const d = garden([], [log('a', 1, 'lb'), log('b', 8, 'oz'), log('c', 3, 'count')]); d.seasons[2028] = { items: [], logs: [log('d', 2, 'lb')], gone: {} }
  const { rows } = C.harvests(d); eq.deepEqual(rows.find(r => r.unit === 'lb').by, { 2027: 1.5, 2028: 2 }); eq.equal(rows.length, 2)
})
test('calendar file', () => {
  const t = C.calendarFile(garden([plant('p', 'Basil, sweet', 1, { sow: '2027-05-01' })]), '2027', '20270101T000000Z')
  eq.match(t, /DTSTART;VALUE=DATE:20270501\r\nDTEND;VALUE=DATE:20270502\r\nSUMMARY:Sow Basil\\, sweet/)
})

test('fences, edging, ground and structures survive saving, and bad ones do not', () => {
  const pts = [[0, 0], [-300, 40]], list = [{ id: 'f', kind: 'Fence', style: 'sticks', pts }, { id: 'g', kind: 'Path', style: 'woods', size: 160, pts }, { id: 'e', kind: 'Edging', style: 'stone', pts }, { id: 't', k: 7, style: 'teepee', name: 'T', x: -50, y: 5, w: 60, h: 80 }, bed('b', 240, 80, { edge: 'brick' })]
  const out = S(C.clean(doc(structuredClone(list))).doc).items
  eq.deepEqual(out.map(o => [o.style, o.size, o.edge]), [['sticks', undefined, undefined], ['woods', 160, undefined], ['stone', undefined, undefined], ['teepee', undefined, undefined], [undefined, undefined, 'brick']])
  const bad = S(C.clean(doc([{ id: 'x', kind: 'Fence', style: '"><script>', size: 1e9, pts }])).doc).items[0]; eq.equal(bad.style, undefined); eq.equal(bad.size, undefined)
})
test('every surface, fence, edging and structure draws, the same way each time', () => {
  const Y = require('../js/scenery.js'), pts = [[0, 0], [100, 20], [100, 200]]
  const each = (list, fn) => { for (const k in list) { const a = fn(k); eq.ok(a.length > 50 && !/NaN|undefined/.test(a), k); eq.equal(a, fn(k)) } }
  each(Y.grounds, k => Y.ground(pts, k, Y.grounds[k].size, 'a')); each(Y.grounds, k => Y.ground([[5, 5]], k, 60, 'a')); each(Y.fences, k => Y.fence(pts, k, 'a')); each(Y.edgings, k => Y.edging(pts, k, 'a', true)); each(Y.structures, k => Y.structure(k, 60, 60))
  for (const [kind, l] of [['Path', Y.grounds], ['Fence', Y.fences], ['Edging', Y.edgings], ['Structure', Y.structures]]) each(l, k => Y.thumb(kind, k))
  eq.ok(Y.ground([[0, 0], [20000, 0]], 'woods', 400, 'a').length < 400000)
})

test('frost dates from daily lows: averages, careful and very safe', () => {
  const W = require('../js/weather.js'), rows = []
  for (let y = 1996; y < 2026; y++) for (let d = 0; d < 365; d++) { const date = new Date(Date.UTC(y, 0, 1 + d)).toISOString().slice(0, 10), last = 80 + (y - 1996); rows.push([date, d === 40 && y % 5 === 0 ? 'M' : String(d <= last || d >= 330 - (y - 1996) ? 30 : 55)]) }
  rows.push(['2026-01-01', '20']); const s = W.summarize(rows); eq.equal(s.years, 30); eq.ok(s.last[0] < s.last[1] && s.last[1] < s.last[2]); eq.ok(s.first[0] > s.first[1] && s.first[1] > s.first[2]); eq.ok(Math.abs(s.last[0] - 94.5) < 1)
  const b = W.blend([{ ...s, weight: 1 }]); eq.match(b.last[1], /^04-1\d$/); eq.equal(b.lows.length, 52); eq.equal(W.summarize([['2020-01-01', 'M']]), null)
  eq.equal(W.zipOf('12345 Some St, Town GA 30303'), '30303'); eq.equal(W.zipOf('Main St'), undefined)
  const near = W.nearby({ lat: 35, lon: -85, elev: 700 }, [{ name: 'Peak', ll: [-85, 35], elev: 2100, sids: ['a'], valid_daterange: [['1990-01-01', '2025-12-31']] }, { name: 'Far', ll: [-85.3, 35.2], elev: 750, sids: ['b'], valid_daterange: [['1990-01-01', '2025-12-31']] }, { name: 'Near', ll: [-85.05, 35.05], elev: 690, sids: ['c'], valid_daterange: [['1990-01-01', '2025-12-31']] }, { name: 'New', ll: [-85, 35], elev: 700, sids: ['d'], valid_daterange: [['2020-01-01', '2025-12-31']] }]); eq.deepEqual(near.map(a => a.name), ['Near', 'Far'])
})
test('the forecast holds back tender plants, warns about frost, and counts rain', () => {
  const place = { zip: '30303', name: 'T', lat: 1.5, lon: 2.5, elev: 1 }, g = garden([bed('b'), plant('t', 'Tomato', 4, { parent: 'b' }), plant('k', 'Kale', 4, { parent: 'b' })], [], { ...frost, place }), T = S(g).items[1], K = S(g).items[2]
  C.setOutlook(place, [{ date: '2027-04-19', low: 34, rain: 0 }, { date: '2027-04-21', low: 48, rain: 0 }], '2027-04-15')
  eq.equal(C.plan(T, g, 2027).out, '2027-04-20'); eq.match(C.plan(T, g, 2027).word, /34° is forecast/); eq.equal(C.plan(K, g, 2027).out, '2027-03-13')
  T.sow = '2027-04-16'; eq.match(C.plan(T, g, 2027).word, /Better to wait/); T.planted = '2027-04-14'; const c = C.week(g, '2027', '2027-04-15').chill; eq.deepEqual(c.plants, ['Tomato']); eq.equal(c.night.low, 34)
  S(g).logs.push({ id: 'l', t: 1, item: 'b', mode: 'Water', date: '2027-06-01', name: 'b' }); C.setOutlook(place, [], '2027-06-20'); eq.ok(C.week(g, '2027', '2027-06-20').now.some(t => t.type === 'water')); C.setOutlook(place, [{ date: '2027-06-19', low: 60, rain: .8 }], '2027-06-20'); eq.ok(!C.week(g, '2027', '2027-06-20').now.some(t => t.type === 'water'))
  const kept = C.clean({ ...C.blank(), gardens: { g: { ...g, settings: { ...g.settings, care: 1, climate: { last: ['03-20', '04-01', '04-10'], first: ['11-07', '11-01', '10-20'], from: 'X', years: 30, thru: 2026 } } } } }).doc.gardens.g.settings; eq.equal(kept.place.zip, '30303'); eq.equal(kept.climate.years, 30); eq.equal(kept.care, 1)
})

test('every script and stylesheet link carries the same version', () => { const v = [...require('node:fs').readFileSync(__dirname + '/../index.html', 'utf8').matchAll(/"(?:js|css)\/[\w.]+(\?v=\d+)?"/g)].map(m => m[1]); eq.ok(v.length > 7 && v[0]); eq.equal(new Set(v).size, 1) })
