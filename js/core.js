/* Garden rules with no page code, so they can be tested with: node --test
   Scale: 20 units = 1 foot. */
const Core = (() => {
const P = typeof Plants !== 'undefined' ? Plants : require('./plants.js')
const FT = 20, MAX = 200 * FT, SOIL = { sandy: .5, loam: 1, clay: 1.2 }
const clamp = (n, a, b) => Math.max(a, Math.min(b, n))
const uid = () => crypto.randomUUID()
const isPlant = o => !!o?.plant, isBed = o => o?.k === 6 && !o.plant && !o.kind
const isTree = o => !!o && !o.kind && !o.plant && o.k === 3
const grows = o => isPlant(o) || isTree(o) || (!!o && !o.kind && o.k === 5)

/* ---------- dates ---------- */
const DAY = 864e5
const key = d => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
const day = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12) }
const plusDays = (s, n) => { const d = day(s); d.setDate(d.getDate() + Math.round(n)); return key(d) }
const between = (a, b) => Math.round((day(b) - day(a)) / DAY)
const isDate = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && key(day(s)) === s
const isMonthDay = s => typeof s === 'string' && isDate('2024-' + s)
/* Feb 29 only exists some years; roll it forward to Mar 1. */
const inYear = (md, year) => key(day(year + '-' + md))

/* ---------- checking saved data ---------- */
const HEX = /^#[0-9a-f]{6}$/i, KINDS = ['Path', 'Pencil', 'Line', 'Measure', 'Fence', 'Edging'], WORD = /^[a-z]{2,12}$/, FAR = 1000 * FT, UNITS = ['lb', 'oz', 'count', 'stems', 'kg']
const place = v => clamp(v, -FAR, FAR)
const str = (v, max = 2000) => typeof v === 'string' ? v.slice(0, max) : undefined
const num = Number.isFinite
function cleanItem(o) {
  if (!o || typeof o !== 'object') return
  const base = { id: str(o.id, 80) || uid(), t: num(o.t) ? o.t : 0 }
  if (KINDS.includes(o.kind)) {
    if (!Array.isArray(o.pts) || !o.pts.length || !o.pts.every(p => Array.isArray(p) && p.length === 2 && p.every(num))) return
    return { ...base, kind: o.kind, pts: o.pts.map(p => p.map(place)), ...(WORD.test(o.style) ? { style: o.style } : {}), ...(o.size >= 4 && o.size <= 600 ? { size: o.size } : {}) }
  }
  if (!num(o.x) || !num(o.y)) return
  if (o.kind === 'Label') return { ...base, kind: 'Label', x: o.x, y: o.y, name: str(o.name, 140) || 'Note' }
  if (o.kind || !Number.isInteger(o.k) || o.k < 0 || o.k > 7 || !(o.w > 0 && o.w <= MAX) || !(o.h > 0 && o.h <= MAX)) return
  const a = { ...base, k: o.k, x: o.x, y: o.y, w: o.w, h: o.h, name: str(o.name, 140) || 'Unnamed' }
  a.x = place(o.x); a.y = place(o.y)
  if (WORD.test(o.style)) a.style = o.style
  if (WORD.test(o.edge)) a.edge = o.edge
  if (o.k < 3) { a.rows = clamp(Math.round(o.rows) || 1, 1, 40); a.gap = o.gap >= 1 ? o.gap : 12 }
  if (o.plant) Object.assign(a, { plant: true, n: clamp(Math.round(o.n) || 1, 1, 6000), color: HEX.test(o.color) ? o.color : '#829250' })
  if (str(o.parent, 80)) a.parent = o.parent
  if (o.space > 0 && o.space <= 400) a.space = o.space
  if (o.plant) { if (o.rows >= 2) a.rows = clamp(Math.round(o.rows), 2, 60); if (o.apart > 0 && o.apart <= 400) a.apart = o.apart; if (o.dir === 'x' || o.dir === 'y') a.dir = o.dir }
  if (['seed', 'sow', 'plant'].includes(o.from)) a.from = o.from
  if (o.fall) a.fall = true
  for (const [k, max] of [['weeks', 20], ['germ', 60], ['mature', 400], ['water', 30]]) if (o[k] >= 1 && o[k] <= max) a[k] = Math.round(o[k])
  if ([0, 1, 2].includes(o.sprite)) a.sprite = o.sprite
  if (str(o.look)) a.look = str(o.look, 80)
  if (str(o.notes)) a.notes = str(o.notes)
  for (const d of ['sow', 'date', 'planted', 'over', 'seeded']) if (isDate(o[d])) a[d] = o[d]
  const r = o.reference
  if (r && str(r.name)) { a.reference = {}; for (const f of ['id', 'name', 'scientific', 'photo', 'credit', 'gap', 'days']) if (str(r[f], 400)) a.reference[f] = r[f]; if (Number.isInteger(r.taxon)) a.reference.taxon = r.taxon; if (a.reference.gap && !GAP.test(a.reference.gap)) delete a.reference.gap; if (a.reference.days && !GAP.test(a.reference.days)) delete a.reference.days }
  return a
}
const GAP = /^\d{1,3}(\.\d+)?(–\d{1,3}(\.\d+)?)?$/
function cleanLog(l) {
  if (!l || !['Water', 'Harvest'].includes(l.mode) || !isDate(l.date)) return
  const a = { id: str(l.id, 80) || uid(), t: num(l.t) ? l.t : 0, item: str(l.item, 80) || '', name: str(l.name, 140) || '', mode: l.mode, date: l.date }
  if (str(l.notes)) a.notes = str(l.notes)
  if (l.mode === 'Harvest') { a.qty = +l.qty > 0 ? +l.qty : 0; a.unit = UNITS.includes(l.unit) ? l.unit : 'count' }
  return a
}
function cleanCustom(c) {
  if (!c || !str(c.name) || !GAP.test(c.gap)) return
  const a = { id: str(c.id, 80) || uid(), t: num(c.t) ? c.t : 0, name: str(c.name, 45), gap: c.gap, cat: 4, custom: 1, look: P.all.find(p => p.id === c.like)?.look }
  if (P.all.some(p => p.id === c.like)) a.like = c.like
  if (GAP.test(c.days)) a.days = c.days
  if (str(c.family)) a.family = str(c.family, 30)
  if (c.perennial) a.perennial = 1
  if (c.long) a.long = 1
  for (const k of ['germ', 'water']) if (c[k] >= 1 && c[k] <= 60) a[k] = Math.round(c[k])
  if (Array.isArray(c.out) && c.out.length === 2 && c.out.every(num)) a.out = c.out
  if (c.how === 'set') a.how = 'set'
  if (Array.isArray(c.start) && c.start.length === 2 && c.start.every(num)) a.start = c.start
  if (Array.isArray(c.fall) && c.fall.length === 2 && c.fall.every(num)) a.fall = c.fall
  return a
}
const cleanGone = g => Object.fromEntries(Object.entries(g && typeof g === 'object' ? g : {}).filter(([, t]) => num(t)))
function cleanSeason(s) {
  if (!s || !Array.isArray(s.items) || !Array.isArray(s.logs)) return
  const pick = (list, fn) => { const seen = new Set(); return list.map(fn).filter(a => a && !seen.has(a.id) && seen.add(a.id)) }
  const items = pick(s.items, cleanItem), logs = pick(s.logs, cleanLog), beds = new Set(items.filter(isBed).map(o => o.id))
  for (const o of items) if (o.parent && !beds.has(o.parent)) delete o.parent
  return { items, logs, gone: cleanGone(s.gone), lost: s.items.length - items.length + s.logs.length - logs.length }
}
const blank = () => ({ v: 3, gardens: {}, gone: {}, custom: [], customGone: {} })
const newGarden = (name, settings = {}) => ({ settings: { t: 0, made: Date.now(), w: 50, h: 24, soil: 'loam', ...settings, name }, seasons: {}, picks: [], picksGone: {} })
const newSeason = () => ({ items: [], logs: [], gone: {} })
function cleanGarden(g) {
  if (!g || !g.seasons || typeof g.seasons !== 'object') return null
  const s = g.settings || {}, out = { settings: { t: num(s.t) ? s.t : 0, made: num(s.made) ? s.made : 0, name: str(s.name, 45) || 'Home garden', w: s.w >= 4 && s.w <= 200 ? s.w : 50, h: s.h >= 4 && s.h <= 200 ? s.h : 24, soil: SOIL[s.soil] ? s.soil : 'loam' }, seasons: {} }; let lost = 0
  for (const k of ['lastFrost', 'firstFrost']) if (isMonthDay(s[k])) out.settings[k] = s[k]
  const at = s.place, c = s.climate
  if (at && /^\d{5}$/.test(at.zip) && [at.lat, at.lon].every(num)) out.settings.place = { zip: at.zip, name: str(at.name, 80) || at.zip, lat: at.lat, lon: at.lon, elev: num(at.elev) ? at.elev : 0 }
  if (c && [c.last, c.first].every(a => Array.isArray(a) && a.length === 3 && a.every(isMonthDay))) out.settings.climate = { last: c.last, first: c.first, from: str(c.from, 160) || '', years: num(c.years) ? c.years : 0, thru: num(c.thru) ? c.thru : 0, ...(Array.isArray(c.lows) && c.lows.length === 52 && c.lows.every(num) ? { lows: c.lows } : {}) }
  if (Number.isInteger(s.care) && s.care >= 0 && s.care <= 2) out.settings.care = s.care
  for (const [y, q] of Object.entries(g.seasons)) {
    const c = /^\d{4}$/.test(y) && cleanSeason(q)
    if (!c) return null
    lost += c.lost; delete c.lost; out.seasons[y] = c
  }
  /* The plants she has put on this garden's list, planted or not. */
  const seen = new Set(); out.picks = (Array.isArray(g.picks) ? g.picks : []).filter(a => a && str(a.id, 80) && !seen.has(a.id) && seen.add(a.id)).map(a => ({ id: str(a.id, 80), t: num(a.t) ? a.t : 0 })); out.picksGone = cleanGone(g.picksGone)
  return { garden: out, lost }
}
/* Returns a safe copy of a saved garden book, or null when it can't be read. `lost` counts entries that had to be dropped.
   Version 2 held a single garden, which becomes the one called "home" on every device. */
function clean(d) {
  if (d?.v === 2) d = { ...d, v: 3, gardens: { home: { settings: { ...d.settings, name: 'Home garden' }, seasons: d.seasons } } }
  if (!d || d.v !== 3 || !d.gardens || typeof d.gardens !== 'object') return null
  const out = blank(); let lost = 0
  for (const [id, g] of Object.entries(d.gardens)) { const c = cleanGarden(g); if (!c) return null; lost += c.lost; out.gardens[id] = c.garden }
  out.gone = cleanGone(d.gone)
  out.custom = (Array.isArray(d.custom) ? d.custom : []).map(cleanCustom).filter(Boolean)
  out.customGone = cleanGone(d.customGone)
  return { doc: out, lost }
}
/* The first version kept one garden: {items, logs}. Logs pointed at plants with `id`. */
function fromV1(d, today, fallback = +today.slice(0, 4)) {
  if (!d || !Array.isArray(d.items) || !Array.isArray(d.logs)) return null
  const s = cleanSeason({ items: d.items, logs: d.logs.map(l => ({ ...l, item: l?.id, id: uid() })) })
  const lost = s.lost; delete s.lost
  expand(s)
  for (const o of s.items) if (o.sow && o.sow <= today && !o.planted) o.planted = o.sow
  const years = [...s.items.flatMap(o => [o.sow, o.date]), ...s.logs.map(l => l.date)].filter(Boolean).map(v => +v.slice(0, 4))
  const year = years.length ? Math.max(...years) : fallback, doc = blank()
  doc.gardens.home = { settings: { t: 0, made: 0, name: 'Home garden', w: 50, h: 24, soil: 'loam' }, seasons: { [year]: s }, picks: [], picksGone: {} }
  return { doc, year: String(year), lost }
}
/* Old picture beds become a plain bed with rows in it. */
function expand(s) {
  const tint = ['#a84d38', '#7e9e42', '#bc7994']
  for (const o of [...s.items]) {
    if (o.kind || o.plant || o.k > 2) continue
    const { k, rows, gap } = o; o.k = 6; delete o.rows; delete o.gap
    for (let j = 0; j < rows; j++) {
      const herb = o.name === 'Kitchen herbs'
      s.items.push({ id: uid(), t: 0, k: 6, plant: true, parent: o.id, x: o.x, y: o.y + ((j + .5) / rows - .5) * o.h, w: o.w, h: Math.min(36, o.h / rows), name: herb ? j ? 'Parsley' : 'Dill' : o.name, color: herb ? j ? '#548557' : '#a69e45' : tint[k], n: herb ? j ? 5 : 7 : clamp(Math.floor(o.w * .6 / gap), 1, 600), ...(herb ? {} : { sprite: k }) })
    }
  }
}

/* ---------- saving and merging ----------
   Every entry carries `t`, the time it last changed, and deletions are remembered in `gone`.
   Merging keeps the newest version of each entry, so two devices or tabs can both save safely. */
const sameItem = (a, b) => JSON.stringify(sortKeys({ ...a, t: 0 })) === JSON.stringify(sortKeys({ ...b, t: 0 }))
function sortKeys(v) { return Array.isArray(v) ? v.map(sortKeys) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().filter(k => v[k] !== undefined).map(k => [k, sortKeys(v[k])])) : v }
const byId = (a, b) => a.id < b.id ? -1 : 1
const canon = d => JSON.stringify(sortKeys({ ...d, custom: [...d.custom].sort(byId), gardens: Object.fromEntries(Object.entries(d.gardens).map(([id, g]) => [id, { ...g, picks: [...g.picks].sort(byId), seasons: Object.fromEntries(Object.entries(g.seasons).map(([y, s]) => [y, { ...s, items: [...s.items].sort(byId), logs: [...s.logs].sort(byId) }])) }])) }))
const same = (a, b) => canon(a) === canon(b)
function stampList(before, after, gone, now) {
  const old = new Map(before.map(o => [o.id, o]))
  for (const o of after) {
    const p = old.get(o.id); old.delete(o.id)
    if (!p) { o.t = Math.max(now, (gone[o.id] || 0) + 1); delete gone[o.id] } else if (!sameItem(p, o)) o.t = Math.max(now, p.t + 1); else o.t = p.t
  }
  for (const [id, p] of old) gone[id] = Math.max(now, p.t + 1)
}
/* Marks what changed since the last save. */
function stamp(before, after, now = Date.now()) {
  after.gone = { ...before.gone, ...after.gone }
  for (const id in before.gardens) if (!after.gardens[id]) after.gone[id] = Math.max(now, latest(before.gardens[id]) + 1)
  for (const id in after.gardens) {
    const old = before.gardens[id], b = old || { settings: { t: 0 }, seasons: {} }, a = after.gardens[id]
    for (const y of new Set([...Object.keys(b.seasons), ...Object.keys(a.seasons)])) {
      const p = b.seasons[y] || newSeason(), q = a.seasons[y] ??= newSeason()
      q.gone = { ...p.gone, ...q.gone }
      stampList(p.items, q.items, q.gone, now); stampList(p.logs, q.logs, q.gone, now)
    }
    a.picksGone = { ...b.picksGone, ...a.picksGone }; stampList(b.picks || [], a.picks ??= [], a.picksGone, now)
    a.settings.t = old && sameItem(b.settings, a.settings) ? b.settings.t : Math.max(now, b.settings.t + 1, (after.gone[id] || 0) + 1)
    delete after.gone[id]
  }
  after.customGone = { ...before.customGone, ...after.customGone }
  stampList(before.custom, after.custom, after.customGone, now)
  return after
}
const latest = g => Math.max(g.settings.t, ...(g.picks || []).map(o => o.t), ...Object.values(g.picksGone || {}), ...Object.values(g.seasons).flatMap(s => [...s.items.map(o => o.t), ...s.logs.map(o => o.t), ...Object.values(s.gone)]))
function mergeList(a, b, gone) {
  const m = new Map(a.map(o => [o.id, o]))
  for (const o of b) { const p = m.get(o.id); if (!p || o.t > p.t || o.t === p.t && canonItem(o) > canonItem(p)) m.set(o.id, o) }
  return [...m.values()].filter(o => !(gone[o.id] >= o.t))
}
const canonItem = o => JSON.stringify(sortKeys(o))
const mergeGone = (a, b) => { const g = { ...a }; for (const id in b) g[id] = Math.max(g[id] || 0, b[id]); return g }
const newer = (a, b) => b.t > a.t || b.t === a.t && canonItem(b) > canonItem(a) ? b : a
function mergeGarden(a, b) {
  const picksGone = mergeGone(a.picksGone, b.picksGone), out = { settings: newer(a.settings, b.settings), seasons: {}, picks: mergeList(a.picks, b.picks, picksGone), picksGone }
  for (const o of out.picks) delete picksGone[o.id]
  for (const y of new Set([...Object.keys(a.seasons), ...Object.keys(b.seasons)])) {
    const p = a.seasons[y] || newSeason(), q = b.seasons[y] || newSeason(), gone = mergeGone(p.gone, q.gone)
    const items = mergeList(p.items, q.items, gone), beds = new Set(items.filter(isBed).map(o => o.id))
    const s = out.seasons[y] = { items: items.map(o => o.parent && !beds.has(o.parent) ? (({ parent, ...r }) => r)(o) : o), logs: mergeList(p.logs, q.logs, gone), gone }
    for (const o of [...s.items, ...s.logs]) delete gone[o.id]
  }
  return out
}
function merge(a, b) {
  const out = blank(); out.gone = mergeGone(a.gone, b.gone)
  for (const id of new Set([...Object.keys(a.gardens), ...Object.keys(b.gardens)])) {
    const p = a.gardens[id], q = b.gardens[id], g = p && q ? mergeGarden(p, q) : p || q
    if (out.gone[id] >= latest(g)) continue
    out.gardens[id] = g; delete out.gone[id]
  }
  out.customGone = mergeGone(a.customGone, b.customGone)
  out.custom = mergeList(a.custom, b.custom, out.customGone)
  for (const o of out.custom) delete out.customGone[o.id]
  return structuredClone(out)
}

/* ---------- spacing ---------- */
function guide(o) {
  if (!o) return
  const r = o.reference, own = r?.id && P.list().find(p => p.id === r.id), named = P.match(r?.name) || P.match(o.name)
  if (own) return own
  if (r?.gap) return { ...named, ...r, id: named?.id }
  return named || (r ? { ...r, id: undefined } : undefined)
}
/* A planting is a box of evenly spaced rows. `space` is inches between plants, `apart` is inches between rows. */
const across = o => o.dir ? o.dir === 'x' : o.w >= o.h
const longOf = o => across(o) ? o.w : o.h, shortOf = o => across(o) ? o.h : o.w, rowsOf = o => o.rows || 1
const toIn = n => n * 12 / FT
const fits = (len, inches) => clamp(Math.floor(toIn(len) / inches + 1e-6), 1, 600)
const spaceOf = o => o.space || toIn(longOf(o)) / (o.n / rowsOf(o))
const apartOf = o => o.apart || Math.max(toIn(shortOf(o)) / rowsOf(o), P.gapMin(guide(o)) || 0)
function setRows(o, n) { if (n > 1) o.rows = n; else delete o.rows }
/* After a box changes size, both spacings stay put and the counts follow: longer adds plants, deeper adds rows. */
function refit(o, was) {
  const lone = o.n === 1 && !o.space, space = lone ? Math.max(toIn(longOf(was)), P.gapMax(guide(o)) || 0) : spaceOf(was), apart = apartOf(was)
  if (shortOf(o) !== shortOf(was)) { const r = clamp(Math.floor(toIn(shortOf(o)) / apart + 1e-6), 1, 60); setRows(o, r); if (r > 1) o.apart = apart }
  o.n = fits(longOf(o), space) * rowsOf(o)
  if (lone && o.n > 1) o.space = space
}
const kids = (items, b) => items.filter(o => isPlant(o) && o.parent === b.id && !o.over)
/* The most ground a bed needs at any one time, so an early crop and a late one can share it. */
function peak(bed, items, g, year) {
  const list = kids(items, bed).map(a => { const p = g && plan(a, g, year); return { need: a.n * (P.gapMin(guide(a)) || 0) ** 2 / 144, from: p?.out || '', to: p?.end || '9999' } })
  return Math.max(0, ...list.map(a => list.filter(b => b.from <= a.from && b.to > a.from).reduce((s, b) => s + b.need, 0)))
}
function crowding(o, items, g, year) {
  if (isPlant(o) && !o.over) {
    const p = guide(o), min = P.gapMin(p), got = toIn(longOf(o)) / (o.n / rowsOf(o)), row = toIn(shortOf(o)) / rowsOf(o)
    if (min && o.n > rowsOf(o) && got < min * .8) return { text: 'Too close: ' + got.toFixed(got < 10 ? 1 : 0) + ' in apart, ' + p.name + ' needs ' + P.inches(p.gap), room: fits(longOf(o), min) * rowsOf(o) }
    if (min && rowsOf(o) > 1 && row < min * .8) return { text: 'Rows too close: ' + row.toFixed(row < 10 ? 1 : 0) + ' in apart, ' + p.name + ' needs ' + P.inches(p.gap) }
  }
  if (isBed(o)) {
    const area = o.w * o.h / FT ** 2, need = peak(o, items, g, year)
    if (need > area * 1.15) return { text: 'Too full: these plants want about ' + Math.ceil(need) + ' sq ft and the bed has ' + +area.toFixed(1) }
  }
}

/* ---------- timing ---------- */
function windows(p, s, year) {
  if (!p) return []
  const out = [], last = s.lastFrost && inYear(s.lastFrost, year), first = s.firstFrost && inYear(s.firstFrost, year), wk = (d, n) => plusDays(d, n * 7)
  if (last && p.out) {
    if (p.start) out.push({ kind: 'start', label: 'Start seeds indoors', from: wk(last, p.out[0] - p.start[1]), to: wk(last, p.out[0] - p.start[0]) })
    out.push({ kind: 'out', label: p.how === 'set' ? 'Set out plants' : 'Sow outside', from: wk(last, p.out[0]), to: wk(last, p.out[1]) })
  }
  if (first && p.fall) out.push({ kind: 'fall', label: p.out ? 'Plant again for fall' : 'Plant in fall', from: wk(first, -p.fall[0]), to: wk(first, -p.fall[1]) })
  return out
}
const mid = v => Math.round((v[0] + v.at(-1)) / 2)
/* What the forecast says for a place, set by the page and never saved: the last cold night in sight, and rainy days. */
const outlook = {}, spot = s => s.place ? s.place.lat + ',' + s.place.lon : ''
function setOutlook(place, days, today, frost = 36) {
  const cold = days.filter(d => d.date >= today && d.low <= frost)
  outlook[spot({ place })] = { cold, wet: days.filter(d => d.date <= today && d.rain >= .4).map(d => d.date) }
}
/* Everything about one planting's year, worked out from its planting date.
   With no date of its own, it takes the first good day the frost dates allow. */
function plan(o, g, year) {
  const p = guide(o) || {}, s = g.settings, first = s.firstFrost && inYear(s.firstFrost, year)
  const from = o.from || (p.how === 'set' ? p.start ? 'seed' : 'plant' : p.fall && !p.out ? 'plant' : 'sow')
  const weeks = o.weeks || mid(p.start || [6]), germ = o.germ || p.germ || 10, water = o.water || Math.max(1, Math.round((p.water || 6) * SOIL[s.soil || 'loam']))
  const canFall = !!(p.out && p.fall), fall = !!p.fall && (!p.out || !!o.fall)
  const window = windows(p, s, +year).find(w => w.kind === (fall ? 'fall' : 'out')), tender = !fall && p.out?.[0] >= 0
  let out = o.planted || o.sow || window?.from, held
  /* A suggested date for something tender waits out any cold night already in the forecast. */
  if (!o.planted && !o.sow && tender && window) { const c = outlook[spot(s)]?.cold.filter(d => d.date >= out && d.date <= window.to).at(-1); if (c) { held = c; out = plusDays(c.date, 1) } }
  const r = { p, from, weeks, germ, water, fall, canFall, window, out, auto: !o.planted && !o.sow, days: o.mature ? [o.mature, o.mature] : p.days && !p.perennial ? [P.range(p.days)[0], P.range(p.days).at(-1)] : null }
  if (!out) return o.date ? { ...r, harvest: [o.date, o.date] } : r
  if (from !== 'plant') { r.start = from === 'seed' ? plusDays(out, -weeks * 7) : out; r.sprout = plusDays(r.start, germ) }
  if (r.days) { r.shift = from === 'sow' && p.how === 'set' ? mid(p.start || [0]) * 7 : from === 'seed' && p.how !== 'set' && p.start ? -weeks * 7 : 0; r.harvest = r.days.map(d => plusDays(out, Math.max(14, d + r.shift))) }
  if (o.date) r.harvest = [o.date, o.date]
  if (o.over) r.end = o.over
  else if (r.harvest && !p.perennial) r.end = p.long ? first && first > r.harvest[1] ? first : plusDays(r.harvest[1], first ? 0 : 60) : plusDays(r.harvest[1], 14)
  r.tender = tender
  if (window) {
    const early = between(out, window.from), late = between(window.to, out), span = n => n > 13 ? Math.round(n / 7) + ' weeks' : n + (n > 1 ? ' days' : ' day')
    r.good = early <= 0 && late <= 0
    r.word = early > 0 ? span(early) + ' before the usual time.' + (tender ? ' A late frost could catch it.' : ' The soil may still be cold.') : late > 0 ? span(late) + ' after the usual time.' : early === 0 ? 'The first good day for it.' : 'A good time to plant.'
    if (held) r.word = 'Moved later: ' + Math.round(held.low) + '° is forecast for ' + pretty(held.date) + '.'
    else if (tender && !o.planted) { const c = outlook[spot(s)]?.cold.filter(d => d.date >= out).at(-1); if (c) { r.good = false; r.word = Math.round(c.low) + '° is forecast for ' + pretty(c.date) + '. Better to wait until after that.' } }
    if (tender && first && r.harvest && r.harvest[0] > first) { r.good = false; r.word += ' Frost usually comes before it’s ready.' }
  }
  return r
}
const harvestOf = (o, g, year) => plan(o, g, year).harvest
/* Moves the planting date so that one of the dates it leads to lands on `date`. */
function aim(o, g, year, which, date) {
  const r = plan(o, g, year), at = { start: r.start, out: r.out, harvest: r.harvest?.[0] }[which]
  if (r.p.perennial && which === 'harvest' || !r.out || !at) { if (which === 'harvest') o.date = date; else o.sow = which === 'start' ? plusDays(date, r.from === 'seed' ? r.weeks * 7 : 0) : date; return }
  delete o.date
  const now = plan(o, g, year), real = which === 'harvest' ? now.harvest?.[0] || at : at
  o.sow = plusDays(now.out, between(real, date))
}
/* How a planting looks on a given day: not yet, growing (0 to 1), ripe or done. */
function stage(o, g, year, date) {
  const r = plan(o, g, year)
  if (!r.out) return { is: 'growing', size: 1 }
  if (date < r.out) return { is: 'before' }
  if (r.end && date > r.end) return { is: 'done' }
  if (!r.harvest || r.p.perennial) return { is: 'growing', size: 1 }
  return date >= r.harvest[0] ? { is: 'ripe', size: 1 } : { is: 'growing', size: between(r.out, date) / Math.max(1, between(r.out, r.harvest[0])) }
}
/* Watering a bed counts for everything in it. */
function lastWater(o, season) {
  const dates = season.logs.filter(l => l.mode === 'Water' && (l.item === o.id || o.parent && l.item === o.parent)).map(l => l.date)
  return dates.sort().at(-1)
}
const pretty = s => day(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
function week(g, year, today) {
  const season = g.seasons[year], s = g.settings, now = [], soon = []
  const where = o => season.items.find(b => b.id === o.parent)?.name
  const push = (t, from, to) => {
    if (from <= plusDays(today, 7)) now.push({ ...t, late: !!to && to < today, from, to }); else if (from <= plusDays(today, 120)) soon.push({ ...t, from, to })
  }
  for (const o of season.items.filter(grows)) {
    if (o.over) continue
    const r = plan(o, g, year), id = o.id, name = o.name + (where(o) ? ' in ' + where(o) : ''), why = r.auto ? 'Suggested for ' : 'Planned for '
    if (!o.planted && isPlant(o) && r.out) {
      const slack = r.auto && r.window ? r.window.to : r.out
      if (r.from === 'seed' && !o.seeded && slack >= today) push({ type: 'seed', id, title: 'Start seeds indoors: ' + o.name, note: why + pretty(r.start) }, r.start, plusDays(r.start, between(r.out, slack)))
      push({ type: 'plant', id, title: (r.from === 'sow' ? 'Sow ' : 'Plant ') + name, note: why + pretty(r.out) }, r.out, slack)
    }
    if (r.harvest && (o.planted || !isPlant(o))) push({ type: 'harvest', id, title: 'Check ' + name, note: 'Should be ready about ' + pretty(r.harvest[0]) + (r.harvest[1] !== r.harvest[0] ? ' to ' + pretty(r.harvest[1]) : '') }, r.harvest[0])
  }
  const growing = (!s.lastFrost || today >= plusDays(inYear(s.lastFrost, +year), -28)) && (!s.firstFrost || today <= inYear(s.firstFrost, +year)) && today.slice(0, 4) === String(year)
  /* Watering reminders are only for people who log their watering. */
  if (growing && season.logs.some(l => l.mode === 'Water')) for (const b of season.items) {
    const live = isBed(b) ? kids(season.items, b).filter(o => o.planted) : isPlant(b) && !b.parent && b.planted && !b.over ? [b] : []
    if (!live.length) continue
    const wet = outlook[spot(s)]?.wet.at(-1), poured = [lastWater(b, season) || live.map(o => lastWater(o, season)).filter(Boolean).sort().at(-1)].filter(Boolean), last = [...poured, ...(wet ? [wet] : [])].sort().at(-1), ago = last ? between(last, today) : null
    if (ago === null || ago >= Math.min(...live.map(o => plan(o, g, year).water))) now.push({ type: 'water', id: b.id, title: 'Water ' + b.name, note: ago === null ? 'Nothing logged yet' : 'Last watered ' + ago + ' days ago' + (wet === last ? ', by rain.' : '.') + (outlook[spot(s)] ? '' : ' Skip it if it has rained.'), from: today })
  }
  const order = { harvest: 0, plant: 1, seed: 2, water: 3 }
  now.sort((a, b) => b.late - a.late || order[a.type] - order[b.type] || (a.from < b.from ? -1 : 1))
  soon.sort((a, b) => a.from < b.from ? -1 : 1)
  const seen = new Set(), once = soon.filter(t => !seen.has(t.title + t.from) && seen.add(t.title + t.from))
  const have = new Set(season.items.filter(grows).map(o => guide(o)?.id)), ideas = []
  for (const p of P.list()) if (!have.has(p.id)) for (const w of windows(p, s, +today.slice(0, 4))) if (w.from <= today && w.to >= today) ideas.push({ plant: p, ...w })
  let frost
  if (s.firstFrost && today.slice(0, 4) === String(year)) { const n = between(today, inYear(s.firstFrost, +year)); if (n >= 0 && n <= 14) frost = n }
  /* Tender plants that are outside when a cold night is coming this week. */
  const cold = (outlook[spot(s)]?.cold || []).filter(d => d.date >= today && d.date <= plusDays(today, 7)), risk = cold.length ? season.items.filter(o => isPlant(o) && o.planted && !o.over && plan(o, g, year).tender) : []
  return { now, soon: once, ideas, frost, chill: risk.length ? { night: cold.reduce((a, b) => b.low < a.low ? b : a), plants: [...new Set(risk.map(o => o.name))] } : null }
}

/* ---------- seasons ---------- */
function nextSeason(g, from, to, plantings) {
  const s = structuredClone(g.seasons[from]), items = [], move = +to - +from
  for (const o of s.items) {
    if (o.kind === 'Measure' || isPlant(o) && !guide(o)?.perennial && !plantings || isPlant(o) && o.over && guide(o)?.perennial) continue
    const sow = o.sow
    for (const d of ['sow', 'date', 'over', 'seeded']) delete o[d]
    if (isPlant(o) && !guide(o)?.perennial) { delete o.planted; if (sow) o.sow = inYear(sow.slice(5), +sow.slice(0, 4) + move) }
    items.push(o)
  }
  return g.seasons[to] = { items, logs: [], gone: {} }
}
/* Same plant family in the same bed within three years. */
function rotation(g, year, o) {
  const p = guide(o)
  if (!isPlant(o) || !o.parent || !p?.family || p.perennial) return
  for (let y = +year - 1; y >= +year - 3; y--) {
    const old = g.seasons[y]?.items.find(a => isPlant(a) && a.parent === o.parent && guide(a)?.family === p.family)
    if (old) return { year: y, name: old.name, family: p.family }
  }
}
function harvests(g) {
  const rows = new Map(), years = Object.keys(g.seasons).sort()
  for (const y of years) for (const l of g.seasons[y].logs) if (l.mode === 'Harvest') {
    const weight = ['lb', 'oz', 'kg'].includes(l.unit), unit = weight ? 'lb' : l.unit, k = P.lower(l.name) + '|' + unit
    if (!rows.has(k)) rows.set(k, { name: l.name, unit, by: {} })
    const r = rows.get(k); r.by[y] = (r.by[y] || 0) + l.qty * (l.unit === 'oz' ? 1 / 16 : l.unit === 'kg' ? 2.20462 : 1)
  }
  return { years, rows: [...rows.values()].sort((a, b) => a.name.localeCompare(b.name)) }
}
function calendarFile(g, year, stampText) {
  const esc = v => String(v).replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n'), out = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Julias Garden//EN', 'CALSCALE:GREGORIAN'], s = g.seasons[year]
  const add = (id, date, title) => out.push('BEGIN:VEVENT', 'UID:' + id + '@julias-garden', 'DTSTAMP:' + stampText, 'DTSTART;VALUE=DATE:' + date.replaceAll('-', ''), 'DTEND;VALUE=DATE:' + plusDays(date, 1).replaceAll('-', ''), 'SUMMARY:' + esc(title), 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(title), 'TRIGGER:PT8H', 'END:VALARM', 'END:VEVENT')
  for (const o of s.items.filter(grows)) {
    if (o.over) continue
    const place = s.items.find(b => b.id === o.parent)?.name, name = o.name + (place ? ' (' + place + ')' : '')
    const r = plan(o, g, year), h = r.harvest
    if (isPlant(o) && !o.planted && r.out) { if (r.from === 'seed') add(o.id + '-seed', r.start, 'Start seeds indoors: ' + o.name); add(o.id + '-plant', r.out, (r.from === 'sow' ? 'Sow ' : 'Plant ') + name) }
    if (h) add(o.id + '-harvest', h[0], 'Harvest ' + name)
  }
  return out.concat('END:VCALENDAR', '').join('\r\n')
}
return { FT, SOIL, setOutlook, newGarden, newSeason, plan, aim, stage, peak, UNITS, clamp, uid, isPlant, isBed, isTree, grows, key, day, plusDays, between, isDate, isMonthDay, inYear, pretty, clean, cleanCustom, fromV1, blank, stamp, merge, same, guide, fits, across, longOf, shortOf, rowsOf, apartOf, setRows, spaceOf, refit, kids, crowding, windows, harvestOf, lastWater, week, nextSeason, rotation, harvests, calendarFile }
})()
if (typeof module !== 'undefined') module.exports = Core
