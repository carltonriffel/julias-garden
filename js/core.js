/* Garden rules with no page code, so they can be tested with: node --test
   Scale: 20 units = 1 foot. */
const Core = (() => {
const P = typeof Plants !== 'undefined' ? Plants : require('./plants.js')
const FT = 20, WIDTH = 1000, HEIGHT = 480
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
const HEX = /^#[0-9a-f]{6}$/i, KINDS = ['Path', 'Pencil', 'Line', 'Measure'], UNITS = ['lb', 'oz', 'count', 'stems', 'kg']
const str = (v, max = 2000) => typeof v === 'string' ? v.slice(0, max) : undefined
const num = Number.isFinite
function cleanItem(o) {
  if (!o || typeof o !== 'object') return
  const base = { id: str(o.id, 80) || uid(), t: num(o.t) ? o.t : 0 }
  if (KINDS.includes(o.kind)) {
    if (!Array.isArray(o.pts) || !o.pts.length || !o.pts.every(p => Array.isArray(p) && p.length === 2 && p.every(num))) return
    return { ...base, kind: o.kind, pts: o.pts }
  }
  if (!num(o.x) || !num(o.y)) return
  if (o.kind === 'Label') return { ...base, kind: 'Label', x: o.x, y: o.y, name: str(o.name, 140) || 'Note' }
  if (o.kind || !Number.isInteger(o.k) || o.k < 0 || o.k > 6 || !(o.w > 0 && o.w <= WIDTH) || !(o.h > 0 && o.h <= HEIGHT)) return
  const a = { ...base, k: o.k, x: o.x, y: o.y, w: o.w, h: o.h, name: str(o.name, 140) || 'Unnamed' }
  if (o.k < 3) { a.rows = clamp(Math.round(o.rows) || 1, 1, 40); a.gap = o.gap >= 1 ? o.gap : 12 }
  if (o.plant) Object.assign(a, { plant: true, n: clamp(Math.round(o.n) || 1, 1, 600), color: HEX.test(o.color) ? o.color : '#829250' })
  if (str(o.parent, 80)) a.parent = o.parent
  if (o.space > 0 && o.space <= 400) a.space = o.space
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
const blank = () => ({ v: 2, seasons: {}, settings: { t: 0 }, custom: [], customGone: {} })
/* Returns a safe copy of a saved garden, or null when it can't be read. `lost` counts entries that had to be dropped. */
function clean(d) {
  if (!d || d.v !== 2 || !d.seasons || typeof d.seasons !== 'object') return null
  const out = blank(); let lost = 0
  for (const [y, s] of Object.entries(d.seasons)) {
    const c = /^\d{4}$/.test(y) && cleanSeason(s)
    if (!c) return null
    lost += c.lost; delete c.lost; out.seasons[y] = c
  }
  const s = d.settings || {}
  if (isMonthDay(s.lastFrost)) out.settings.lastFrost = s.lastFrost
  if (isMonthDay(s.firstFrost)) out.settings.firstFrost = s.firstFrost
  if (s.waterDays >= 1 && s.waterDays <= 30) out.settings.waterDays = Math.round(s.waterDays)
  out.settings.t = num(s.t) ? s.t : 0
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
  doc.seasons[year] = s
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
const canon = d => JSON.stringify(sortKeys({ ...d, custom: [...d.custom].sort(byId), seasons: Object.fromEntries(Object.entries(d.seasons).map(([y, s]) => [y, { ...s, items: [...s.items].sort(byId), logs: [...s.logs].sort(byId) }])) }))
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
  for (const y of new Set([...Object.keys(before.seasons), ...Object.keys(after.seasons)])) {
    const b = before.seasons[y] || { items: [], logs: [], gone: {} }, a = after.seasons[y] ??= { items: [], logs: [], gone: {} }
    a.gone = { ...b.gone, ...a.gone }
    stampList(b.items, a.items, a.gone, now); stampList(b.logs, a.logs, a.gone, now)
  }
  after.customGone = { ...before.customGone, ...after.customGone }
  stampList(before.custom, after.custom, after.customGone, now)
  after.settings.t = sameItem(before.settings, after.settings) ? before.settings.t : Math.max(now, before.settings.t + 1)
  return after
}
function mergeList(a, b, gone) {
  const m = new Map(a.map(o => [o.id, o]))
  for (const o of b) { const p = m.get(o.id); if (!p || o.t > p.t || o.t === p.t && canonItem(o) > canonItem(p)) m.set(o.id, o) }
  return [...m.values()].filter(o => !(gone[o.id] >= o.t))
}
const canonItem = o => JSON.stringify(sortKeys(o))
const mergeGone = (a, b) => { const g = { ...a }; for (const id in b) g[id] = Math.max(g[id] || 0, b[id]); return g }
function merge(a, b) {
  const out = blank()
  for (const y of new Set([...Object.keys(a.seasons), ...Object.keys(b.seasons)])) {
    const e = { items: [], logs: [], gone: {} }, p = a.seasons[y] || e, q = b.seasons[y] || e, gone = mergeGone(p.gone, q.gone)
    const items = mergeList(p.items, q.items, gone), beds = new Set(items.filter(isBed).map(o => o.id))
    out.seasons[y] = { items: items.map(o => o.parent && !beds.has(o.parent) ? (({ parent, ...r }) => r)(o) : o), logs: mergeList(p.logs, q.logs, gone), gone }
    for (const o of [...out.seasons[y].items, ...out.seasons[y].logs]) delete gone[o.id]
  }
  out.customGone = mergeGone(a.customGone, b.customGone)
  out.custom = mergeList(a.custom, b.custom, out.customGone)
  for (const o of out.custom) delete out.customGone[o.id]
  out.settings = structuredClone(b.settings.t > a.settings.t || b.settings.t === a.settings.t && canonItem(b.settings) > canonItem(a.settings) ? b.settings : a.settings)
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
const lengthIn = o => Math.max(o.w, o.h) * 12 / FT
const fits = (len, inches) => clamp(Math.floor(len * 12 / FT / inches + 1e-6), 1, 600)
const spaceOf = o => o.space || lengthIn(o) / o.n
/* When a row changes length, the spacing stays put and the count follows. */
function refit(o, oldLength) {
  if (o.n === 1 && !o.space) return
  const inches = o.space || oldLength * 12 / FT / o.n
  o.n = fits(Math.max(o.w, o.h), inches)
}
const kids = (items, b) => items.filter(o => isPlant(o) && o.parent === b.id && !o.over)
function crowding(o, items) {
  if (isPlant(o) && !o.over) {
    const p = guide(o), min = P.gapMin(p), got = lengthIn(o) / o.n
    if (min && o.n > 1 && got < min * .8) return { text: 'Too close: ' + got.toFixed(got < 10 ? 1 : 0) + ' in apart, ' + p.name + ' needs ' + P.inches(p.gap), room: fits(Math.max(o.w, o.h), min) }
  }
  if (isBed(o)) {
    const area = o.w * o.h / FT ** 2, need = kids(items, o).reduce((s, a) => s + a.n * (P.gapMin(guide(a)) || 0) ** 2 / 144, 0)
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
function harvestOf(o) {
  if (o.date) return [o.date, o.date]
  const p = guide(o), from = o.planted || o.sow
  if (!from || !p?.days || isPlant(o) && p.perennial) return
  const [a, b = a] = P.range(p.days)
  return [plusDays(from, a), plusDays(from, b)]
}
/* Watering a bed counts for everything in it. */
function lastWater(o, season) {
  const dates = season.logs.filter(l => l.mode === 'Water' && (l.item === o.id || o.parent && l.item === o.parent)).map(l => l.date)
  return dates.sort().at(-1)
}
const pretty = s => day(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
function week(doc, year, today) {
  const season = doc.seasons[year], s = doc.settings, now = [], soon = []
  const where = o => season.items.find(b => b.id === o.parent)?.name
  const push = (t, from, to) => {
    if (from <= plusDays(today, 7)) now.push({ ...t, late: !!to && to < today, from, to }); else if (from <= plusDays(today, 120)) soon.push({ ...t, from, to })
  }
  for (const o of season.items.filter(grows)) {
    if (o.over) continue
    const p = guide(o), id = o.id, name = o.name + (where(o) ? ' in ' + where(o) : '')
    if (!o.planted && isPlant(o)) {
      if (o.sow) push({ type: 'plant', id, title: 'Plant ' + name, note: o.sow < today ? 'Planned for ' + pretty(o.sow) : 'Planned' }, o.sow, o.sow)
      const ws = windows(p, s, +year), out = ws.find(w => w.kind !== 'start' && w.to >= today) || ws.findLast(w => w.kind !== 'start')
      const start = ws.find(w => w.kind === 'start')
      if (start && !o.seeded && start.to >= today && !(o.sow && o.sow <= start.from)) push({ type: 'seed', id, title: 'Start seeds indoors: ' + o.name, note: 'Best ' + pretty(start.from) + ' to ' + pretty(start.to) }, start.from, start.to)
      if (!o.sow && out) push({ type: 'plant', id, title: (out.label.startsWith('Sow') ? 'Sow ' : 'Plant ') + name, note: out.to < today ? 'The usual window closed ' + pretty(out.to) : 'Best ' + pretty(out.from) + ' to ' + pretty(out.to) }, out.from, out.to)
    }
    const h = (o.planted || !isPlant(o)) && harvestOf(o)
    if (h) push({ type: 'harvest', id, title: 'Check ' + name, note: 'Should be ready about ' + pretty(h[0]) + (h[1] !== h[0] ? ' to ' + pretty(h[1]) : '') }, h[0])
  }
  const growing = (!s.lastFrost || today >= plusDays(inYear(s.lastFrost, +year), -28)) && (!s.firstFrost || today <= inYear(s.firstFrost, +year)) && today.slice(0, 4) === String(year)
  if (growing) for (const b of season.items) {
    const live = isBed(b) ? kids(season.items, b).filter(o => o.planted) : isPlant(b) && !b.parent && b.planted && !b.over ? [b] : []
    if (!live.length) continue
    const last = lastWater(b, season) || live.map(o => lastWater(o, season)).filter(Boolean).sort().at(-1), ago = last ? between(last, today) : null
    if (ago === null || ago >= (s.waterDays || 3)) now.push({ type: 'water', id: b.id, title: 'Water ' + b.name, note: ago === null ? 'Nothing logged yet' : 'Last watered ' + ago + ' days ago. Skip it if it has rained.', from: today })
  }
  const order = { harvest: 0, plant: 1, seed: 2, water: 3 }
  now.sort((a, b) => b.late - a.late || order[a.type] - order[b.type] || (a.from < b.from ? -1 : 1))
  soon.sort((a, b) => a.from < b.from ? -1 : 1)
  const seen = new Set(), once = soon.filter(t => !seen.has(t.title + t.from) && seen.add(t.title + t.from))
  const have = new Set(season.items.filter(grows).map(o => guide(o)?.id)), ideas = []
  for (const p of P.list()) if (!have.has(p.id)) for (const w of windows(p, s, +today.slice(0, 4))) if (w.from <= today && w.to >= today) ideas.push({ plant: p, ...w })
  let frost
  if (s.firstFrost && today.slice(0, 4) === String(year)) { const n = between(today, inYear(s.firstFrost, +year)); if (n >= 0 && n <= 14) frost = n }
  return { now, soon: once, ideas, frost }
}

/* ---------- seasons ---------- */
function nextSeason(doc, from, to) {
  const s = structuredClone(doc.seasons[from]), items = []
  for (const o of s.items) {
    if (o.kind === 'Measure' || isPlant(o) && (o.over || !guide(o)?.perennial)) continue
    for (const d of ['sow', 'date', 'over', 'seeded']) delete o[d]
    items.push(o)
  }
  return doc.seasons[to] = { items, logs: [], gone: {} }
}
/* Same plant family in the same bed within three years. */
function rotation(doc, year, o) {
  const p = guide(o)
  if (!isPlant(o) || !o.parent || !p?.family || p.perennial) return
  for (let y = +year - 1; y >= +year - 3; y--) {
    const old = doc.seasons[y]?.items.find(a => isPlant(a) && a.parent === o.parent && guide(a)?.family === p.family)
    if (old) return { year: y, name: old.name, family: p.family }
  }
}
function harvests(doc) {
  const rows = new Map(), years = Object.keys(doc.seasons).sort()
  for (const y of years) for (const l of doc.seasons[y].logs) if (l.mode === 'Harvest') {
    const weight = ['lb', 'oz', 'kg'].includes(l.unit), unit = weight ? 'lb' : l.unit, k = P.lower(l.name) + '|' + unit
    if (!rows.has(k)) rows.set(k, { name: l.name, unit, by: {} })
    const r = rows.get(k); r.by[y] = (r.by[y] || 0) + l.qty * (l.unit === 'oz' ? 1 / 16 : l.unit === 'kg' ? 2.20462 : 1)
  }
  return { years, rows: [...rows.values()].sort((a, b) => a.name.localeCompare(b.name)) }
}
function calendarFile(doc, year, stampText) {
  const esc = v => String(v).replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n'), out = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Julias Garden//EN', 'CALSCALE:GREGORIAN'], s = doc.seasons[year]
  const add = (id, date, title) => out.push('BEGIN:VEVENT', 'UID:' + id + '@julias-garden', 'DTSTAMP:' + stampText, 'DTSTART;VALUE=DATE:' + date.replaceAll('-', ''), 'DTEND;VALUE=DATE:' + plusDays(date, 1).replaceAll('-', ''), 'SUMMARY:' + esc(title), 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(title), 'TRIGGER:PT8H', 'END:VALARM', 'END:VEVENT')
  for (const o of s.items.filter(grows)) {
    if (o.over) continue
    const place = s.items.find(b => b.id === o.parent)?.name, name = o.name + (place ? ' (' + place + ')' : '')
    if (o.sow && !o.planted) add(o.id + '-plant', o.sow, 'Plant ' + name)
    const h = harvestOf(o); if (h) add(o.id + '-harvest', h[0], 'Harvest ' + name)
  }
  return out.concat('END:VCALENDAR', '').join('\r\n')
}
return { FT, WIDTH, HEIGHT, UNITS, clamp, uid, isPlant, isBed, isTree, grows, key, day, plusDays, between, isDate, isMonthDay, inYear, pretty, clean, cleanCustom, fromV1, blank, stamp, merge, same, guide, fits, lengthIn, spaceOf, refit, kids, crowding, windows, harvestOf, lastWater, week, nextSeason, rotation, harvests, calendarFile }
})()
if (typeof module !== 'undefined') module.exports = Core
