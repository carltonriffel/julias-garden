const test = require('node:test'), eq = require('node:assert/strict')
const C = require('../js/core.js'), P = require('../js/plants.js'), Looks = require('../js/looks.js')
const bed = (id, w = 240, h = 80, more) => ({ id, t: 1, k: 6, x: 200, y: 100, w, h, name: id, ...more })
const plant = (id, name, n, more) => ({ id, t: 1, k: 6, plant: true, x: 200, y: 100, w: 240, h: 18, name, n, color: '#aabbcc', ...more })
const doc = (items = [], logs = [], year = 2027) => ({ ...C.blank(), seasons: { [year]: { items, logs, gone: {} } } })
const edit = (d, fn, now) => { const n = structuredClone(d); fn(n); return C.stamp(d, n, now) }
const S = d => d.seasons[2027], ids = d => S(d).items.map(o => o.id).sort()

test('carrots fit at guide spacing', () => eq.equal(C.fits(240, P.gapMax(P.match('carrots'))), 48))
test('halving a row halves the count, with or without a stored spacing', () => {
  for (const more of [{ space: 12 }, {}]) { const o = plant('a', 'Carrot', 12, more); o.w = 120; C.refit(o, 240); eq.equal(o.n, 6) }
})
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
  const a = edit(doc(), d => { d.settings.lastFrost = '04-01' }, 10), b = edit(doc(), d => { d.settings.lastFrost = '04-20' }, 20)
  eq.equal(C.merge(a, b).settings.lastFrost, '04-20'); eq.equal(C.merge(b, a).settings.lastFrost, '04-20')
})
test('unreadable or partly bad data', () => {
  for (const bad of [null, {}, { v: 2 }, { v: 2, seasons: { 2027: {} } }]) eq.equal(C.clean(bad), null)
  const r = C.clean(doc([bed('b'), { junk: 1 }, plant('p', 'x', 3, { parent: 'nope', color: '"><script>' })]))
  eq.equal(r.lost, 1); eq.equal(S(r.doc).items[1].parent, undefined); eq.equal(S(r.doc).items[1].color, '#829250')
})
test('first-version gardens come across', () => {
  const v1 = { items: [{ k: 1, x: 100, y: 100, w: 180, h: 110, name: 'Salad greens', rows: 2, gap: 12, id: 'a' }, { kind: 'Path', pts: [[1, 1], [9, 9]] }, { ...plant('p', 'Basil', 3), sow: '2026-05-01', rows: 1, gap: 12 }], logs: [{ id: 'a', name: 'Salad greens', mode: 'Water', date: '2026-06-01', notes: '' }] }
  const r = C.fromV1(v1, '2026-12-24'); const s = r.doc.seasons[2026]
  eq.equal(r.lost, 0); eq.equal(s.items.length, 5); eq.equal(s.logs[0].item, 'a'); eq.equal(s.items.find(o => o.id === 'p').planted, '2026-05-01')
  eq.ok(C.same(r.doc, C.clean(JSON.parse(JSON.stringify(r.doc))).doc))
})
test('timing follows the frost dates', () => {
  const [seed, out] = C.windows(P.match('tomato'), { lastFrost: '04-10' }, 2027)
  eq.deepEqual([seed.from, seed.to, out.from], ['2027-02-20', '2027-03-06', '2027-04-17'])
  eq.equal(C.windows(P.match('garlic'), { firstFrost: '11-05' }, 2027)[0].from, '2027-11-05')
  eq.deepEqual(C.windows(P.match('tomato'), {}, 2027), [])
})
test('this week: planting, harvest and watering', () => {
  const d = doc([bed('b'), plant('t', 'Tomato', 4, { parent: 'b', planted: '2027-04-20' }), plant('z', 'Zinnia', 5, { parent: 'b', sow: '2027-06-20' })], [{ id: 'l', t: 1, item: 'b', mode: 'Water', date: '2027-06-26', name: 'b' }])
  Object.assign(d.settings, { lastFrost: '04-10', firstFrost: '11-05' })
  const w = C.week(d, '2027', '2027-06-28')
  eq.deepEqual(w.now.map(t => t.title), ['Plant Zinnia in b', 'Check Tomato in b']); eq.ok(w.now[0].late)
  eq.ok(C.week(d, '2027', '2027-08-20').ideas.some(i => i.plant.name === 'Kale'))
  eq.ok(C.week(d, '2027', '2027-06-30').now.some(t => t.type === 'water'))
  eq.equal(C.lastWater(S(d).items[1], S(d)), '2027-06-26')
})
test('planning ahead in December shows next spring', () => {
  const d = doc([bed('b'), plant('l', 'Leek', 8, { parent: 'b' })]); Object.assign(d.settings, { lastFrost: '04-10', firstFrost: '11-05' })
  const w = C.week(d, '2027', '2026-12-24'); eq.equal(w.now.length, 0); eq.equal(w.soon[0].title, 'Start seeds indoors: Leek')
})
test('a new season keeps beds and perennials, and remembers rotation', () => {
  const d = doc([bed('b'), plant('t', 'Tomato', 4, { parent: 'b', planted: '2027-04-20' }), plant('a', 'Asparagus', 9, { parent: 'b', planted: '2027-03-20' }), { id: 'tree', t: 1, k: 3, x: 50, y: 50, w: 90, h: 90, name: 'Pear' }])
  C.nextSeason(d, '2027', '2028')
  eq.deepEqual(d.seasons[2028].items.map(o => o.id), ['b', 'a', 'tree']); eq.equal(S(d).items.length, 4)
  const p = plant('n', 'Eggplant', 3, { parent: 'b' }); d.seasons[2028].items.push(p)
  eq.deepEqual(C.rotation(d, '2028', p), { year: 2027, name: 'Tomato', family: 'nightshade' })
})
test('harvest totals compare years and combine units', () => {
  const log = (id, qty, unit) => ({ id, t: 1, item: 't', name: 'Tomato', mode: 'Harvest', date: '2027-07-01', qty, unit })
  const d = doc([], [log('a', 1, 'lb'), log('b', 8, 'oz'), log('c', 3, 'count')]); d.seasons[2028] = { items: [], logs: [log('d', 2, 'lb')], gone: {} }
  const { rows } = C.harvests(d); eq.deepEqual(rows.find(r => r.unit === 'lb').by, { 2027: 1.5, 2028: 2 }); eq.equal(rows.length, 2)
})
test('calendar file', () => {
  const t = C.calendarFile(doc([plant('p', 'Basil, sweet', 1, { sow: '2027-05-01' })]), '2027', '20270101T000000Z')
  eq.match(t, /DTSTART;VALUE=DATE:20270501\r\nDTEND;VALUE=DATE:20270502\r\nSUMMARY:Plant Basil\\, sweet/)
})
