/* The page itself: saving, drawing, and every button. Rules live in core.js, plant data in plants.js. */
const $ = (s, p = document) => p.querySelector(s)
const { FT, clamp, uid, isBed, isPlant, isTree, grows, guide, pretty } = Core
const esc = v => String(v ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const today = () => Core.key(new Date())
const map = $('#map'), dlg = $('dialog'), form = $('dialog form'), command = $('#cmd input')

/* ---------- icons and small builders ---------- */
const paths = {
  Schedule: 'M4 5h16v16H4zM4 10h16M8 2v5M16 2v5M8 14h5M11 17h5', Clock: 'M4 12a8 8 0 1 0 16 0a8 8 0 1 0-16 0M12 7v5l3 3', Garden: 'M4 20l5-1L21 7l-4-4L5 15zM14 6l4 4', Calendar: 'M4 5h16v16H4zM4 10h16M8 2v5M16 2v5', Plants: 'M12 21v-7Q1 15 3 5Q13 6 12 14Q11 3 22 3Q22 13 12 14M6 21h12', Journal: 'M5 3h15v18H5zM9 3v18M12 8h5M12 12h5',
  Move: 'M12 2v20M2 12h20M8 6l4-4 4 4M8 18l4 4 4-4M6 8l-4 4 4 4M18 8l4 4-4 4', Bed: 'M3 4h18v16H3zM12 4v16M3 12h18', Path: 'M3 21C3 10 20 13 13 3M12 21C12 14 26 13 16 3', Water: 'M12 2Q5 11 5 15a7 7 0 0 0 14 0Q19 11 12 2M8 15q0 3 3 3', Harvest: 'M2 10h20l-3 10H5zM6 10l5-7M18 10l-5-7M9 14v3M15 14v3', Erase: 'M3 14L15 2l7 7-11 12H9zM8 9l7 7M11 21h11', More: 'M5 12h.01M12 12h.01M19 12h.01',
  Undo: 'M4 10h10a6 6 0 0 1 0 12M10 4l-6 6 6 6', Redo: 'M20 10H10a6 6 0 0 0 0 12M14 4l6 6-6 6', Menu: 'M4 5h16M4 12h16M4 19h16'
}
paths.Plant = paths.Plants
paths.Build = 'M4 21V8l2-3 2 3v13M10 21V8l2-3 2 3v13M16 21V8l2-3 2 3v13M2 11h20M2 17h20'; paths.Ground = 'M21 3l-9 9M13.500 10.500l2 2-3 3-4-4 3-3zM8.500 11.500C4 12 5 17 2 20c4 1 9 0 10.500-4.500'
const icon = n => '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="' + paths[n] + '"/></svg>'
function el(tag, props = {}, ...kids) { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e }
function control(p, text, fn, on = false, cls = '') { const b = el('button', { type: 'button', textContent: text, onclick: fn, className: cls }); if (on) { b.classList.add('on'); b.ariaPressed = 'true' } p.append(b); return b }
function iconButton(p, name, fn, on, words = true) { const b = el('button', { type: 'button', title: name, ariaLabel: name, onclick: fn, className: on ? 'on' : '' }); b.innerHTML = icon(name) + (words ? '<span>' + name + '</span>' : ''); p.append(b); return b }
function input(p, label, value, fn, type = 'text', min, max, step) {
  const i = el('input', { type, value: value ?? '', ariaLabel: label || 'Name' }), l = el('label', {}, label && type !== 'date' ? label + ' ' : '', i)
  if (type === 'number') Object.assign(i, { min, max, step })
  i.onchange = () => { if (!i.checkValidity() || !i.value.trim() && type !== 'date') { i.value = value; return } fn(type === 'number' ? +i.value : i.value) }
  p.append(l); return i
}
function pick(p, label, options, value, fn) { const s = el('select', { ariaLabel: label }); for (const [v, t] of options) s.add(new Option(t, v)); s.value = value; s.onchange = () => fn(s.value); p.append(s); return s }
let toastTimer
function toast(text, undoable) {
  const t = $('#toast'); t.replaceChildren(el('span', { textContent: text })); t.hidden = false
  if (undoable) control(t, 'Undo', () => { step(past, future); t.hidden = true })
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true }, 6000)
}

/* ---------- saving ---------- */
const KEY = 'gardenbook:v3', V2 = 'gardenbook:v2', OLD = 'gardenbook:v1', PREV = KEY + ':previous', DAMAGED = 'gardenbook:damaged', DEVICE = 'gardenbook:device'
const store = { get: k => { try { return localStorage.getItem(k) } catch { return null } }, set: (k, v) => { try { localStorage.setItem(k, v); return true } catch { return false } } }
let doc, saved, lastRaw = null, gid, year, fresh = false, unsaved = false, pending, past = [], future = []
const planYear = () => new Date().getFullYear() + (new Date().getMonth() > 9 ? 1 : 0)
const garden = () => doc.gardens[gid], season = () => garden().seasons[year], items = () => season().items
const W = () => garden().settings.w * FT, H = () => garden().settings.h * FT, U = () => clamp(cam?.s || 1, .05, 2.4)
const order = () => Object.entries(doc.gardens).sort((a, b) => a[1].settings.made - b[1].settings.made || (a[0] < b[0] ? -1 : 1)), years = () => Object.keys(garden().seasons).sort()
const plan = o => Core.plan(o, garden(), year), crowded = o => Core.crowding(o, items(), garden(), year)
/* Lands on a garden and year that exist, after anything that could have removed them. */
function settle(g = gid, y = year) {
  if (!doc.gardens[g]) g = order()[0]?.[0]
  if (!g) { g = 'home'; doc.gardens.home = Core.newGarden('Home garden') }
  gid = g; const list = years(); if (!list.length) { garden().seasons[planYear()] = Core.newSeason(); list.push(String(planYear())) }
  year = list.includes(String(y)) ? String(y) : list.at(-1); if (!by(selected)) selected = null
}
const by = id => items().find(o => o.id === id)
const read = raw => { try { return Core.clean(JSON.parse(raw)) } catch { return null } }
function make(k, x, y, w, h, name, more) { return { id: uid(), t: 0, k, x, y, w, h, name, ...more } }
function example() {
  const d = Core.blank(), g = d.gardens.home = Core.newGarden('Home garden', { made: 0 }), beds = [make(6, 350, 133, 180, 110, 'Kitchen herbs'), make(6, 622, 133, 180, 110, 'Cut flowers'), make(6, 350, 347, 180, 110, 'Salad greens'), make(6, 622, 347, 180, 80, 'New bed')]
  const row = (b, y, name) => { const p = Plants.match(name), space = Plants.gapMax(p); return make(6, b.x, b.y + y, b.w, 34, name, { plant: true, parent: b.id, space, n: Core.fits(b.w, space), color: Looks.color(p) }) }
  g.seasons[planYear()] = { logs: [], gone: {}, items: [
    { id: uid(), t: 0, kind: 'Path', pts: [[487, 478], [482, 445], [487, 378], [486, 300], [488, 240], [483, 150], [483, 71]] }, { id: uid(), t: 0, kind: 'Path', pts: [[158, 242], [280, 241], [491, 242], [712, 242], [857, 216]] },
    make(3, 136, 122, 186, 183, 'Apple'), make(5, 134, 363, 188, 146, 'English roses'), make(4, 853, 123, 183, 186, 'Greenhouse'), make(3, 861, 358, 161, 160, 'Pear'), ...beds,
    row(beds[0], -27, 'Dill'), row(beds[0], 27, 'Parsley'), row(beds[1], -27, 'Cosmos'), row(beds[1], 27, 'Lavender'), row(beds[2], -27, 'Lettuce'), row(beds[2], 27, 'Kale')] }
  return d
}
function load() {
  const now = store.get(KEY), raw = now || store.get(V2), old = store.get(OLD)
  let got = raw && read(raw), trouble
  if (raw && (!got || got.lost)) { trouble = store.set(DAMAGED, raw) ? 'kept' : 'lost' }
  if (raw && !got) { got = read(store.get(PREV)); trouble = got ? 'restored' : 'empty'; if (!store.get(DAMAGED)) trouble = 'stop' }
  if (!raw && old) {
    try { got = Core.fromV1(JSON.parse(old), today(), planYear()) } catch {}
    if (!got || got.lost) { store.set(DAMAGED, old); trouble = got ? 'kept' : 'empty' }
  }
  if (got) doc = got.doc; else { doc = example(); fresh = !raw && !old }
  lastRaw = now
  if (raw && got && !trouble) store.set(PREV, raw)
  Plants.setCustom(doc.custom); saved = structuredClone(doc)
  let device = {}; try { device = JSON.parse(store.get(DEVICE)) || {} } catch {}
  settle(device.garden, device.year)
  if (trouble) notice({
    kept: 'Part of your saved garden couldn’t be read, so those entries were left out. The full original is kept.',
    restored: 'Your last save couldn’t be read, so this is the copy from the time before. The unreadable save is kept.',
    empty: 'Your saved garden couldn’t be read, so this is the example garden. The unreadable save is kept, so nothing has been thrown away.',
    lost: 'Part of your saved garden couldn’t be read and this browser is out of space to keep the original. Download it before changing anything.',
    stop: 'Your saved garden couldn’t be read and this browser is out of space to keep the original. Download it before changing anything.'
  }[trouble], [['Download the original', () => download('garden-original.json', store.get(DAMAGED) || raw || old)], ['Restore a backup', importFile]])
}
function remember() { store.set(DEVICE, JSON.stringify({ garden: gid, year })) }
function persist() {
  const other = store.get(KEY)
  if (other && other !== lastRaw) { const got = read(other); if (got) { doc = Core.merge(doc, got.doc); past = []; future = [] } }
  const raw = JSON.stringify(doc)
  if (store.set(KEY, raw)) { lastRaw = raw; unsaved = false; fresh = false } else unsaved = true
  saved = structuredClone(doc); Plants.setCustom(doc.custom); status()
}
let asked
function save() {
  Core.stamp(saved, doc); persist(); render(); Sync.soon()
  if (!asked) { asked = true; navigator.storage?.persist?.().catch(() => {}) }
}
/* Takes in changes from another tab or device. */
function adopt(theirs) {
  const next = Core.merge(doc, theirs)
  if (Core.same(next, doc)) return
  doc = next; past = []; future = []
  settle(); persist(); render()
}
const busy = () => !!drag || live.on || dlg.open || document.activeElement?.matches('#ins :is(input:not([type=range], [type=search]), textarea)')
addEventListener('storage', e => { if (e.key !== KEY || !e.newValue || e.newValue === lastRaw) return; const got = read(e.newValue); if (!got) return; if (busy()) pending = pending ? Core.merge(pending, got.doc) : got.doc; else adopt(got.doc) })
setInterval(() => { if (pending && !busy()) { const p = pending; pending = null; adopt(p) } }, 1000)
function snapshot() { past.push(structuredClone(doc)); if (past.length > 50) past.shift(); future = [] }
function change(fn) { snapshot(); const r = fn(); save(); return r }
function step(a, b) { /* undo and redo */ if (!a.length) return; b.push(structuredClone(doc)); doc = a.pop(); settle(); save(); if (page === 'Plants') marks() }
function status() {
  const s = $('#status'), y = Sync.state()
  s.textContent = unsaved ? 'Not saved' : Sync.on() ? y.text || 'Sync on' : fresh ? 'Example garden' : 'Saved here'
  s.classList.toggle('bad', unsaved || y.bad); s.title = s.ariaLabel = s.textContent + (unsaved ? '. Export a copy' : '. Sync settings')
  const n = $('#notice')
  if (unsaved) notice('Your latest changes aren’t saved. This browser’s storage is full or turned off. Export a copy now so you don’t lose them.', [['Export a copy', exportFile], ['Try again', save]], 'unsaved')
  else if (n.dataset.kind === 'unsaved') n.hidden = true
}
$('#status').onclick = () => unsaved ? exportFile() : syncDialog()
function notice(text, actions, kind = '') {
  const n = $('#notice'); n.dataset.kind = kind; n.hidden = false; n.replaceChildren(el('span', { textContent: text }))
  for (const [t, fn] of actions) control(n, t, fn)
  if (kind !== 'unsaved') control(n, 'Dismiss', () => { n.hidden = true; status() })
}
function download(name, text, type = 'application/json') { const a = el('a', { download: name, href: URL.createObjectURL(new Blob([text], { type })) }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000) }
const exportFile = () => download('julias-garden-' + today() + '.json', JSON.stringify(doc))
function importFile() {
  const f = el('input', { type: 'file', accept: '.json,application/json' })
  f.onchange = async () => {
    let got; try { const d = JSON.parse(await f.files[0].text()); got = d.v ? Core.clean(d) : Core.fromV1(d, today(), planYear()) } catch {}
    if (!got) return toast('That file isn’t a garden backup, so nothing changed.')
    if (confirm('Replace all your gardens with the ones in this backup?' + (got.lost ? ' ' + got.lost + ' entries in it can’t be read and will be left out.' : '') + ' You can undo this before you leave.')) { snapshot(); doc = got.doc; settle(); dlg.close(); $('#notice').hidden = true; save() }
  }
  f.click()
}

/* ---------- pages ---------- */
const pages = { Garden: '#bdd0ae', Schedule: '#eacfa2', Plants: '#ebc1b6', Journal: '#d5c7dd' }
let page = 'Garden', tool = 'Move', extra = 'Label', selected = null, drag = null, cam = null, roamed = false, crop = null, spacing = 12, ink = '#829250', placing = 'Row', find = '', into = null, decor = { kind: 'Fence', style: 'sticks' }, brush = 'grass', brushes = {}, freehand = false, view = null, sched = 'Timeline', month
const sel = () => by(selected)
function go(p) { page = p; shell(); scrollTo(0, 0) }
function setTool(t) { into = t === 'Plant' && isBed(sel()) ? selected : null; if (t === 'Plant') { selected = null; if (into) crop = null } tool = t; page = 'Garden'; shell() }
const tools = ['Move', 'Bed', 'Plant', 'Build', 'Ground', 'More'], extras = { Label: 'Label', Measure: 'Measure', Pencil: 'Pencil', Line: 'Drip line', Erase: 'Erase', Water: 'Log water', Harvest: 'Log harvest' }
const active = () => ({ More: extra, Build: decor.kind, Ground: 'Path' })[tool] || tool
const kindName = o => o.kind === 'Fence' ? ({ hedge: 'Living hedge', wire: 'Wire fence' })[o.style] || (Scenery.fences[o.style] || '') + ' fence' : o.kind === 'Edging' ? (Scenery.edgings[o.style] || '') + ' edging' : o.kind === 'Path' ? (Scenery.grounds[o.style] || Scenery.grounds.path).name : extras[o.kind] || o.kind
function shell() {
  const nav = $('nav'), foot = $('footer'); nav.replaceChildren(); foot.replaceChildren()
  for (const [p, c] of Object.entries(pages)) { const b = iconButton(nav, p, () => { if (p === 'Plants') browse(); else go(p) }, page === p); b.style.setProperty('--paper', c); if (page === p) b.setAttribute('aria-current', 'page') }
  for (const t of tools) iconButton(foot, t, () => setTool(t), tool === t)
  $('#garden').hidden = page !== 'Garden'; $('#guide').hidden = page !== 'Plants'; $('#page').hidden = ['Garden', 'Plants'].includes(page)
  render()
}
function render() {
  const s = $('#season'), g = $('#which'), list = years()
  g.replaceChildren(...order().map(([id, a]) => new Option(a.settings.name, id)), new Option('＋ New garden…', 'new')); g.value = gid
  s.replaceChildren(...list.map(y => new Option(y, y)), new Option('Start ' + (+list.at(-1) + 1) + '…', 'new')); s.value = year
  $('#undo').disabled = !past.length; $('#redo').disabled = !future.length
  if (page === 'Garden') { inspect(); drawMap(); season_() } else if (page !== 'Plants') ({ Schedule: schedulePage, Journal: journalPage })[page]()
}
$('#season').onchange = e => { if (e.target.value === 'new') { e.target.value = year; startSeason() } else { year = e.target.value; month = null; selected = null; remember(); render() } }
function visit(id) { gid = id; settle(id); selected = null; view = null; month = null; cam = null; remember(); setTimeout(forecast); if (page === 'Plants') shell(); else render() }
$('#which').onchange = e => { if (e.target.value === 'new') { e.target.value = gid; addGarden() } else visit(e.target.value) }
function addGarden() {
  const s = garden().settings
  modal('New garden', field('Name', 'name', '', 'text', 'required maxlength="45" placeholder="Front yard, patio, Mom’s…"') + '<div class="pair">' + number('Rough width in feet', 'w', 20, 200, 4) + number('Rough depth in feet', 'h', 12, 200, 4) + '</div><small>Only sets the first view. You can plan beyond it.</small>' + (s.lastFrost || s.firstFrost ? '<label class="check"><input type="checkbox" name="near" checked> Same place and frost dates as ' + esc(s.name) + '</label>' : ''), d => {
    const id = uid(), g = Core.newGarden(d.name.trim() || 'New garden', { w: +d.w, h: +d.h }); if (d.near) for (const k of ['lastFrost', 'firstFrost', 'place', 'climate', 'care']) if (s[k] !== undefined) g.settings[k] = structuredClone(s[k])
    g.seasons[planYear()] = Core.newSeason(); doc.gardens[id] = g; page = 'Garden'; tool = 'Bed'; gid = id; year = String(planYear()); selected = null; view = null; cam = null; remember(); setTimeout(shell)
  }, 'Create')
}
function startSeason() {
  const next = String(+years().at(-1) + 1), from = year
  modal('Start ' + next, '<p>Beds, paths, trees and perennials carry over. ' + from + ' stays as it is, and you can switch back any time.</p><label class="check"><input type="checkbox" name="keep"> Bring this year’s plantings too, as a starting plan</label>', d => { Core.nextSeason(garden(), from, next, !!d.keep); year = next; month = null; selected = null; remember(); toast('Welcome to ' + next + '.') }, 'Start ' + next)
}
const span = $('#tools')
iconButton(span, 'Undo', () => step(past, future), false, false).id = 'undo'; iconButton(span, 'Redo', () => step(future, past), false, false).id = 'redo'; iconButton(span, 'Menu', menu, false, false)

/* ---------- moving and sizing ---------- */
const FAR = 1000 * FT
function bound(o) {
  const b = by(o.parent)
  if (b) { o.w = Math.min(o.w, b.w); o.h = Math.min(o.h, b.h); o.x = clamp(o.x, b.x - (b.w - o.w) / 2, b.x + (b.w - o.w) / 2); o.y = clamp(o.y, b.y - (b.h - o.h) / 2, b.y + (b.h - o.h) / 2) }
  else { o.x = clamp(o.x, -FAR, FAR); o.y = clamp(o.y, -FAR, FAR) }
}
/* Plants and structures that travel with a bed. */
const contents = b => items().filter(o => o.parent === b.id)
function nest(o) { const b = o.k === 7 && under(o.x, o.y); if (b && o.w <= b.w && o.h <= b.h) o.parent = b.id; else if (o.k === 7) delete o.parent }
const inside = b => items().filter(o => isPlant(o) && o.parent === b.id)
const resized = (a, b) => a.w !== b.w || a.h !== b.h
function reshape(o, x, y, w, h) {
  const was = { ...o }
  Object.assign(o, { x, y, w, h }); bound(o)
  if (isPlant(o) && resized(o, was)) { o.dir = was.dir = Core.across(was) ? 'x' : 'y'; Core.refit(o, was) }
  if (isBed(o)) for (const a of contents(o)) {
    const sx = o.w / was.w, sy = o.h / was.h, old = { ...a }, wide = Core.across(a), many = Core.rowsOf(a) > 1
    a.x = o.x + (a.x - was.x) * sx; a.y = o.y + (a.y - was.y) * sy
    if (!isPlant(a)) { bound(a); continue }
    if (a.n > 1 || a.space) { if (wide || many) a.w = Math.max(5, a.w * sx); if (!wide || many) a.h = Math.max(5, a.h * sy) }
    bound(a); if (resized(a, old)) { a.dir = old.dir = wide ? 'x' : 'y'; Core.refit(a, old) }
  }
}
/* Puts something back exactly as it was, including settings it has gained since. */
function restore(o, old) { for (const k in o) if (!(k in old)) delete o[k]; Object.assign(o, structuredClone(old)) }
/* Gives a planting this many rows, growing its box and stepping around its neighbors where there's room. */
function giveRows(o, n, apart = Core.apartOf(o)) {
  const wide = Core.across(o), b = by(o.parent), limit = b ? wide ? b.h : b.w : 100 * FT, per = Math.max(1, Math.round(o.n / Core.rowsOf(o))), side = wide ? 'h' : 'w', axis = wide ? 'y' : 'x'
  if (!o.space && per > 1) o.space = Core.spaceOf(o)
  o.dir = wide ? 'x' : 'y'; o.apart = Math.min(apart, limit * 12 / FT / n); Core.setRows(o, n); o.n = per * n; o[side] = Math.max(5, n * o.apart * FT / 12)
  bound(o)
  if (!b) return
  const near = inside(b).filter(a => a !== o && !a.over && Math.abs(a[wide ? 'x' : 'y'] - o[wide ? 'x' : 'y']) < (a[wide ? 'w' : 'h'] + o[wide ? 'w' : 'h']) / 2), free = v => near.every(a => Math.abs(a[axis] - v) >= (a[side] + o[side]) / 2 - .5), lo = b[axis] - (limit - o[side]) / 2, hi = b[axis] + (limit - o[side]) / 2
  for (let d = 0; d <= limit; d += 1) for (const v of [o[axis] + d, o[axis] - d]) if (v >= lo - .01 && v <= hi + .01 && free(v)) { o[axis] = v; return }
}
const remove = o => { season().items = items().filter(a => a !== o && a.parent !== o.id); if (!by(selected)) selected = null }
function erase(o) { const n = isBed(o) ? inside(o).length : 0; change(() => remove(o)); toast('Removed ' + (o.name || kindName(o).toLowerCase()) + (n ? ' and ' + n + (n > 1 ? ' plantings' : ' planting') : ''), true) }
function duplicate(o) {
  const a = { ...structuredClone(o), id: uid(), name: o.name + ' copy' }, kids = isBed(o) ? contents(o) : []
  if (isPlant(o)) a.name = o.name
  items().push(a); for (const c of kids) items().push({ ...structuredClone(c), id: uid(), parent: a.id })
  reshape(a, a.x + 25, a.y + 30, a.w, a.h); selected = a.id
}
const under = (x, y) => items().findLast(o => isBed(o) && Math.abs(x - o.x) <= o.w / 2 && Math.abs(y - o.y) <= o.h / 2)
const snap = n => Math.round(n / 5) * 5
function addBed(x, y, w, h, name) { const o = make(6, x, y, w, h, name || 'Bed ' + (items().filter(isBed).length + 1)); bound(o); items().push(o); return o }
function addPlant(b, x, y, w, h, n, p, more) { const o = make(6, x, y, w, h, p.name, { plant: true, n, color: ink, ...(b ? { parent: b.id } : {}), ...more }); if (p.taxon || p.id && Plants.match(p.name)?.id !== p.id) o.reference = { id: p.id, name: p.name, scientific: p.scientific, taxon: p.taxon, photo: p.photo, credit: p.credit, gap: p.gap, days: p.days }; bound(o); items().push(o); return o }
const thick = p => clamp((Plants.gapMax(p) || 12) / 12 * FT * .7, 14, 40), wide = p => clamp((Plants.gapMax(p) || 12) / 12 * FT * .85, 14, 100)

/* ---------- drawing ---------- */
const nodes = new Map(), svgNode = t => document.createElementNS('http://www.w3.org/2000/svg', t)
map.innerHTML = '<defs><pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="#827d573d"/></pattern><pattern id="dots" patternUnits="userSpaceOnUse"><circle fill="#9a8f6c" opacity=".55"/></pattern></defs><rect id="dotRect" fill="url(#dots)"/><rect id="gridRect" fill="url(#grid)" pointer-events="none"/><g id="things"></g><g id="over"></g>'
/* ---------- the view: an open sheet with no edges ----------
   cam is the middle of the view in garden units, and s is garden units per screen pixel. */
const pane = $('#viewport'), set = (e, o) => { for (const a in o) e.setAttribute(a, o[a]) }
function spread() {
  let l = 1e9, t = 1e9, r = -1e9, b = -1e9; const add = (x, y, w = 0, h = 0) => { l = Math.min(l, x - w / 2); r = Math.max(r, x + w / 2); t = Math.min(t, y - h / 2); b = Math.max(b, y + h / 2) }
  for (const o of items()) o.pts ? o.pts.forEach(p => add(p[0], p[1], o.size || 36, o.size || 36)) : add(o.x, o.y, o.w || 60, (o.h || 20) + 30)
  if (l > r) { l = t = 0; r = W(); b = H() }
  return { l, t, r, b, w: r - l, h: b - t }
}
function fit() { const q = pane.clientWidth, v = pane.clientHeight; if (!q || !v) return; const e = spread(), s = Math.max(Math.max(e.w, 12 * FT) / (q - 24), Math.max(e.h, 8 * FT) / (v - 24), MIN_S); cam = { x: (e.l + e.r) / 2, y: (e.t + e.b) / 2 + 8 * s, s }; roamed = false }
const MIN_S = .1, MAX_S = 14
function lookAt() {
  if (!cam) fit(); if (!cam) return
  const w = pane.clientWidth * cam.s, h = pane.clientHeight * cam.s, x = cam.x - w / 2, y = cam.y - h / 2; map.setAttribute('viewBox', x + ' ' + y + ' ' + w + ' ' + h); map.style.setProperty('--u', U())
  for (const id of ['#dotRect', '#gridRect']) set($(id, map), { x, y, width: w, height: h })
  const step = [1, 5, 25, 100].find(n => n * FT / cam.s >= 26) * FT || 100 * FT, d = $('#dots', map); set(d, { width: step, height: step }); set(d.firstChild, { cx: step / 2, cy: step / 2, r: 1.2 * cam.s })
  const bar = [1, 2, 5, 10, 25, 50, 100, 200, 500].find(n => n * FT / cam.s >= 52) || 1000; $('#ruler i').style.width = bar * FT / cam.s + 'px'; $('#ruler span').textContent = bar + ' ft'
}
let looking, drawnAt
const relook = () => { looking ??= requestAnimationFrame(() => { looking = null; if (page !== 'Garden') return; if (cam && cam.s === drawnAt) lookAt(); else drawMap() }) }
function zoomBy(k, px, py) {
  if (!cam) return; const r = pane.getBoundingClientRect(), ox = (px ?? r.left + r.width / 2) - r.left - r.width / 2, oy = (py ?? r.top + r.height / 2) - r.top - r.height / 2, s = clamp(cam.s * k, MIN_S, MAX_S)
  cam = { x: cam.x + ox * (cam.s - s), y: cam.y + oy * (cam.s - s), s }; roamed = true; relook()
}
function pan(dx, dy) { if (!cam) return; cam = { ...cam, x: clamp(cam.x + dx * cam.s, -FAR, FAR), y: clamp(cam.y + dy * cam.s, -FAR, FAR) }; roamed = true; relook() }
map.addEventListener('wheel', e => { e.preventDefault(); const wheel = e.deltaMode || !e.deltaX && Math.abs(e.deltaY) >= 100; if (e.ctrlKey || e.metaKey) zoomBy(Math.exp(clamp(e.deltaY, -60, 60) * .01), e.clientX, e.clientY); else if (wheel) zoomBy(e.deltaY > 0 ? 1.18 : 1 / 1.18, e.clientX, e.clientY); else pan(e.deltaX, e.deltaY) }, { passive: false })
new ResizeObserver(() => { if (!roamed) cam = null; relook() }).observe(pane)
addEventListener('beforeprint', () => { cam = null; drawMap() })
function seen(o) { const w = pane.clientWidth * cam.s / 2, h = pane.clientHeight * cam.s / 2, [x, y] = o.pts ? o.pts[o.pts.length >> 1] : [o.x, o.y]; return Math.abs(x - cam.x) < w * .9 && Math.abs(y - cam.y) < h * .9 }
function bring(o) { if (!cam || seen(o)) return; const [x, y] = o.pts ? o.pts[o.pts.length >> 1] : [o.x, o.y]; cam = { ...cam, x, y }; roamed = true; drawMap() }
const things = $('#things', map), over = $('#over', map)
const drawn = new Set()
function symbol(p) { const id = p?.look ? p.id : 'plain'; if (!drawn.has(id)) { drawn.add(id); const g = svgNode('g'); g.innerHTML = Looks.symbols(p?.look ? [p] : []); $('#defs defs').append(...[...g.children].filter(c => !$('#' + CSS.escape(c.id)))) } return id }
const lookOf = o => { const p = guide(o); return p?.look ? p : o.sprite !== undefined ? Plants.match(['tomato', 'lettuce', 'cosmos'][o.sprite]) : null }
const f1 = n => +n.toFixed(1)
function foliage(o, st) {
  const p = lookOf(o), id = symbol(p), across = Core.across(o), rows = Core.rowsOf(o), per = Math.max(1, Math.ceil(o.n / rows)), gap = Core.longOf(o) / per, deep = Core.shortOf(o) / rows, r = Math.max(1.5, Math.min(gap * .56, deep * .56, 50))
  const away = st && ['before', 'done'].includes(st.is), grown = st?.size !== undefined ? .3 + .7 * st.size : 1
  let s = '<rect class="hit" x="' + -o.w / 2 + '" y="' + -o.h / 2 + '" width="' + o.w + '" height="' + o.h + '" rx="6" fill="' + (st?.is === 'ripe' ? '#f0a03c66' : 'transparent') + '"' + (away ? ' stroke="#8d6f4b" stroke-dasharray="3 5" opacity=".5"' : '') + '/>'
  if (away) return s
  if (Core.longOf(o) / per * .56 / (cam?.s || 1) < 2.6 || Core.shortOf(o) / rows * .56 / (cam?.s || 1) < 1.6) {
    /* From far off each row is one dotted line, which keeps a big garden quick. */
    let d = ''; for (let i = 0; i < rows; i++) { const e = f1((i - (rows - 1) / 2) * deep), a = f1(-(per - 1) / 2 * gap), z = f1((per - 1) / 2 * gap + .1); d += across ? 'M' + a + ' ' + e + 'H' + z : 'M' + e + ' ' + a + 'V' + z }
    return s + '<path d="' + d + '" fill="none" stroke="' + (Looks.flowery(p) || !p ? o.color : Looks.leafColor(p)) + '" stroke-width="' + f1(r * 1.7 * grown) + '" stroke-linecap="round" stroke-dasharray="0 ' + gap.toFixed(3) + '"' + (o.over && !st ? ' opacity=".28"' : '') + '/>'
  }
  s += '<g style="color:' + o.color + '"' + (o.over && !st ? ' opacity=".28"' : '') + '>'
  for (let j = 0; j < o.n; j++) { const d = f1((j % per - (per - 1) / 2) * gap), e = f1((Math.floor(j / per) - (rows - 1) / 2) * deep); s += '<use href="#' + (r < 4.5 ? 'ps-' : 'pl-') + id + '" transform="translate(' + (across ? d + ' ' + e : e + ' ' + d) + ') rotate(' + j * 137 % 360 + ') scale(' + (r * grown / 10).toFixed(2) + ')"/>' }
  return s + '</g>'
}
const distance = o => o.pts.slice(1).reduce((s, [x, y], i) => s + Math.hypot(x - o.pts[i][0], y - o.pts[i][1]) / FT, 0)
const text = (x, y, s, cls = '') => '<text x="' + f1(x) + '" y="' + f1(y) + '" class="' + cls + '">' + esc(s) + '</text>'
const feet = n => +(n / FT).toFixed(2)
const ago = d => { const n = Core.between(d, today()); return n === 0 ? 'today' : n === 1 ? 'yesterday' : n > 0 ? n + ' days ago' : pretty(d) }
const watering = () => page === 'Garden' && active() === 'Water', sizing = () => ['Bed', 'Measure', 'Fence', 'Edging'].includes(active())
function sketch(o) {
  const { w, h, k, kind } = o
  if (kind === 'Path') return Scenery.ground(o.pts, o.style || 'path', o.size || 36, o.id)
  if (kind === 'Fence') return Scenery.fence(o.pts, o.style, o.id)
  if (kind === 'Edging') return Scenery.edging(o.pts, o.style, o.id)
  if (o.pts) {
    const [color, size] = { Pencil: ['#46593e', 2], Line: ['#528ea4', 6], Measure: ['#9b6049', 2] }[kind]
    return '<polyline class="hit" points="' + o.pts.join(' ') + '" stroke="' + color + '" stroke-width="' + size + '" fill="none" stroke-linecap="round" stroke-linejoin="round" ' + (kind === 'Measure' ? 'stroke-dasharray="6 3"' : '') + '/>' + (kind === 'Pencil' ? '<polyline points="' + o.pts.join(' ') + '" stroke="transparent" stroke-width="16" fill="none"/>' : '') + (['Line', 'Measure'].includes(kind) ? text(...o.pts.at(-1), distance(o).toFixed(1) + ' ft') : '')
  }
  if (kind === 'Label') return text(0, 0, o.name)
  if (isPlant(o)) return foliage(o, view && Core.stage(o, garden(), year, view))
  if (k === 7) return '<rect class="hit" x="' + -w / 2 + '" y="' + -h / 2 + '" width="' + w + '" height="' + h + '" fill="transparent"/>' + Scenery.structure(o.style, w, h)
  if (!isBed(o)) { const art = k === 4 ? 'greenhouse' : k === 5 ? 'roses' : guide(o)?.tree || 'tree'; return '<rect class="hit" x="' + -w / 2 + '" y="' + -h / 2 + '" width="' + w + '" height="' + h + '" fill="transparent"/><image href="art/' + art + '.webp" x="' + -w / 2 + '" y="' + -h / 2 + '" width="' + w + '" height="' + h + '" preserveAspectRatio="none"/>' }
  const last = watering() && Core.lastWater(o, season()), wet = last && Core.between(last, today()) < 3
  if (o.edge) { const soil = '<rect class="hit" x="' + -w / 2 + '" y="' + -h / 2 + '" width="' + w + '" height="' + h + '" rx="6" fill="' + (wet ? '#a9b7b0' : '#d6b589') + '"/>'; return soil + (o.edge === 'none' ? '' : Scenery.edging([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], o.edge, o.id, true)) }
  return '<rect class="hit" x="' + -w / 2 + '" y="' + -h / 2 + '" width="' + w + '" height="' + h + '" rx="4" fill="#e6cfaa" stroke="#967552" stroke-width="4"/><rect x="' + (3 - w / 2) + '" y="' + (3 - h / 2) + '" width="' + Math.max(0, w - 6) + '" height="' + Math.max(0, h - 6) + '" fill="' + (wet ? '#a9b7b0' : '#d6b589') + '" stroke="#fff1cf" stroke-width="2"/>'
}
function caption(o) {
  if (o.kind || (isPlant(o) || o.k === 7) && selected !== o.id || selected !== o.id && cam && Math.max(o.w, o.h) / cam.s < 34) return ''
  /* Names shrink to suit the thing they belong to, then step aside, so they don't pile up when zoomed out. */
  const full = o.name + (['Bed', 'Measure'].includes(active()) && isBed(o) ? ' · ' + feet(o.w) + ' × ' + feet(o.h) + ' ft' : ''), k = selected === o.id ? 1 : Math.min(1, o.w * 1.25 / (full.length * 8.6 * U())); if (k < .55) return ''
  const u = U() * k, y = o.h / 2 + 21 * u, warn = !drag && !pinch && !live.on && isBed(o) && crowded(o), last = watering() && !isPlant(o) && Core.lastWater(o, season())
  let s = text(0, y, full)
  if (last) s += text(0, y + 18 * u, 'watered ' + ago(last), 'sub'); else if (warn) s += text(0, y + 18 * u, 'too full', 'warn')
  return k < 1 ? '<g style="--u:' + u + '">' + s + '</g>' : s
}
const rank = o => o.kind === 'Path' ? o.style === 'woods' ? .5 : 0 : isBed(o) ? 1 : o.kind === 'Edging' ? 1.5 : isPlant(o) ? 3 : o.kind === 'Fence' ? 3.6 : o.kind ? 4 : o.k === 7 ? o.style === 'pond' ? .8 : 3.5 : 2
const describe = o => o.kind ? (o.name || kindName(o)) : o.name + (isPlant(o) ? ', ' + o.n + (o.n > 1 ? ' plants' : ' plant') + (o.rows ? ' in ' + o.rows + ' rows' : '') + (by(o.parent) ? ' in ' + by(o.parent).name : '') : isBed(o) ? ', bed ' + feet(o.w) + ' by ' + feet(o.h) + ' feet' : '')
/* Only touches the pieces that changed, so dragging stays smooth in a big garden. */
function drawMap() {
  lookAt(); drawnAt = cam?.s
  const list = items().filter(o => !(o.kind === 'Line' && !watering() && active() !== 'Line' && selected !== o.id) && !(o.kind === 'Measure' && active() !== 'Measure' && selected !== o.id)).sort((a, b) => rank(a) - rank(b)), keep = new Set()
  const focused = document.activeElement?.dataset?.id
  let labels = '', at = things.firstChild
  for (const o of list) {
    keep.add(o.id)
    let n = nodes.get(o.id)
    if (!n) { n = { g: svgNode('g') }; n.g.dataset.id = o.id; n.g.setAttribute('tabindex', 0); n.g.setAttribute('role', 'button'); nodes.set(o.id, n) }
    const mark = [o.style, o.size, o.edge, isPlant(o) && cam ? Core.longOf(o) / Math.ceil(o.n / Core.rowsOf(o)) * .56 / cam.s < 2.6 || Core.shortOf(o) / Core.rowsOf(o) * .56 / cam.s < 1.6 : '', o.w, o.h, o.n, o.rows, o.dir, o.color, o.name, o.planted ? 1 : 0, o.over ? 1 : 0, o.k, o.kind, o.sprite, o.reference?.id, o.reference?.name, o.pts ? o.pts.length + ':' + o.pts[0] + o.pts.at(-1) : '', isBed(o) && watering() ? Core.lastWater(o, season()) : '', view && isPlant(o) ? (v => v.is + (v.size === undefined ? '' : Math.round(v.size * 12)))(Core.stage(o, garden(), year, view)) : ''].join('|')
    if (n.mark !== mark) { n.mark = mark; n.g.innerHTML = sketch(o) }
    const move = o.pts ? '' : 'translate(' + f1(o.x) + ' ' + f1(o.y) + ')'; if (n.move !== move) { n.move = move; n.g.setAttribute('transform', move) }
    const say = describe(o); if (n.say !== say) { n.say = say; n.g.setAttribute('aria-label', say) }
    if (n.g === at) at = at.nextSibling; else things.insertBefore(n.g, at)
    const c = caption(o); if (c) labels += '<g transform="' + move + '">' + c + '</g>'
  }
  for (const [id, n] of nodes) if (!keep.has(id)) { n.g.remove(); nodes.delete(id) }
  const goal = by(aimed) || tool === 'Plant' && by(into)
  over.innerHTML = (goal ? '<rect class="goal" pointer-events="none" x="' + (goal.x - goal.w / 2) + '" y="' + (goal.y - goal.h / 2) + '" width="' + goal.w + '" height="' + goal.h + '" rx="4" stroke-width="' + 4 * U() + '"/>' : '') + '<g pointer-events="none">' + labels + '</g>' + handles(sel())
  $('#gridRect').style.display = cam && FT / cam.s < 5 ? 'none' : sizing() || isBed(sel()) && tool === 'Move' || drag?.handle ? '' : 'none'
  map.setAttribute('class', active() === 'Move' ? 'move' : ['Water', 'Harvest', 'Erase'].includes(active()) ? '' : 'draw')
  if (focused && document.activeElement?.dataset?.id !== focused) nodes.get(focused)?.g.focus({ preventScroll: true })
}
function handles(o) {
  if (!o || active() !== 'Move' || o.kind === 'Label') return ''
  const q = U()
  if (o.pts) {
    let s = '<polyline points="' + o.pts.join(' ') + '" fill="none" stroke="#345a49" stroke-width="' + 2 * q + '" stroke-dasharray="' + 5 * q + ' ' + 3 * q + '" pointer-events="none"/>'
    if (o.pts.length <= 8) o.pts.forEach(([x, y], i) => { const at = 'cx="' + x + '" cy="' + y + '"'; s += '<g data-h="p' + i + '" style="cursor:move;touch-action:none"><circle ' + at + ' r="' + 13 * q + '" fill="transparent"/><circle ' + at + ' r="' + 7 * q + '" fill="#fffdf1" stroke="#345a49" stroke-width="' + 2 * q + '"/></g>' })
    return s
  }
  let s = '<rect x="' + (o.x - o.w / 2) + '" y="' + (o.y - o.h / 2) + '" width="' + o.w + '" height="' + o.h + '" fill="none" stroke="#345a49" stroke-width="' + 2 * q + '" stroke-dasharray="' + 5 * q + ' ' + 3 * q + '" pointer-events="none"/>'
  for (const u of [-1, 1]) for (const v of [-1, 1]) { const at = 'cx="' + (o.x + u * o.w / 2) + '" cy="' + (o.y + v * o.h / 2) + '"'; s += '<g data-h="' + u + ',' + v + '" style="cursor:' + (u === v ? 'nwse' : 'nesw') + '-resize;touch-action:none"><circle ' + at + ' r="' + 13 * q + '" fill="transparent"/><circle ' + at + ' r="' + 7 * q + '" fill="#fffdf1" stroke="#345a49" stroke-width="' + 2 * q + '"/></g>' }
  return s
}

/* ---------- the side panel ----------
   Sliders change the plan while they move: live() edits, refresh() updates the numbers, commit() saves once. */
const hints = { Move: 'Tap something to select it. Drag open ground to look around, pinch or scroll to zoom.', Bed: 'Drag corner to corner to draw a bed, or tap for an 8 × 4 ft one. 1 square = 1 ft.', Path: 'Drag to paint the ground. Paint back and forth to fill an area.', Fence: 'Drag from one end to the other. Start at the last end to turn a corner.', Edging: 'Drag from one end to the other. Start at the last end to turn a corner.', Water: 'Tap a bed to log watering today.', Harvest: 'Tap a planting to record a harvest.', Erase: 'Tap to remove. Removing a bed takes its plants too.', Label: 'Tap to place a label, then type its name.', Pencil: 'Draw freely.', Line: 'Drag to draw a drip line.', Measure: 'Drag to measure in feet.', Tree: 'Tap where it should go.' }
const open_ = { edge: false, tune: false, notes: false }
let fresheners = []
const refresh = () => { for (const f of fresheners) f() }
function live(fn) { if (!live.on) { snapshot(); live.on = true } fn(); refresh(); drawMap() }
function commit() { if (live.on) { live.on = false; save() } }
const show = fn => { fresheners.push(fn); fn() }
function slider(p, k, label, { min, max, step = 1, get, set, say, band }) {
  const out = el('output'), i = el('input', { type: 'range', min, max, step, ariaLabel: label }); i.dataset.k = k
  i.oninput = () => live(() => set(+i.value)); i.onchange = commit
  p.append(el('div', { className: 'slide' }, el('span', { textContent: label }), out, i))
  show(() => { const v = get(); if (document.activeElement !== i || +i.value !== v) i.value = v; out.textContent = i.ariaValueText = say(v); const b = band?.(); i.style.setProperty('--a', b ? clamp((b[0] - min) / (max - min), 0, 1) * 100 + '%' : '0%'); i.style.setProperty('--b', b ? clamp((b[1] - min) / (max - min), 0, 1) * 100 + '%' : '0%') })
  return i
}
function choice(p, label, options, value, fn) { const g = el('div', { className: 'seg', role: 'group', ariaLabel: label }); for (const [v, t] of options) control(g, t, () => { if (v !== value) change(() => fn(v)) }, v === value); p.append(g) }
function dateRow(p, label, get, set, note) {
  const row = el('div', { className: 'when' }, el('span', { textContent: label })), i = set && el('input', { type: 'date', ariaLabel: label }), t = el('span', { className: 'soft' }); if (i) { i.dataset.k = label; i.onchange = () => { if (Core.isDate(i.value) && +i.value.slice(0, 4) > 2000) change(() => set(i.value)) }; row.append(i) } row.append(t); p.append(row)
  show(() => { const v = get(); row.hidden = !v && v !== ''; if (row.hidden) return; if (i) { i.value = v; t.textContent = note?.() || '' } else t.textContent = pretty(v) + (note?.() || '') })
}
function fold(p, k, title) { const d = el('details', { open: open_[k] }, el('summary', { textContent: title })); d.ontoggle = () => { open_[k] = d.open }; p.append(d); return d }
/* A year drawn as one thin strip: seedlings, growing, picking. */
const pct = d => clamp(Core.between(year + '-01-01', d) / 365, 0, 1) * 100
function bars(o) {
  const r = plan(o), seg = (cls, a, b, t) => a && b && b > a && pct(b) > pct(a) ? '<i class="' + cls + '" style="left:' + pct(a).toFixed(2) + '%;width:' + (pct(b) - pct(a)).toFixed(2) + '%" title="' + esc(t) + '"></i>' : ''
  if (!r.out) return ''
  const pickEnd = r.harvest && (r.end && r.end > r.harvest[0] ? r.end : r.harvest[1])
  return (r.window ? seg('window', r.window.from, r.window.to, 'Usual planting time') : '') + seg('seedling', r.from === 'seed' && r.start, r.out, 'Seedlings indoors') + seg('grow', r.out, r.harvest?.[0] || (r.p.perennial ? year + '-12-31' : Core.plusDays(r.out, 30)), 'Growing') + (r.harvest ? seg('ripe', r.harvest[0], pickEnd === r.harvest[0] ? Core.plusDays(pickEnd, 5) : pickEnd, 'Harvest') : '')
}
const strip = o => { const e = el('div', { className: 'strip', ariaHidden: 'true' }); show(() => { e.innerHTML = frostMarks() + bars(o) }); return e }
const frostMarks = () => { const s = garden().settings; return [['lastFrost', 'Last frost'], ['firstFrost', 'First frost']].map(([k, t]) => s[k] ? '<b style="left:' + pct(Core.inYear(s[k], +year)) + '%" title="' + t + '"></b>' : '').join('') }
/* ---------- place and weather ---------- */
const whenFree = fn => { if (busy() || pinch) setTimeout(() => whenFree(fn), 400); else fn() }
let finding = null
function useCare(s) { if (s.climate && s.care !== undefined) { s.lastFrost = s.climate.last[s.care]; s.firstFrost = s.climate.first[s.care] } }
/* Looks up a ZIP code, then fills in the frost dates that everything else is counted from. */
async function findPlace(text) {
  const zip = Weather.zipOf(text), id = gid; if (!zip) return toast('Enter a five-digit ZIP code, or an address that ends with one.')
  if (finding) return
  finding = zip; render()
  try {
    const place = await Weather.locate(zip); if (!place) throw Error('none')
    const climate = await Weather.climate(place)
    finding = null
    whenFree(() => { const g = doc.gardens[id]; if (!g) return; change(() => { const s = g.settings; s.place = place; s.climate = climate; s.care ??= 1; useCare(s) }); toast('Frost dates set for ' + place.name + ': ' + pretty(Core.inYear(g.settings.lastFrost, +year)) + ' and ' + pretty(Core.inYear(g.settings.firstFrost, +year)), true); forecast() })
  } catch (e) { finding = null; whenFree(render); toast(e.message === 'none' ? 'Couldn’t find ZIP code ' + zip + '. Try a neighboring one.' : 'Couldn’t reach the weather records. Check the connection and try again.') }
}
function outlook() { for (const [, g] of order()) { const d = Weather.days(g.settings.place); if (d) Core.setOutlook(g.settings.place, d, today(), Weather.FROST) } }
async function forecast() {
  const s = garden().settings; if (!s.place || document.hidden) return
  try { if (await Weather.refresh(s.place)) { outlook(); whenFree(render) } } catch {}
  if (s.climate && s.climate.thru < new Date().getFullYear() - 1 && !finding && s.care !== undefined) findPlace(s.place.zip)
}
function placeField(p) {
  const s = garden().settings, i = el('input', { type: 'text', value: s.place ? s.place.zip : '', placeholder: 'ZIP code or address', ariaLabel: 'ZIP code or address', maxLength: 120, autocomplete: 'postal-code', disabled: !!finding }); i.dataset.k = 'zip'
  const send = () => { const v = i.value.trim(); if (!v || v === s.place?.zip) return; i.blur(); findPlace(v) }
  i.onchange = send; i.onkeydown = e => { if (e.key === 'Enter') send() }
  p.append(el('div', { className: 'when place' }, el('span', { textContent: finding ? 'Looking up ' + finding + '…' : s.place ? s.place.name : 'Where is it?' }), i))
}
function skies(p) {
  const s = garden().settings, list = Weather.days(s.place)?.filter(d => d.date >= today()).slice(0, 7); if (!list?.length) return
  const w = el('div', { className: 'skies' }); p.append(w)
  for (const d of list) w.append(el('div', { className: d.low <= Weather.FROST ? 'cold' : '', title: Weather.wordOf(d.code) + ', ' + Math.round(d.high) + '° and ' + Math.round(d.low) + '°' + (d.chance ? ', ' + d.chance + '% chance of rain' : ''), innerHTML: '<b>' + (d.date === today() ? 'Today' : Core.day(d.date).toLocaleDateString('en-US', { weekday: 'short' })) + '</b>' + Weather.icon(d.code) + '<span>' + Math.round(d.high) + '°</span><small>' + Math.round(d.low) + '°</small>' }))
}
/* A cold night on the way, and what to cover. */
function chillNote(p) {
  const c = Core.week(garden(), year, today()).chill; if (!c) return
  p.append(el('p', { className: 'note warn', textContent: Math.round(c.night.low) + '° is forecast for ' + pretty(c.night.date) + '. Cover or bring in ' + c.plants.slice(0, 5).join(', ').toLowerCase() + (c.plants.length > 5 ? ' and more' : '') + '.' }))
}
function frostFields(p) {
  const s = garden().settings, c = s.climate; placeField(p)
  if (c) choice(p, 'How careful to be about frost', [[0, 'Average'], [1, 'Careful'], [2, 'Very safe']], s.care, v => { s.care = v; useCare(s) })
  if (!s.place && !s.lastFrost) p.append(el('p', { className: 'soft', textContent: 'Or type the dates yourself:' }))
  for (const [k, t] of [['lastFrost', 'Last spring frost'], ['firstFrost', 'First fall frost']]) {
    const i = el('input', { type: 'date', value: s[k] ? Core.inYear(s[k], +year) : '', ariaLabel: t }); i.dataset.k = k
    i.onchange = () => { if (i.value && !Core.isDate(i.value)) return; change(() => { delete s.care; if (i.value) s[k] = i.value.slice(5); else delete s[k] }) }
    p.append(el('div', { className: 'when' }, el('span', { textContent: t }), i))
  }
  if (c) p.append(el('small', { className: 'source', innerHTML: (s.care === undefined ? 'Your own dates.' : 'A freeze comes later in spring in ' + ['about half of years', '3 years out of 10', '1 year out of 10'][s.care] + '.') + ' From ' + c.years + ' years at ' + esc(c.from) + ' (<a href="https://www.rcc-acis.org" target="_blank" rel="noopener noreferrer">NOAA records</a>). Forecast by <a href="https://open-meteo.com" target="_blank" rel="noopener noreferrer">Open-Meteo</a>.' }))
}
function inspect() {
  const p = $('#ins'), o = sel(), t = active(), was = p.contains(document.activeElement) && document.activeElement, focus = was && was.dataset.k, caret = focus === 'find' && was.selectionStart, scroll = tool === 'Plant' && p.dataset.tool === 'Plant' ? p.scrollTop : 0
  p.replaceChildren(); fresheners = []
  if (tool === 'More') { const g = el('div', { className: 'line' }); p.append(el('h3', { textContent: 'More tools' }), g); for (const [k, n] of Object.entries(extras)) control(g, n, () => { extra = k; shell() }, extra === k) }
  else if (tool === 'Build') buildTool(p)
  else if (tool === 'Ground') groundTool(p)
  else if (tool === 'Plant') plantTool(p)
  else if (tool === 'Move' && o) (isPlant(o) ? planter : thing)(p, o)
  else overview(p)
  let tip = tool === 'Plant' ? into && by(into) ? 'Tap a plant to add a row to ' + by(into).name + '.' : crop ? placing === 'Row' ? 'Drag along a row, or drag out a box for several rows. Tap a bed to fill its width.' : 'Tap to place each plant.' : 'Pick a plant from the list, or tap a bed to fill it.' : tool === 'Move' && o ? o.pts ? 'Drag to move.' + (o.pts.length <= 8 ? ' Drag an end to change its length.' : '') : o.kind ? '' : isPlant(o) ? 'Drag a corner: longer adds plants, deeper adds rows.' : 'Drag to move. Drag a corner to resize.' : hints[t] || ''
  $('#tip').textContent = tip
  p.dataset.tool = tool; p.scrollTop = scroll
  if (focus) { const i = $('[data-k="' + CSS.escape(focus) + '"]', p); i?.focus({ preventScroll: true }); if (i && caret !== false) i.setSelectionRange(caret, caret) }
}
/* A wall of small pictures to pick from. */
function tiles(p, kind, list, value, fn) {
  const g = el('div', { className: 'tiles' }); p.append(g)
  for (const [k, v] of Object.entries(list)) { const b = el('button', { type: 'button', className: 'tile' + (value === k ? ' on' : ''), innerHTML: Scenery.thumb(kind, k) + '<span>' + esc(v.name || v) + '</span>', onclick: () => fn(k) }); b.ariaPressed = value === k; b.dataset.k = 't-' + kind + k; g.append(b) }
  return g
}
function closer(p, text) { p.append(el('div', { className: 'who' }, el('h3', { textContent: text, style: 'flex:1' }), el('button', { type: 'button', textContent: '×', ariaLabel: 'Done', onclick: setMove }))) }
function lineStyle(p) { const g = el('div', { className: 'seg' }); p.append(g); for (const [v, t] of [[false, 'Straight'], [true, 'Freehand']]) control(g, t, () => { freehand = v; render() }, freehand === v) }
function buildTool(p) {
  closer(p, 'Build'); const now = decor, use = d => { decor = d; render() }
  p.append(el('div', { className: 'group', textContent: 'Fences' })); if (now.kind === 'Fence') lineStyle(p); tiles(p, 'Fence', Scenery.fences, now.kind === 'Fence' && now.style, k => use({ kind: 'Fence', style: k }))
  p.append(el('div', { className: 'group', textContent: 'Edging' })); if (now.kind === 'Edging') lineStyle(p); tiles(p, 'Edging', Scenery.edgings, now.kind === 'Edging' && now.style, k => use({ kind: 'Edging', style: k }))
  p.append(el('small', { textContent: 'To edge a whole bed, select the bed and choose its edging.' }))
  p.append(el('div', { className: 'group', textContent: 'Structures' })); const g = tiles(p, 'Structure', Scenery.structures, now.k === 7 && now.style, k => use({ kind: 'Tree', k: 7, style: k, name: Scenery.structures[k].name }))
  const image = (box, name, k, art) => { const b = el('button', { type: 'button', className: 'tile' + (now.name === name && now.k === k ? ' on' : ''), innerHTML: '<img alt="" src="art/' + art + '.webp"><span>' + esc(k === 3 && name !== 'Shade tree' ? name + ' tree' : name) + '</span>', onclick: () => use({ kind: 'Tree', k, name }) }); b.dataset.k = 't-' + name; box.append(b) }
  image(g, 'Greenhouse', 4, 'greenhouse')
  const t = el('div', { className: 'tiles' }); p.append(el('div', { className: 'group', textContent: 'Trees and shrubs' }), t); image(t, 'Shade tree', 3, 'tree'); for (const a of Plants.all.filter(a => a.tree)) image(t, a.name, 3, a.tree); image(t, 'Roses', 5, 'roses')
}
const brushSize = () => brushes[brush] || Scenery.grounds[brush].size
function groundTool(p) {
  closer(p, 'Ground'); const i = el('input', { type: 'range', min: 10, max: 400, step: 5, value: brushSize(), ariaLabel: 'Brush width' }), out = el('output', { textContent: feet(brushSize()) + ' ft' }); i.dataset.k = 'brush'; i.oninput = () => { brushes[brush] = +i.value; out.textContent = feet(+i.value) + ' ft' }
  p.append(el('div', { className: 'slide' }, el('span', { textContent: 'Brush width' }), out, i)); tiles(p, 'Path', Scenery.grounds, brush, k => { brush = k; render() })
  p.append(el('small', { textContent: 'New strokes go on top of older ones. Beds and plants always sit above the ground.' }))
}
function title(p, o, art) {
  const i = el('input', { type: 'text', value: o.name, ariaLabel: 'Name', maxLength: 45, className: 'name' }); i.dataset.k = 'name'
  i.onchange = () => { if (i.value.trim()) change(() => { o.name = i.value.trim() }); else i.value = o.name }
  const h = el('div', { className: 'who' }); if (art) h.innerHTML = Looks.thumb(art, 46); h.append(i); h.append(el('button', { type: 'button', textContent: '×', ariaLabel: 'Done', onclick: () => { selected = null; render() } })); p.append(h)
}
/* The plant list: this garden's plants first, then everything, all searchable.
   With a bed chosen, a tap adds a row there. Otherwise a tap picks the plant up, ready to place. Dragging works either way. */
const picked = id => garden().picks.some(a => a.id === id)
const growing = () => { const m = new Map(); for (const o of items()) if (grows(o) && !o.over) { const g = guide(o); if (g?.id) m.set(g.id, (m.get(g.id) || 0) + (o.n || 1)) } return m }
function togglePick(p) { const on = picked(p.id), g = garden(); change(() => { if (on) g.picks = g.picks.filter(a => a.id !== p.id); else g.picks.push({ id: p.id, t: 0 }) }); toast(p.name + (on ? ' is off the list for ' : ' is on the list for ') + g.settings.name, true) }
const searchPlants = (q, cat = -1) => { q = Plants.lower(q); const best = Plants.match(q); return Plants.list().filter(p => (cat < 0 || p.cat === cat) && (!q || Plants.lower(p.name + ' ' + (p.aliases || '')).includes(q) || best === p)).sort((a, b) => (b === best) - (a === best) || (q ? Plants.lower(b.name).startsWith(q) - Plants.lower(a.name).startsWith(q) : 0) || a.name.localeCompare(b.name)) }
function hold(p, how = placing) { crop = p; spacing = Plants.gapMax(p) || 12; ink = Looks.color(p); placing = how; selected = null; if (p.tree) { decor = { kind: 'Tree', k: 3, name: p.name }; tool = 'Build'; into = null } else tool = 'Plant'; page = 'Garden'; shell() }
const bestOf = p => Core.plan({ k: 6, plant: true, name: p.name, reference: { id: p.id, name: p.name } }, garden(), year)
function plantTool(p) {
  const bed = by(into), list = el('div', { className: 'picker' }); if (!bed) into = null
  const s = el('input', { type: 'search', value: find, placeholder: 'Search ' + Plants.list().length + ' plants', ariaLabel: 'Search plants', maxLength: 80 }); s.dataset.k = 'find'
  p.append(el('div', { className: 'finder' }, el('div', { className: 'who' }, el('h3', { textContent: bed ? 'Add to ' + bed.name : 'Plants' }), el('button', { type: 'button', textContent: '×', ariaLabel: 'Done', onclick: () => { selected = into; setMove() } })), s))
  if (crop && !bed) held(p)
  p.append(list)
  const fill = () => {
    list.replaceChildren(); const have = growing(), mine = Plants.list().filter(a => picked(a.id) || have.has(a.id)).sort((a, b) => have.has(a.id) - have.has(b.id) || a.name.localeCompare(b.name))
    const head = t => list.append(el('div', { className: 'group', textContent: t })), add = a => list.append(pickRow(a, have.get(a.id)))
    if (find.trim()) { const hits = searchPlants(find); hits.forEach(add); if (!hits.length) list.append(el('p', { className: 'soft', textContent: 'No guide for that yet.' })); if (hits.length < 4) { const l = el('div', { className: 'line' }); list.append(l); control(l, '＋ Add “' + find.trim().slice(0, 30) + '” myself', () => ownPlant(null, find.trim())) } return }
    head('For ' + garden().settings.name); if (mine.length) mine.forEach(add); else list.append(el('p', { className: 'soft', textContent: 'Tap ☆ on a plant to keep it here.' }))
    const rest = Plants.list().filter(a => !mine.includes(a)), now = garden().settings.lastFrost
    Plants.categories.forEach((c, i) => { const some = rest.filter(a => a.cat === i).sort((a, b) => a.name.localeCompare(b.name)); if (some.length) { head(c); some.forEach(add) } })
  }
  s.oninput = () => { find = s.value; fill(); $('#ins').scrollTop = 0 }
  s.onkeydown = e => { if (e.key === 'Enter') { const a = searchPlants(find)[0]; if (find.trim() && a) { e.preventDefault(); choose(a) } } }
  fill()
}
function setMove() { tool = 'Move'; into = null; shell() }
/* What's in hand: how it will be placed. */
function held(p) {
  const box = el('div', { className: 'held' }); p.append(box); const h = el('div', { className: 'who' }); h.innerHTML = Looks.thumb(crop, 36) + '<b>' + esc(crop.name) + '</b>'; box.append(h)
  const g = el('div', { className: 'seg' }); box.append(g); for (const v of ['Row', 'One']) control(g, v === 'Row' ? 'In a row' : 'One at a time', () => { placing = v; shell() }, placing === v)
  if (placing === 'Row') { const [a, z] = [Plants.gapMin(crop) || 6, Plants.gapMax(crop) || 12], out = el('output', { textContent: spacing + ' in' }), i = el('input', { type: 'range', min: 1, max: Math.max(24, Math.round(z * 1.6)), value: spacing, ariaLabel: 'Spacing', oninput: () => { spacing = +i.value; out.textContent = spacing + ' in' } }); i.style.setProperty('--a', (a - 1) / (i.max - 1) * 100 + '%'); i.style.setProperty('--b', (z - 1) / (i.max - 1) * 100 + '%'); box.append(el('div', { className: 'slide' }, el('span', { textContent: 'Spacing' }), out, i)) }
}
function choose(a) { const b = by(into); if (b && !a.tree) addTo(b, a); else hold(a) }
function pickRow(a, n) {
  const r = bestOf(a), b = el('button', { type: 'button', className: 'crop' + (crop === a && !into ? ' on' : '') }), row = el('div', { className: 'pick' }, b), star = el('button', { type: 'button', className: 'star', textContent: picked(a.id) ? '★' : '☆', ariaLabel: (picked(a.id) ? 'Take ' : 'Put ') + a.name + (picked(a.id) ? ' off' : ' on') + ' the list for ' + garden().settings.name, onclick: () => togglePick(a) })
  b.dataset.k = 'p-' + a.id; b.innerHTML = Looks.thumb(a, 30) + '<span>' + esc(a.name) + '<small>' + (n ? n + ' planned · ' : '') + (r.out ? (r.from === 'sow' ? 'sow ' : 'plant ') + pretty(r.out) + (r.harvest ? ' → ' + pretty(r.harvest[0]) : '') : Plants.inches(a.gap) + ' apart') + '</small></span>'; row.append(star)
  carry(b, a); return row
}
/* Tap a plant to choose it, or drag it out onto the map. */
function carry(b, a) {
  /* Follows the pointer on the whole window, so a quick flick out of the list isn't lost. */
  b.onpointerdown = e => {
    if (e.button !== 0) return
    const stop = new AbortController(), on = { signal: stop.signal }, x0 = e.clientX, y0 = e.clientY, id = e.pointerId; let ghost
    addEventListener('pointermove', e => {
      if (e.pointerId !== id) return
      if (!ghost) { if (Math.hypot(e.clientX - x0, e.clientY - y0) < 8) return; ghost = el('div', { className: 'ghost', innerHTML: Looks.thumb(a, 56) }); document.body.append(ghost) }
      ghost.style.transform = 'translate(' + (e.clientX - 28) + 'px,' + (e.clientY - 28) + 'px)'; const at = spot(e); ghost.classList.toggle('ok', !!at); target_(at && !a.tree && under(...at))
    }, on)
    const end = e => {
      if (e.pointerId !== id) return
      stop.abort(); if (!ghost) return
      ghost.remove(); target_(null); b.dragged = true; setTimeout(() => { b.dragged = false }); const at = e.type === 'pointerup' && spot(e); if (at) drop(a, ...at)
    }
    addEventListener('pointerup', end, on); addEventListener('pointercancel', end, on)
  }
  b.onclick = () => { if (!b.dragged) choose(a) }
  b.ondragstart = e => e.preventDefault()
}
function spot(e) { const v = $('#viewport').getBoundingClientRect(); if (e.clientX < v.left || e.clientX > v.right || e.clientY < v.top || e.clientY > v.bottom) return; return point(e) }
let aimed
function target_(b) { if (aimed === b?.id) return; aimed = b?.id; drawMap() }
function drop(a, x, y) {
  const b = !a.tree && under(x, y); if (b) return addTo(b, a, y)
  if (a.tree) { snapshot(); const o = make(3, x, y, 150, 150, a.name); bound(o); items().push(o); save(); return toast(a.name + ' placed', true) }
  snapshot(); ink = Looks.color(a); const z = wide(a), o = addPlant(null, x, y, z, z, 1, a); save(); toast(o.name + ' placed on its own', true)
}
/* Free rows in a bed, squeezing the drawing if it has to. The one nearest `near` comes first. */
function openRows(b, p, count = 1, near) {
  const there = inside(b).filter(o => !o.over); let th, ys = []
  for (const t of [thick(p), 26, 14]) {
    const slots = Math.max(count, Math.floor(b.h / t)); if (th && t > th) continue
    th = Math.min(t, b.h / slots); ys = []
    for (let i = 0; i < slots; i++) { const y = b.y - b.h / 2 + (i + .5) * b.h / slots; if (!there.some(o => Math.abs(o.y - y) < (o.h + th) / 2 - 1)) ys.push(y) }
    if (ys.length >= count) break
  }
  if (near !== undefined) ys.sort((a, b) => Math.abs(a - near) - Math.abs(b - near))
  return ys.length < count ? null : { th, ys: ys.slice(0, count) }
}
function addTo(b, p, near) {
  const free = openRows(b, p, 1, near); if (!free) return toast('There’s no open row in ' + b.name + '. Move or remove a planting first.')
  const gap = Plants.gapMax(p) || 12, n = Core.fits(b.w, gap); ink = Looks.color(p)
  const a = change(() => addPlant(b, b.x, free.ys[0], b.w, free.th, n, p, { space: gap })), c = crowded(a) || crowded(b)
  toast('Added ' + n + ' ' + p.name.toLowerCase() + ' to ' + b.name + (c ? '. ' + c.text : ''), true)
}
/* One planting: change any part and the rest follows. */
function planter(p, o) {
  const g = garden(), look = lookOf(o), bed = by(o.parent), r0 = plan(o), gp = guide(o), R = () => plan(o)
  title(p, o, look || {})
  if (bed) control(p.appendChild(el('div', { className: 'crumb' })), '‹ ' + bed.name, () => { selected = bed.id; render() })
  const warn = el('p', { className: 'note warn' }); p.append(warn)
  show(() => { const c = crowded(o), t = Core.rotation(g, year, o); warn.textContent = c ? c.text + (c.room ? '. This row has room for ' + c.room + '.' : '.') : t ? t.name + ' (' + t.family + ' family) grew in this bed in ' + t.year + '. Another bed would help avoid disease.' : ''; warn.hidden = !warn.textContent })

  const wide = Core.across(o), room = (bed ? wide ? bed.h : bed.w : 100 * FT) * 12 / FT, tight = Math.max(3, Plants.gapMin(gp) * .8 || 3), nowRows = Core.rowsOf(o)
  slider(p, 'rows', 'Rows', { min: 1, max: clamp(Math.floor(room / tight), nowRows, 60), get: () => Core.rowsOf(o), set: v => giveRows(o, v), say: v => String(v) })
  if (o.space || o.n > 1) {
    const long = () => Core.longOf(o), limit = bed ? wide ? bed.w : bed.h : Math.max(40 * FT, Core.longOf(o)), gap = [Plants.gapMin(gp), Plants.gapMax(gp)], at = Math.round(Core.spaceOf(o))
    slider(p, 'space', 'Between plants', { min: 1, max: Math.max(12, Math.round((gap[1] || 12) * 1.8), at), get: () => Math.round(Core.spaceOf(o)), set: v => { o.space = v; o.n = Core.fits(long(), v) * Core.rowsOf(o) }, say: v => v + ' in', band: gap[1] ? () => gap : null })
    if (nowRows > 1) slider(p, 'apart', 'Between rows', { min: 1, max: Math.max(2, Math.min(120, Math.floor(room / nowRows))), get: () => Math.round(Core.shortOf(o) * 12 / FT / Core.rowsOf(o)), set: v => giveRows(o, Core.rowsOf(o), v), say: v => v + ' in', band: gap[1] ? () => gap : null })
    slider(p, 'len', 'Row length', { min: .5, max: Math.max(.5, limit / FT), step: .25, get: () => feet(long()), set: v => reshape(o, o.x, o.y, wide ? v * FT : o.w, wide ? o.h : v * FT), say: v => v + ' ft' })
  }
  const count = el('input', { type: 'number', min: 1, max: 6000, step: 1, ariaLabel: 'Plants' }); count.dataset.k = 'n'
  count.onchange = () => { if (count.checkValidity() && count.value) change(() => { const v = +count.value; if (v < Core.rowsOf(o)) giveRows(o, v); else { const per = Math.round(v / Core.rowsOf(o)); o.n = per * Core.rowsOf(o); if (o.space || per > 1) o.space = Core.longOf(o) * 12 / FT / per } }); else count.value = o.n }
  const row = el('div', { className: 'when' }, el('span', { textContent: 'Plants' }), count); p.append(row); show(() => { count.value = o.n })
  if (Looks.flowery(look) || !look) { const c = el('input', { type: 'color', value: o.color, ariaLabel: 'Color', oninput: () => live(() => { o.color = c.value }), onchange: commit }); row.append(c) }

  p.append(el('h3', { textContent: 'Timing' }))
  if (!r0.out) { p.append(el('p', { className: 'soft', textContent: r0.p.out || r0.p.fall ? 'Enter this garden’s ZIP code and every date fills itself in.' : 'There’s no timing guide for this plant, so pick a planting date.' })); if (r0.p.out || r0.p.fall) frostFields(p) }
  if (r0.canFall) choice(p, 'Season', [[false, 'Spring crop'], [true, 'Fall crop']], r0.fall, v => { if (v) o.fall = true; else delete o.fall; delete o.sow; delete o.date })
  if (gp?.out || !gp) choice(p, 'Starts as', [['seed', 'Seeds indoors'], ['sow', 'Seeds outside'], ['plant', 'Young plant']], r0.from, v => { o.from = v })
  if (r0.out) {
    p.append(strip(o)); const lows = g.settings.climate?.lows, night = el('p', { className: 'soft' }); if (lows) { p.append(night); show(() => { const d = R().out; night.textContent = 'Nights usually dip to about ' + lows[Math.min(51, Math.floor(Core.between(d.slice(0, 4) + '-01-01', d) / 7))] + '° around ' + pretty(d) + '.' }) }
    if (!o.planted) {
      const base = r0.window?.from || r0.out, first = Core.plusDays(base < r0.out ? base : r0.out, -42), end = r0.window && r0.window.to > r0.out ? r0.window.to : r0.out, w = r0.window
      slider(p, 'out', r0.from === 'sow' ? 'Sow outside' : 'Plant outside', { min: 0, max: Core.between(first, end) + 42, get: () => Core.between(first, R().out), set: v => { const d = Core.plusDays(first, v); if (o.date && !R().p.perennial) delete o.date; o.sow = d }, say: v => pretty(Core.plusDays(first, v)), band: w ? () => [Core.between(first, w.from), Core.between(first, w.to)] : null })
      const typed = el('input', { type: 'date', ariaLabel: 'Planting date', onchange: () => { if (Core.isDate(typed.value) && +typed.value.slice(0, 4) > 2000) change(() => Core.aim(o, g, year, 'out', typed.value)) } }); typed.dataset.k = 'typed'
      $('.slide:last-of-type output', p).replaceWith(typed); show(() => { typed.value = R().out })
    }
    const word = el('p', { className: 'note' }); p.append(word); show(() => { const r = R(); word.textContent = o.planted ? 'Planted ' + pretty(o.planted) + '.' : r.word || ''; word.className = 'note ' + (o.planted || !r.word ? '' : r.good ? 'good' : 'warn') })
    if (o.sow && !o.planted && r0.window) control(p.appendChild(el('div', { className: 'line' })), 'Use the best date', () => change(() => { delete o.sow; delete o.date }))
  }
  const to = w => v => Core.aim(o, g, year, w, v), fixed = !!o.planted
  dateRow(p, 'Start seeds', () => { const r = R(); return r.from === 'seed' && r.start }, fixed ? null : to('start'))
  dateRow(p, 'Sprouts', () => R().sprout, null, () => ', about ' + R().germ + ' days')
  if (!r0.out) dateRow(p, 'Planting date', () => '', to('out'))
  dateRow(p, 'Harvest from', () => R().harvest?.[0] || (r0.p.perennial ? '' : null), fixed && !r0.p.perennial ? null : to('harvest'))
  dateRow(p, 'Bed is free', () => !R().p.perennial && R().end, null)
  slider(p, 'water', 'Water', { min: 1, max: 21, get: () => R().water, set: v => { o.water = v }, say: v => v === 1 ? 'every day' : 'every ' + v + ' days' })

  const f = fold(p, 'tune', 'Fine-tune')
  if (r0.from === 'seed') slider(f, 'weeks', 'Weeks indoors', { min: 1, max: 16, get: () => R().weeks, set: v => { o.weeks = v }, say: v => v + (v > 1 ? ' weeks' : ' week') })
  if (r0.from !== 'plant') slider(f, 'germ', 'Sprouts in', { min: 2, max: 30, get: () => R().germ, set: v => { o.germ = v }, say: v => v + ' days' })
  if (r0.days || !r0.p.perennial) slider(f, 'mature', 'Days to harvest', { min: 20, max: 260, get: () => R().days?.[0] || 60, set: v => { delete o.date; o.mature = v }, say: v => (R().days ? v : '–') + ' days' })
  f.append(el('small', { textContent: 'Copy these from the seed packet if it differs.' }))
  if (['weeks', 'germ', 'mature', 'water', 'from', 'date'].some(k => o[k] !== undefined)) control(f.appendChild(el('div', { className: 'line' })), 'Back to the guide', () => change(() => { for (const k of ['weeks', 'germ', 'mature', 'water', 'from', 'date']) delete o[k] }))
  const n = fold(p, 'notes', o.notes ? 'Notes ✓' : 'Notes and progress')
  notes(n, o)
  for (const [k, t] of [['planted', 'Really planted'], ['over', 'Finished']]) { const i = el('input', { type: 'date', value: o[k] || '', ariaLabel: t }); i.dataset.k = k; i.onchange = () => { if (!i.value || Core.isDate(i.value)) change(() => { if (i.value) o[k] = i.value; else delete o[k] }) }; n.append(el('div', { className: 'when' }, el('span', { textContent: t }), i)) }
  actions(p, o, true)
}
function notes(p, o) { const t = el('textarea', { rows: 3, value: o.notes || '', ariaLabel: 'Notes', placeholder: 'Notes' }); t.dataset.k = 'notes'; t.onchange = () => change(() => { if (t.value.trim()) o.notes = t.value; else delete o.notes }); p.append(t) }
function actions(p, o, guideToo) { const l = el('div', { className: 'line foot' }); p.append(l); if (guideToo) control(l, 'Growing guide', () => browse(o)); if (!o.pts && o.kind !== 'Label') control(l, 'Copy', () => change(() => duplicate(o))); control(l, 'Remove', () => erase(o)) }
const show2 = (p, fn) => { const t = el('p', { className: 'soft' }); p.append(t); show(() => { t.textContent = fn() }) }
function rows(p, list) {
  for (const a of list) {
    const b = el('button', { type: 'button', className: 'crop', onclick: () => { selected = a.id; tool = 'Move'; shell() } }), r = plan(a)
    b.innerHTML = Looks.thumb(lookOf(a) || {}, 26) + '<span>' + esc(a.name) + (a.n > 1 ? ' × ' + a.n : '') + '<small>' + (r.out ? pretty(r.out) + (r.harvest ? ' → ' + pretty(r.harvest[0]) : '') : 'no dates yet') + '</small></span>'; b.append(strip(a)); p.append(b)
  }
}
/* Beds, trees, buildings, drawings. */
function thing(p, o) {
  if (o.pts) {
    title(p, { name: kindName(o) }); $('.name', p).disabled = true
    if (['Line', 'Measure', 'Fence', 'Edging'].includes(o.kind)) show2(p, () => distance(o).toFixed(1) + ' ft long')
    if (o.kind === 'Path') slider(p, 'size', 'Width', { min: 10, max: 400, step: 5, get: () => o.size || 36, set: v => { o.size = v }, say: v => feet(v) + ' ft' })
    const list = { Path: Scenery.grounds, Fence: Scenery.fences, Edging: Scenery.edgings }[o.kind]; if (list) tiles(p, o.kind, list, o.style || 'path', k => change(() => { o.style = k }))
    return actions(p, o)
  }
  title(p, o); if (o.kind) return actions(p, o)
  for (const [k, n, max] of [['w', 'Width', Math.max((isBed(o) ? 50 : 20) * FT, o.w)], ['h', o.k === 7 ? 'Height' : 'Depth', Math.max((isBed(o) ? 30 : 20) * FT, o.h)]]) slider(p, k, n, { min: .5, max: max / FT, step: .25, get: () => feet(o[k]), set: v => reshape(o, o.x, o.y, k === 'w' ? v * FT : o.w, k === 'h' ? v * FT : o.h), say: v => v + ' ft' })
  if (isBed(o)) {
    const m = el('div', { className: 'meter' }, el('i')), t = el('p', { className: 'note' }), list = Core.kids(items(), o); p.append(m, t)
    show(() => { const area = o.w * o.h / 400, need = Core.peak(o, items(), garden(), year), c = crowded(o); m.firstChild.style.width = Math.min(100, need / area * 100) + '%'; m.classList.toggle('over', !!c); t.className = 'note ' + (c ? 'warn' : ''); t.textContent = need ? 'At its fullest, plants need ' + +need.toFixed(1) + ' of ' + +area.toFixed(1) + ' sq ft.' : +area.toFixed(1) + ' sq ft, nothing planned yet.' })
    control(p.appendChild(el('div', { className: 'line' })), '＋ Add plants', () => setTool('Plant'), false, 'save')
    rows(p, list.sort((a, b) => (plan(a).out || '9') < (plan(b).out || '9') ? -1 : 1))
    const dry = list.map(a => [plan(a).water, a.name]).sort((a, b) => a[0] - b[0])[0]; if (dry) p.append(el('p', { className: 'soft', textContent: 'Water every ' + (dry[0] > 1 ? dry[0] + ' days' : 'day') + ', set by the ' + dry[1].toLowerCase() + '.' }))
    const e = fold(p, 'edge', 'Edging'); tiles(e, 'Edging', { ...Scenery.edgings, none: 'None' }, o.edge || 'board', k => change(() => { if (k === 'board') delete o.edge; else o.edge = k }))
  } else if (o.k === 7) tiles(p, 'Structure', Scenery.structures, o.style, k => change(() => { const s = Scenery.structures[k]; if (o.name === Scenery.structures[o.style]?.name) o.name = s.name; o.style = k; o.w = s.w; o.h = s.h; bound(o) }))
  else if (guide(o)?.tree) { const c = crowdTree(o); if (c) p.append(el('p', { className: 'soft', textContent: c })) }
  notes(fold(p, 'notes', o.notes ? 'Notes ✓' : 'Notes'), o); actions(p, o, grows(o))
}
const crowdTree = o => { const g = guide(o); return g.name + ' trees want ' + Plants.inches(g.gap) + ' between them. This one is drawn ' + feet(o.w) + ' ft wide.' }
/* Nothing selected: the garden itself. */
function overview(p) {
  const s = garden().settings, g = garden(), i = el('input', { type: 'text', value: s.name, ariaLabel: 'Garden name', maxLength: 45, className: 'name' }); i.dataset.k = 'garden'
  i.onchange = () => { if (i.value.trim()) change(() => { s.name = i.value.trim() }); else i.value = s.name }
  p.append(el('div', { className: 'who' }, i))
  if (!s.lastFrost || !s.firstFrost) p.append(el('p', { className: 'note', textContent: 'Start here: enter the garden’s ZIP code and its frost dates, planting dates and harvest dates fill themselves in.' }))
  skies(p); chillNote(p)
  frostFields(p)
  p.append(el('div', { className: 'soft', textContent: 'Soil' })); choice(p, 'Soil', [['sandy', 'Sandy'], ['loam', 'Loam'], ['clay', 'Clay']], s.soil, v => { s.soil = v })
  const l = el('div', { className: 'line' }); p.append(l); control(l, '＋ Draw a bed', () => setTool('Bed'), tool === 'Bed'); control(l, '＋ Add plants', () => setTool('Plant'))
  const have = growing(), todoPicks = Plants.list().filter(a => picked(a.id) && !have.has(a.id))
  if (todoPicks.length) { p.append(el('h3', { textContent: 'Still to place' })); const d = el('div', { className: 'chips' }); p.append(d); for (const a of todoPicks) { const c = el('button', { type: 'button', innerHTML: Looks.thumb(a, 24) + '<span>' + esc(a.name) + '</span>' }); d.append(c); c.dataset.k = 'c-' + a.id; carry(c, a) } }
  const beds = items().filter(isBed), loose = items().filter(o => isPlant(o) && !by(o.parent))
  for (const b of beds) {
    const c = crowded(b); const h = el('button', { type: 'button', className: 'bedname', textContent: b.name, onclick: () => { selected = b.id; tool = 'Move'; shell() } }); h.append(el('small', { className: c ? 'warn' : '', textContent: c ? 'too full' : feet(b.w) + ' × ' + feet(b.h) + ' ft' })); p.append(h)
    rows(p, Core.kids(items(), b))
  }
  if (loose.length) { p.append(el('h3', { textContent: 'On their own' })); rows(p, loose) }
}
/* The slider under the map: see the garden on any day of the year. */
function season_() {
  const p = $('#time'); p.hidden = !items().some(isPlant); if (p.hidden) { view = null; return }
  p.replaceChildren(); const start = year + '-01-01', out = el('output'), all = control(p, 'Whole year', () => { view = null; drawMap(); say() })
  const i = el('input', { type: 'range', min: 0, max: 364, step: 1, value: view ? Core.between(start, view) : 120, ariaLabel: 'Day of the year' })
  const say = () => { out.textContent = view ? pretty(view) : 'Slide to see any day'; i.ariaValueText = out.textContent; all.classList.toggle('on', !view); p.classList.toggle('off', !view); if (view) { const n = items().filter(isPlant).map(o => Core.stage(o, garden(), year, view).is), c = k => n.filter(v => v === k).length; $('#tip').textContent = [[c('growing'), 'growing'], [c('ripe'), 'ready to pick'], [c('before'), 'still to plant']].filter(a => a[0]).map(a => a.join(' ')).join(' · ') || 'Nothing in the ground' } }
  i.oninput = () => { view = Core.plusDays(start, +i.value); drawMap(); say() }
  p.append(el('div', { className: 'dial' }, i, el('div', { className: 'months', ariaHidden: 'true', innerHTML: 'JFMAMJJASOND'.split('').map(m => '<span>' + m + '</span>').join('') })), out); say()
}

/* ---------- touch and mouse ---------- */
function point(e) { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(map.getScreenCTM().inverse()); return [Math.round(p.x), Math.round(p.y)] }
function finish(o, keep) { selected = o?.id; if (!keep) tool = 'Move'; save(); shell() }
const ends = ['Fence', 'Edging'], fingers = new Map(); let pinch
/* Lines snap to the end of a neighbor so corners meet, then to 3 inches, and straighten when nearly level. */
function catchEnd(x, y, from, not) {
  const reach = 16 * U()
  for (const o of items()) if (ends.includes(o.kind) && o !== not) for (const q of [o.pts[0], o.pts.at(-1)]) if (Math.hypot(q[0] - x, q[1] - y) < reach) return [...q]
  if (from) { if (Math.abs(y - from[1]) < Math.abs(x - from[0]) * .06) y = from[1]; else if (Math.abs(x - from[0]) < Math.abs(y - from[1]) * .06) x = from[0]; return [x === from[0] ? x : snap(x), y === from[1] ? y : snap(y)] }
  return [snap(x), snap(y)]
}
/* What a plain tap does with the current tool. Undefined when the tool draws by dragging. */
function tapFor(t, o, x, y) {
  if (t === 'Erase') return () => o && erase(o)
  if (t === 'Water') return () => o && !o.kind && o.k !== 7 && water(o)
  if (t === 'Harvest') return () => { if (o && grows(o)) harvestLog(o); else if (isBed(o)) toast('Tap a planting inside the bed.') }
  if (t === 'Label') return () => { snapshot(); const a = { id: uid(), t: 0, kind: 'Label', x, y, name: 'New note' }; items().push(a); finish(a); $('#ins input[type=text]')?.select() }
  if (t === 'Tree') return () => { snapshot(); const s = decor.k === 7 ? Scenery.structures[decor.style] : { w: 150, h: decor.k === 5 ? 110 : 150 }, a = make(decor.k, x, y, s.w, s.h, decor.name === 'Shade tree' ? 'Tree' : decor.name, decor.style ? { style: decor.style } : {}); nest(a); bound(a); items().push(a); finish(a) }
  if (t === 'Plant' && (into || !crop)) return () => { into = under(x, y)?.id || null; shell() }
  if (t === 'Plant' && placing === 'One') return () => { snapshot(); const s = wide(crop), a = addPlant(under(x, y), x, y, s, s, 1, crop); finish(a, true); report(a) }
  if (t === 'Move') return () => { selected = o?.id || null; render() }
}
function letGo() { if (!drag) return; const c = drag.changed; drag = null; if (frame) { cancelAnimationFrame(frame); frame = null } if (c) { doc = past.pop(); render() } }
map.onpointerdown = e => {
  if (e.pointerType === 'touch') {
    fingers.set(e.pointerId, [e.clientX, e.clientY])
    if (fingers.size === 2) { letGo(); pinch = spanOf(); for (const id of fingers.keys()) try { map.setPointerCapture(id) } catch {} return }
    if (fingers.size > 2) return
  }
  if (drag || pinch || e.button > 1) return
  if (e.button === 1) e.preventDefault()
  const [x, y] = point(e), t = active(), handle = e.button === 0 && e.target.closest('[data-h]')?.dataset.h
  let o = handle ? sel() : by(e.target.closest('[data-id]')?.dataset.id)
  if (t === 'Move' && !handle && isPlant(o) && by(o.parent)) { const here = sel(); if (!here || here.id !== o.parent && here.parent !== o.parent) o = by(o.parent) }
  map.setPointerCapture(e.pointerId)
  const tap = tapFor(t, o, x, y), base = { x, y, t, o, pid: e.pointerId, handle, cx: e.clientX, cy: e.clientY, tap }
  /* Open ground pans. By touch, so does anything not selected yet, so looking around never moves a bed by accident. */
  if (e.button === 1 || !handle && tap && (t !== 'Move' || !o || o.kind === 'Path' && o.id !== selected || e.pointerType === 'touch' && o.id !== selected)) { drag = { ...base, pan: { ...cam } }; return }
  drag = { ...base, b: under(x, y), orig: structuredClone(o), kids: isBed(o) ? structuredClone(contents(o)) : [] }
  if (t === 'Move') return
  snapshot(); drag.changed = true
  if (t === 'Bed') drag.o = addBed(x, y, 160, 80)
  else if (t === 'Plant') { const b = drag.b, w = b?.w || 120; drag.o = addPlant(b, b?.x ?? x, y, w, thick(crop), Core.fits(w, spacing), crop, { space: spacing }) }
  else { const o = drag.o = { id: uid(), t: 0, kind: t, pts: [ends.includes(t) ? catchEnd(x, y) : [x, y]] }; if (t === 'Path') Object.assign(o, { style: brush, size: brushSize() }); if (ends.includes(t)) o.style = decor.style; items().push(o); if (t === 'Path') drawMap() }
}
function spanOf() { const [a, b] = [...fingers.values()]; return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, d: Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])) } }
function lift(e) { fingers.delete(e.pointerId); if (pinch) { if (fingers.size < 2) pinch = fingers.size ? 'ending' : null; return true } }
let frame, lastMove
map.onpointermove = e => {
  if (fingers.has(e.pointerId)) fingers.set(e.pointerId, [e.clientX, e.clientY])
  if (pinch) { if (pinch !== 'ending' && fingers.size >= 2) { const n = spanOf(), was = pinch; pinch = n; zoomBy(was.d / n.d, n.x, n.y); pan(was.x - n.x, was.y - n.y) } return }
  if (!drag || drag.pid !== e.pointerId) return
  if (['Path', 'Pencil', 'Line'].includes(drag.t) || freehand && ends.includes(drag.t)) return moveTo(e)
  lastMove = e; frame ??= requestAnimationFrame(() => { frame = null; if (drag) moveTo(lastMove) })
}
function moveTo(e) {
  const px = e.clientX - drag.cx, py = e.clientY - drag.cy
  if (!drag.moved && Math.hypot(px, py) < (e.pointerType === 'touch' ? 8 : 4)) return
  drag.moved = true
  if (drag.pan) { cam = { ...drag.pan }; pan(-px, -py); return }
  let [x, y] = point(e); const { o, orig, handle, b, t } = drag, dx = x - drag.x, dy = y - drag.y
  if (!drag.changed) { snapshot(); drag.changed = true }
  if (handle?.[0] === 'p') { const i = +handle.slice(1); restore(o, orig); o.pts[i] = catchEnd(x, y, o.pts[i ? i - 1 : 1], o) }
  else if (t === 'Bed' || handle) {
    if (orig) { restore(o, orig); for (const k of drag.kids) restore(by(k.id), k) }
    const [u, v] = handle ? handle.split(',').map(Number) : [1, 1], ax = handle ? orig.x - u * orig.w / 2 : snap(drag.x), ay = handle ? orig.y - v * orig.h / 2 : snap(drag.y)
    x = snap(x); y = snap(y)
    const w = clamp(Math.abs(x - ax), 5, 200 * FT), h = clamp(Math.abs(y - ay), 5, 200 * FT)
    reshape(o, ax + (x < ax ? -1 : 1) * w / 2, ay + (y < ay ? -1 : 1) * h / 2, w, h)
  } else if (t === 'Plant') {
    if (b) { x = clamp(x, b.x - b.w / 2, b.x + b.w / 2); y = clamp(y, b.y - b.h / 2, b.y + b.h / 2) }
    const u = Math.abs(dx), v = Math.abs(dy), wide = u >= v, th = thick(crop), row = Math.max(th, (Plants.gapMin(crop) || 0) * FT / 12), len = Math.max(5, wide ? u : v), rows = clamp(Math.floor((wide ? v : u) / row + .25), 1, 60), side = rows > 1 ? rows * row : th, ex = wide ? len : side, ey = wide ? side : len
    const mid = (a, d, size, on) => on ? a + Math.sign(d || 1) * size / 2 : a
    Object.assign(o, { x: mid(drag.x, dx, ex, wide || rows > 1), y: mid(drag.y, dy, ey, !wide || rows > 1), w: ex, h: ey, dir: wide ? 'x' : 'y' }); Core.setRows(o, rows); if (rows > 1) o.apart = row * 12 / FT; else delete o.apart
    bound(o); o.n = Core.fits(Core.longOf(o), spacing) * rows
  } else if (t === 'Move') {
    if (o.pts) o.pts = orig.pts.map(([u, v]) => [u + dx, v + dy])
    else {
      restore(o, orig); for (const k of drag.kids) restore(by(k.id), k)
      if (isPlant(o)) { const to = under(orig.x + dx, orig.y + dy); if (to) o.parent = to.id; else delete o.parent }
      if (o.kind) { o.x = orig.x + dx; o.y = orig.y + dy; bound(o) } else { if (o.k === 7) { delete o.parent; o.x = orig.x + dx; o.y = orig.y + dy; nest(o) } reshape(o, orig.x + dx, orig.y + dy, o.w, o.h) }
    }
  } else if (t === 'Measure') o.pts[1] = [x, y]
  else if (ends.includes(t) && !freehand) o.pts[1] = catchEnd(x, y, o.pts[0], o)
  else if (Math.hypot(x - o.pts.at(-1)[0], y - o.pts.at(-1)[1]) >= (t === 'Path' ? Math.max(6, o.size * .12) : Math.max(3, 3 * cam.s))) o.pts.push([x, y])
  if (t === 'Move' && !handle) selected = o.id
  if (t === 'Move') refresh()
  drawMap()
  if (ends.includes(o.kind) || o.kind === 'Measure') $('#tip').textContent = distance(o).toFixed(1) + ' ft'
  if (!o.kind) $('#tip').textContent = feet(o.w) + ' × ' + feet(o.h) + ' ft' + (isPlant(o) ? ' · ' + o.n + (o.n > 1 ? ' plants' : ' plant') + (o.rows ? ' in ' + o.rows + ' rows' : '') : '')
}
map.onpointerup = e => {
  if (lift(e) || !drag || e.pointerId !== drag.pid) return
  if (frame) { cancelAnimationFrame(frame); frame = null; moveTo(lastMove) }
  const { changed, o, t, moved, tap, pan: panned } = drag; drag = null
  if (panned) { if (!moved && e.button === 0) tap?.(); return }
  if (o.pts && t !== 'Move') { if (t === 'Path' ? false : o.pts.length === 1 || ends.includes(t) && distance(o) < .25) { doc = past.pop(); render(); if (ends.includes(t)) toast('Drag to draw it, from one end to the other.') } else save(); return }
  if (changed) { finish(o); if (t === 'Plant') report(o) } else { selected = o.id; render() }
}
map.onpointercancel = e => { if (!lift(e)) letGo() }
map.addEventListener('focusin', e => { const o = by(e.target.closest('[data-id]')?.dataset.id); if (o && e.target.matches(':focus-visible')) bring(o) })
$('#zoom').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.id === 'fit') { cam = null; drawMap() } else zoomBy(b.ariaLabel === 'Zoom in' ? 1 / 1.4 : 1.4) }
function report(o) { const c = crowded(o) || by(o.parent) && crowded(by(o.parent)), r = Core.rotation(garden(), year, o); if (c) toast(c.text, true); else if (r) toast(r.name + ' (same family) grew here in ' + r.year + '. Consider another bed.') }
function locate(o) { selected = o.id; tool = 'Move'; go('Garden'); requestAnimationFrame(() => bring(o)) }

/* ---------- logging ---------- */
function water(o) {
  const b = by(o.parent) || o, d = today()
  if (season().logs.some(l => l.mode === 'Water' && l.item === b.id && l.date === d)) return toast(b.name + ' is already logged for today.')
  change(() => season().logs.push({ id: uid(), t: 0, item: b.id, name: b.name, mode: 'Water', date: d })); toast('Watered ' + b.name + ' today', true)
}
const optionList = (list, v) => list.map(u => '<option' + (u === v ? ' selected' : '') + '>' + u + '</option>').join('')
function harvestLog(o) {
  const last = season().logs.findLast(l => l.mode === 'Harvest' && l.item === o.id)
  modal('Harvest · ' + o.name, field('Date', 'date', today(), 'date') + '<div class="pair">' + number('Amount', 'qty', 1, 99999, .01, .01) + '<label>Unit<select name="unit">' + optionList(Core.UNITS, last?.unit || 'lb') + '</select></label></div>' + field('Notes', 'notes', '', 'text', '') + (isPlant(o) ? '<label class="check"><input type="checkbox" name="over"> That was the last of it</label>' : ''), d => { season().logs.push({ id: uid(), t: 0, item: o.id, name: o.name, mode: 'Harvest', date: d.date, qty: +d.qty, unit: d.unit, notes: d.notes }); if (d.over) o.over = d.date })
}

/* ---------- to do ---------- */
function todo(p) {
  const now = today(), w = Core.week(garden(), year, now), s = garden().settings
  if (w.frost !== undefined) p.append(el('div', { className: 'card late', style: 'margin-top:12px' }, el('b', { textContent: 'Frost season is close' }), el('span', { textContent: 'Your average first frost is ' + pretty(Core.inYear(s.firstFrost, +year)) + '. Watch the forecast, and pick or cover anything tender.' })))
  skies(p); chillNote(p)
  p.append(el('h3', { textContent: 'To do now' }))
  if (!w.now.length) p.append(el('p', { textContent: 'Nothing needs doing in the next week.' + (items().some(isPlant) ? '' : ' Add some plants and they’ll show up here when it’s time.') }))
  const g = el('div', { className: 'cards' }); p.append(g)
  for (const t of w.now) {
    const o = by(t.id), c = el('div', { className: 'card' + (t.late ? ' late' : '') }, el('button', { type: 'button', className: 'name', textContent: t.title, onclick: () => locate(o) }), el('small', { textContent: t.note })), l = el('div', { className: 'line' }); c.append(l); g.append(c)
    const set = (label, fn, said, main) => control(l, label, () => { change(fn); toast(said, true) }, false, main ? 'save' : '')
    if (t.type === 'plant') { set('Planted today', () => { o.planted = now }, o.name + ' marked planted', true); control(l, 'Pick a date', () => locate(o)) }
    if (t.type === 'seed') set('Started today', () => { o.seeded = now }, o.name + ' seeds started', true)
    if (t.type === 'harvest') { control(l, 'Log harvest', () => harvestLog(o), false, 'save'); if (isPlant(o)) set('All finished', () => { o.over = now }, o.name + ' finished for the season') }
    if (t.type === 'water') control(l, 'Watered today', () => water(o), false, 'save')
  }
  const dry = w.now.filter(t => t.type === 'water')
  if (dry.length > 1) { const l = el('div', { className: 'line' }); control(l, 'Watered everything today', () => { change(() => { for (const t of dry) { const o = by(t.id); season().logs.push({ id: uid(), t: 0, item: o.id, name: o.name, mode: 'Water', date: now }) } }); toast('Logged water for ' + dry.length + ' places', true) }); p.append(l) }
  if (w.soon.length) { p.append(el('h3', { textContent: 'Coming up' })); const u = el('ul', { className: 'soon' }); for (const t of w.soon.slice(0, 8)) u.append(el('li', {}, el('time', { textContent: pretty(t.from) }), el('span', { textContent: t.title }))); p.append(u) }
  if (w.ideas.length) { p.append(el('h3', { textContent: 'Good to plant about now' })); const d = el('div', { className: 'ideas' }); for (const i of w.ideas.slice(0, 12)) { const b = el('button', { type: 'button', onclick: () => browse(null, i.plant) }); b.innerHTML = Looks.thumb(i.plant, 32) + '<span>' + esc(i.plant.name) + '<small>' + esc(i.label) + ' until ' + pretty(i.to) + '</small></span>'; d.append(b) } p.append(d) }
  p.append(el('small', { style: 'margin-top:22px', textContent: 'Times are averages counted from your frost dates. Seed packets and the forecast know better.' }))
}

/* ---------- schedule ---------- */
function schedulePage() {
  const p = $('#page'); p.replaceChildren(); fresheners = []
  const line = el('div', { className: 'line', style: 'margin-top:12px' }); p.append(line); for (const v of ['Timeline', 'Month', 'To do']) control(line, v, () => { sched = v; render() }, sched === v)
  const s = garden().settings
  if (!s.lastFrost || !s.firstFrost) { const c = el('div', { className: 'card setup' }, el('b', { textContent: 'When does frost end and begin at ' + s.name + '?' }), el('span', { textContent: 'Enter a ZIP code to fill these in from local weather records.' })); frostFields(c); p.append(c) }
  if (!items().some(isPlant)) { p.append(el('p', { textContent: 'Nothing planned in ' + s.name + ' for ' + year + ' yet.' })); control(p.appendChild(el('div', { className: 'line' })), '＋ Add plants', () => setTool('Plant'), false, 'save') }
  else ({ Timeline: timeline, Month: monthView, 'To do': todo })[sched](p)
}
function timeline(p) {
  p.append(el('div', { className: 'key', innerHTML: '<span><i class="window"></i>Usual planting time</span><span><i class="seedling"></i>Seeds indoors</span><span><i class="grow"></i>Growing</span><span><i class="ripe"></i>Harvest</span><span><b></b>Frost dates</span>' }))
  const chart = el('div', { className: 'chart' }), months = el('div', { className: 'track months', innerHTML: 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ').map(m => '<span>' + m + '</span>').join('') }); p.append(chart); chart.append(el('div', { className: 'lane head' }, el('span'), months))
  const groups = [...items().filter(isBed).map(b => [b, Core.kids(items(), b)]), [null, items().filter(o => isPlant(o) && !by(o.parent) && !o.over)]].filter(g => g[1].length)
  for (const [b, list] of groups) {
    const c = b && crowded(b), h = el('div', { className: 'group', textContent: b ? b.name : 'On their own' }); if (c) h.append(el('small', { className: 'warn', textContent: ' too full' })); chart.append(h)
    for (const o of list.sort((x, y) => (plan(x).out || '9') < (plan(y).out || '9') ? -1 : 1)) {
      const name = el('button', { type: 'button', className: 'crop', onclick: () => locate(o) }), track = el('div', { className: 'track' }), when = el('small'); name.innerHTML = Looks.thumb(lookOf(o) || {}, 24) + '<span>' + esc(o.name) + (o.n > 1 ? ' × ' + o.n : '') + '</span>'; $('span', name).append(when)
      chart.append(el('div', { className: 'lane' }, name, track))
      show(() => { const r = plan(o); track.innerHTML = frostMarks() + (today().startsWith(year) ? '<b class="now" style="left:' + pct(today()) + '%" title="Today"></b>' : '') + bars(o); when.textContent = r.out ? pretty(r.out) + (r.harvest ? ' → ' + pretty(r.harvest[0]) : '') : 'no dates yet'; track.classList.toggle('bad', r.good === false) })
      if (o.planted || !plan(o).out) continue
      track.tabIndex = 0; track.classList.add('grab'); track.setAttribute('role', 'slider'); track.dataset.k = o.id
      show(() => { const r = plan(o); track.ariaLabel = o.name + ' planting date'; track.ariaValueText = pretty(r.out) + '. ' + (r.word || ''); track.ariaValueMin = 0; track.ariaValueMax = 365; track.ariaValueNow = Core.between(year + '-01-01', r.out) })
      const move = (from, days) => { const d = Core.plusDays(from, days); o.sow = d < year + '-01-01' ? year + '-01-01' : d > year + '-12-31' ? year + '-12-31' : d; delete o.date }
      let d
      track.onpointerdown = e => { if (e.button !== 0 || !e.target.matches('.seedling, .grow, .ripe')) return; d = { x: e.clientX, w: track.clientWidth, out: plan(o).out }; track.setPointerCapture(e.pointerId) }
      track.onpointermove = e => { if (!d) return; const n = Math.round((e.clientX - d.x) / d.w * 365); if (!d.moved && Math.abs(e.clientX - d.x) < 4) return; d.moved = true; live(() => move(d.out, n)) }
      track.onpointerup = () => { const was = d; d = null; if (was?.moved) commit(); else if (was) locate(o) }
      track.onpointercancel = () => { d = null; commit() }
      track.onkeydown = e => { const n = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!n) return; e.preventDefault(); change(() => move(plan(o).out, n * (e.shiftKey ? 7 : 1))); $('[data-k="' + CSS.escape(o.id) + '"]')?.focus() }
    }
  }
  p.append(el('small', { style: 'margin-top:14px', textContent: 'Drag a bar to move a planting. Its seed-starting and harvest dates come along. Bars outside the usual planting time get a red edge.' }))
}
function monthView(p) {
  if (!month) { const first = items().filter(isPlant).map(o => plan(o)).map(r => r.start || r.out).filter(d => d?.startsWith(year)).sort()[0]; month = Core.day(today().startsWith(year) ? today() : first || year + '-04-01'); month.setDate(1) }
  const top = el('div', { className: 'line', style: 'justify-content:center' }), shift = n => { month.setMonth(month.getMonth() + n); render() }; p.append(top)
  control(top, '‹', () => shift(-1)).ariaLabel = 'Previous month'; top.append(el('strong', { textContent: month.toLocaleString('en-US', { month: 'long', year: 'numeric' }) })); control(top, '›', () => shift(1)).ariaLabel = 'Next month'
  const grid = el('div', { id: 'days' }); p.append(el('div', { className: 'scroll' }, grid)); grid.innerHTML = 'Sun Mon Tue Wed Thu Fri Sat'.split(' ').map(n => '<b>' + n + '</b>').join('') + '<div></div>'.repeat(month.getDay())
  const list = items().filter(o => grows(o) && !o.over).map(o => [o, plan(o)])
  for (let d = 1, last = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate(); d <= last; d++) {
    const k = Core.key(new Date(month.getFullYear(), month.getMonth(), d)), cell = el('div', { className: 'day' + (k === today() ? ' today' : '') }, el('small', { textContent: d })); grid.append(cell)
    const event = (label, cls, fn) => { control(cell, label, fn).className = 'event ' + cls }
    for (const [o, r] of list) {
      if (isPlant(o) && r.from === 'seed' && r.start === k) event('Start ' + o.name, 'seedling', () => locate(o))
      if (isPlant(o) && r.out === k) event((o.planted ? 'Planted ' : r.from === 'sow' ? 'Sow ' : 'Plant ') + o.name, 'grow', () => locate(o))
      if (r.harvest?.[0] === k) event('Harvest ' + o.name, 'ripe', () => locate(o))
    }
    for (const l of season().logs) if (l.date === k) event(l.mode === 'Water' ? 'Watered ' + l.name : 'Picked ' + l.qty + ' ' + l.unit + ' ' + l.name, l.mode === 'Water' ? 'water' : 'ripe', () => editLog(l))
  }
}

/* ---------- journal ---------- */
let journalMode = 'All'
function journalPage() {
  const p = $('#page'); p.replaceChildren(el('h2', { textContent: year + ' journal', style: 'margin-top:14px' }))
  const { years, rows } = Core.harvests(garden())
  if (rows.length) {
    p.append(el('h3', { textContent: years.length > 1 ? 'Harvest by year' : 'Harvest so far' })); const t = el('table'); t.innerHTML = '<thead><tr><th>Crop</th>' + years.map(y => '<th>' + y + '</th>').join('') + '</tr></thead><tbody>' + rows.map(r => '<tr><td>' + esc(r.name) + '</td>' + years.map(y => '<td>' + (r.by[y] ? +r.by[y].toFixed(2) + ' ' + r.unit : '–') + '</td>').join('') + '</tr>').join('') + '</tbody>'; p.append(el('div', { className: 'scroll' }, t))
  }
  const line = el('div', { className: 'line', style: 'margin-top:16px' }); p.append(line); for (const m of ['All', 'Harvest', 'Water']) control(line, m, () => { journalMode = m; render() }, journalMode === m)
  const logs = season().logs.filter(l => journalMode === 'All' || l.mode === journalMode).sort((a, b) => b.date.localeCompare(a.date))
  if (!logs.length) { p.append(el('p', { textContent: 'Nothing logged yet. On the Garden page, More has Log water and Log harvest.' })); return }
  const t = el('table'); p.append(el('div', { className: 'scroll' }, t))
  for (const l of logs) { const r = t.insertRow(); r.insertCell().textContent = pretty(l.date); const c = r.insertCell(); c.append(el('b', { textContent: l.name }), l.mode === 'Water' ? ' watered' : ' ' + l.qty + ' ' + l.unit); if (l.notes) c.append(el('small', { style: 'display:block', textContent: l.notes })); control(r.insertCell(), 'Edit', () => editLog(l)) }
}
function editLog(l) {
  modal((l.mode === 'Water' ? 'Watered ' : 'Harvest · ') + l.name, field('Date', 'date', l.date, 'date') + (l.mode === 'Harvest' ? '<div class="pair">' + number('Amount', 'qty', l.qty, 99999, .01, .01) + '<label>Unit<select name="unit">' + optionList(Core.UNITS, l.unit) + '</select></label></div>' : '') + field('Notes', 'notes', l.notes, 'text', ''), d => { l.date = d.date; l.notes = d.notes; if (l.mode === 'Harvest') { l.qty = +d.qty; l.unit = d.unit } })
  control(form, 'Delete entry', () => { dlg.close(); change(() => { season().logs = season().logs.filter(a => a.id !== l.id) }); toast('Entry deleted', true) })
}

/* ---------- dialogs ---------- */
function modal(title, body, fn, label = 'Save') {
  form.innerHTML = '<h2>' + esc(title) + '</h2>' + body + (fn ? '<button class="save">' + label + '</button>' : '')
  form.onsubmit = e => { e.preventDefault(); const d = Object.fromEntries(new FormData(form)); dlg.close(); if (fn) change(() => fn(d)) }
  if (!dlg.open) dlg.showModal()
}
$('#close').onclick = () => dlg.close()
const field = (label, n, v = '', type = 'text', attr = 'required') => '<label>' + label + '<input name="' + n + '" type="' + type + '" value="' + esc(v) + '" ' + attr + '></label>'
const number = (l, n, v, max, min = 1, step = 1) => field(l, n, v, 'number', 'required min="' + min + '" max="' + max + '" step="' + step + '"')
function menu() {
  modal('Garden notebook', '')
  const add = (t, fn) => control(form, t, () => { dlg.close(); fn() })
  add('Sync between devices', syncDialog); add('Type a command', () => promptBar()); add('Add dates to my phone’s calendar', () => { download('julias-garden-' + year + '.ics', Core.calendarFile(garden(), year, new Date().toISOString().replace(/[-:]|\.\d+/g, '')), 'text/calendar'); toast('Open the downloaded file to add the dates.') })
  add('Export all gardens', exportFile); add('Restore a backup', importFile); add('Print', () => { go('Garden'); print() })
  if (order().length > 1) add('Delete ' + garden().settings.name, () => { const n = garden().settings.name; if (confirm('Delete ' + n + ' and all its years? You can undo this before you leave.')) { change(() => { delete doc.gardens[gid]; settle() }); remember(); toast(n + ' deleted', true) } })
  add('Clear ' + year + ' in ' + garden().settings.name, () => { if (confirm('Clear everything in ' + garden().settings.name + ' for ' + year + '? Other years and gardens stay. You can undo this before you leave.')) change(() => { season().items = []; season().logs = []; selected = null }) })
}
function syncDialog() {
  if (Sync.on()) {
    const s = Sync.state(); modal('Sync between devices', '<p>' + (s.bad ? '<b class="warn">' + esc(s.why) + '</b>' : 'On. ' + esc(s.text) + '.') + '</p><p>To add another device, open this page there and connect it with the same key.</p>')
    control(form, 'Sync now', () => { dlg.close(); Sync.soon(0) }, false, 'save'); control(form, 'Turn off on this device', () => { dlg.close(); Sync.disconnect() }); return
  }
  modal('Sync between devices', '<p>Your gardens are kept in a file on GitHub, so any device with the same key shows the same gardens. Changes made on two devices are combined.</p><p>1. <a href="https://github.com/settings/tokens/new?scopes=gist&description=Julias%20Garden" target="_blank" rel="noopener noreferrer">Make a sync key on GitHub ↗</a>. Leave only “gist” ticked and copy the key.<br>2. Paste it here, on each device.</p>' + field('Sync key', 'token', '', 'password', 'required autocomplete="off"') + '<small>The key is stored in this browser. The garden file is unlisted, but anyone who has its link could read it.</small><p id="syncNote" role="status"></p><button class="save">Connect</button>')
  form.onsubmit = async e => {
    e.preventDefault(); const note = $('#syncNote'), b = $('button.save', form), token = form.elements.token.value.trim(); b.disabled = true; note.textContent = 'Connecting…'
    const choose = () => new Promise(done => { note.textContent = 'There are already shared gardens. What should happen to the ones on this device?'; const box = el('span'); note.after(box); control(box, 'Use the shared gardens', () => done('replace')); control(box, 'Combine both', () => done('merge')); dlg.addEventListener('close', () => done(null), { once: true }) })
    try { if (await Sync.connect(token, choose)) { dlg.close(); toast('Connected. This garden now syncs.') } } catch (err) { note.textContent = /HTTP|fetch|abort|time/i.test(err.message) ? 'Couldn’t reach GitHub. Check the connection and try again.' : err.message }
    b.disabled = false
  }
}
const linkUp = {
  doc: () => doc, status, fresh: () => fresh,
  receive(theirs) { if (busy() || pending) return false; adopt(theirs); return true },
  join(theirs, how) { if (how === 'replace') { if (!fresh) store.set(DAMAGED + ':before-sync', JSON.stringify(doc)); doc = structuredClone(theirs) } else doc = Core.merge(doc, theirs); past = []; future = []; selected = null; lastRaw = store.get(KEY); settle(); persist(); render() }
}

/* ---------- typed commands ---------- */
function promptBar(open = true) { $('#cmd').hidden = !open; if (open) { command.focus(); command.select() } }
$('#hide').onclick = () => promptBar(false)
function target(name, ok = () => true) {
  const q = Plants.lower(name), pool = items().filter(o => !o.kind && ok(o)), here = sel()
  if (!q) { const o = here && (ok(here) ? here : by(here.parent)); if (o && ok(o)) return o; throw Error('Select something first, or use its name.') }
  let hits = pool.filter(o => Plants.lower(o.name) === q); if (!hits.length) hits = pool.filter(o => isPlant(o) && guide(o) && guide(o) === Plants.match(q))
  if (hits.length > 1 && hits.includes(here)) return here
  if (hits.length !== 1) throw Error(hits.length ? 'Several things are called ' + name + '. Select one on the map first.' : 'There’s nothing called ' + name + ' here.')
  return hits[0]
}
function execute(s) {
  s = s.trim().replace(/[.!]$/, '')
  let m = s.match(/^(?:show |open |go to )?(garden|schedule|timeline|calendar|to do|plants|journal)$/i), a
  if (m) { const p = m[1].toLowerCase(), v = { timeline: 'Timeline', calendar: 'Month', 'to do': 'To do' }[p]; if (v) sched = v; if (p === 'plants') browse(); else go(v ? 'Schedule' : p[0].toUpperCase() + p.slice(1)); return 'Opened ' + p }
  if (m = s.match(/^(?:show|open|go to|switch to) (?:the )?(.+)$/i)) { const hit = order().find(([, g]) => Plants.lower(g.settings.name) === Plants.lower(m[1])); if (!hit) throw Error('There’s no garden called ' + m[1] + '.'); visit(hit[0]); go('Garden'); return 'Opened ' + hit[1].settings.name }
  if (m = s.match(/^(add|create|draw|make|resize)(?: a)?\s+(?:bed\s+)?(?:(.*?)\s+to\s+)?(\d+(?:\.\d+)?)\s*(?:ft|feet|')?\s*(?:x|×|by)\s*(\d+(?:\.\d+)?)\s*(?:ft|feet|')?(?:\s*bed)?(?:\s+(?:called |named )?(.+))?$/i)) {
    const w = +m[3] * FT, h = +m[4] * FT
    if (w < 5 || h < 5 || w > 200 * FT || h > 200 * FT) throw Error('Use a size between 0.25 and 200 ft.')
    if (m[1].toLowerCase() === 'resize') { const name = m[2] === 'bed' ? '' : m[2]; a = target(name && !items().some(o => Plants.lower(o.name) === Plants.lower(name)) && items().some(o => Plants.lower(o.name) === 'bed ' + Plants.lower(name)) ? 'Bed ' + name : name, isBed); change(() => reshape(a, a.x, a.y, w, h)) } else {
      const e = spread(); let spot; outer: for (let y = e.t + h / 2 + 10; y <= e.b - h / 2; y += 10) for (let x = e.l + w / 2 + 10; x <= e.r - w / 2; x += 10) if (!items().some(o => !o.kind && Math.abs(o.x - x) < (o.w + w) / 2 + 8 && Math.abs(o.y - y) < (o.h + h) / 2 + 8)) { spot = [x, y]; break outer }
      spot ??= [e.r + w / 2 + 20, e.t + h / 2 + 10]
      change(() => { a = addBed(...spot, w, h, m[5]) })
    }
  } else if (m = s.match(/^water(?: (?:the )?(.+))?$/i)) { a = target(m[1], o => isBed(o) || grows(o)); water(a); return '' }
  else if (m = s.match(/^(?:remove|delete)(?: (?:the )?(.+))?$/i)) { erase(target(m[1])); return '' }
  else if (m = s.match(/^(plant|sow|harvest|pick)(?: (.+?))? on (.+)$/i)) {
    a = target(m[2], grows); let k = m[3].trim(); if (!Core.isDate(k)) { const d = new Date(/\d{4}/.test(k) ? k : k + ', ' + year); if (isNaN(d)) throw Error('Try a date like June 15.'); k = Core.key(d) }
    if (a.planted && /plant|sow/i.test(m[1])) throw Error(a.name + ' is already planted.')
    change(() => Core.aim(a, garden(), year, /plant|sow/i.test(m[1]) ? 'out' : 'harvest', k)); locate(a); return a.name + ' is set for ' + pretty(k)
  } else if (m = s.match(/^(?:plant|add|sow) (?:(\d+|an?) )?(rows? of )?(.+?)(?: (?:in|into|to) (?:the )?(.+))?$/i)) {
    const b = target(m[4], isBed), p = Plants.match(m[3]) || { name: m[3] }, given = +m[1] || 0, row = !!m[2], rows = row ? given || 1 : 1, gap = Plants.gapMax(p) || 12
    if (given > 600 || rows > 40) throw Error('Choose up to 600 plants or 40 rows.')
    const free = openRows(b, p, rows); if (!free) throw Error('There’s no open row in ' + b.name + '. Move a planting or draw the row yourself.')
    const n = row || !given ? Core.fits(b.w, gap) : given; ink = Looks.color(p)
    change(() => { for (const y of free.ys) a = addPlant(b, b.x, y, b.w, free.th, n, { ...p, name: m[3][0].toUpperCase() + m[3].slice(1) }, { space: row || !given ? gap : b.w * 12 / FT / n }) })
    locate(a); const c = crowded(a) || crowded(b); return c ? c.text : (rows > 1 ? rows + ' rows of ' : '') + n + ' ' + a.name.toLowerCase() + ' in ' + b.name
  } else throw Error('That didn’t match a command. Try one of the examples.')
  locate(a); return a.name + ' is ready'
}
for (const s of ['Add a 12 x 4 bed named Kitchen', 'Add 2 rows of carrots in Kitchen', 'Plant 8 basil in Kitchen', 'Water Kitchen', 'Harvest basil on June 15']) control($('#examples'), s, () => { command.value = s; command.focus() })
$('#cmd').onsubmit = e => { e.preventDefault(); try { const r = execute(command.value); if (r) toast(r, past.length > 0 && !/^Opened/.test(r)); command.select() } catch (err) { toast(err.message) } }
document.addEventListener('keydown', e => {
  if (dlg.open || drag) return
  const k = e.key.toLowerCase(), mod = e.metaKey || e.ctrlKey, typing = e.target.matches('input,textarea,select'), node = e.target.closest?.('#map [data-id]')
  if (k === 'escape') { if (!$('#cmd').hidden) return promptBar(false); selected = null; if (page === 'Garden') setTool('Move'); return }
  if (mod && k === 'k' || k === '/' && !typing) { e.preventDefault(); promptBar(); return }
  if (typing) return
  if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? step(future, past) : step(past, future); return }
  if (page !== 'Garden') return
  if (!mod && ['+', '=', '-', '0'].includes(k)) { if (k === '0') { cam = null; drawMap() } else zoomBy(k === '-' ? 1.4 : 1 / 1.4); return }
  const o = node ? by(node.dataset.id) : e.target === document.body ? sel() : null
  if (!o) return
  if (['enter', ' '].includes(k) && node) { e.preventDefault(); const t = active(); if (t === 'Water' && !o.kind) water(o); else if (t === 'Harvest' && grows(o)) harvestLog(o); else if (t === 'Erase') erase(o); else { selected = o.id; if (tool !== 'Move') setTool('Move'); else render() } return }
  if (['delete', 'backspace'].includes(k)) { e.preventDefault(); erase(o); return }
  const dir = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k]
  if (dir && !mod) { e.preventDefault(); const s = e.shiftKey ? FT : 5, [dx, dy] = dir.map(n => n * s); selected = o.id; change(() => { if (o.pts) o.pts = o.pts.map(([x, y]) => [x + dx, y + dy]); else if (o.kind) { o.x += dx; o.y += dy; bound(o) } else reshape(o, o.x + dx, o.y + dy, o.w, o.h) }) }
})

/* ---------- plants page ---------- */
const search = $('#findPlant'), cards = $('#cards'), info = $('#plantDetails')
let category = -1, shown, inspected, request, lastQuery = 0
function browse(o, p) { inspected = o && !isBed(o) ? o : null; category = -1; const ref = p || guide(o); search.value = ref ? ref.name : o && !isBed(o) ? o.name : ''; go('Plants'); showCards(ref) }
function showCards(first) {
  request?.abort(); cards.replaceChildren(); info.replaceChildren(); const bar = $('#categories'), q = Plants.lower(search.value); bar.replaceChildren()
  ;control(bar, 'On the list · ' + garden().picks.filter(a => Plants.list().some(p => p.id === a.id)).length, () => { category = -2; search.value = ''; showCards() }, category === -2)
  ;['All', ...Plants.categories].forEach((c, i) => { if (i === 5 && !doc.custom.length) return; control(bar, c, () => { category = i - 1; search.value = ''; showCards() }, i === category + 1) })
  const list = category === -2 ? Plants.list().filter(p => picked(p.id)).sort((a, b) => a.name.localeCompare(b.name)) : searchPlants(search.value, category)
  for (const p of list) card(p, p.name, Plants.inches(p.gap) + ' apart')
  $('#guideNote').textContent = list.length ? list.length + (list.length > 1 ? ' plants' : ' plant') + '. Tap ☆ to add one to ' + garden().settings.name + '.' : category === -2 ? 'Nothing on the list yet. Choose All and tap ☆ on the plants you want in ' + garden().settings.name + '.' : 'No guide for that yet. Search iNaturalist, or add your own plant with its packet spacing.'
  if (first || list.length) showPlant(first || list[0])
}
function card(p, name, sub) {
  const b = el('button', { type: 'button', className: 'look', onclick: () => { showPlant(p); if (innerWidth <= 760) info.scrollIntoView({ behavior: 'smooth', block: 'nearest' }) } }), c = el('div', { className: 'plant' }, b); b.innerHTML = Looks.thumb(p, 44) + '<span>' + esc(name) + '<small>' + esc(sub) + '</small></span>'; c.plant = p; cards.append(c)
  if (Plants.list().includes(p)) { const t = el('button', { type: 'button', className: 'add', onclick: () => { togglePick(p); marks() } }); c.append(t) }
  marks(c)
}
/* Keeps the star buttons honest without redrawing the page. */
function marks(one) {
  for (const c of one ? [one] : cards.children) { const t = $('.add', c); if (!t) continue; const on = picked(c.plant.id); t.textContent = on ? '★' : '☆'; t.classList.toggle('on', on); t.ariaPressed = on; t.ariaLabel = c.plant.name + ' on the list for ' + garden().settings.name }
  if (!one) { const b = $('#categories button'); if (b) b.textContent = 'On the list · ' + garden().picks.filter(a => Plants.list().some(p => p.id === a.id)).length; if (shown) showPlant(shown) }
}
function showPlant(p) {
  shown = p
  for (const b of cards.children) b.classList.toggle('sel', b.plant === p)
  info.replaceChildren(); info.scrollTop = 0
  const top = el('div', { className: 'top' }); top.innerHTML = Looks.thumb(p, 74) + '<h2>' + esc(p.name) + '</h2>'; info.append(top)
  const rows = [], s = garden().settings, y = Math.max(+year, new Date().getFullYear()), add = (k, v) => v && rows.push([k, v])
  for (const w of Core.windows(p, s, y)) add(w.label, pretty(w.from) + ' to ' + pretty(w.to))
  if (!s.lastFrost && p.out) add('When', 'Set this garden’s frost dates to see this')
  add('Spacing', p.gap && Plants.inches(p.gap)); add('Between rows', p.rows && Plants.inches(p.rows)); add('Ready in', p.days && p.days + ' days'); add('Planting depth', p.depth && p.depth + ' in'); add('Height', p.height && p.height + ' in'); add('Season', p.season); add('Light', p.cat === 1 || p.cat === 2 || p.part ? ['Full sun', 'Sun to part shade', 'Part shade'][p.part || 0] : ''); add('Sprouts in', p.gap && 'about ' + (p.germ || 10) + ' days'); add('Water', p.gap && 'about every ' + Math.max(1, Math.round((p.water || 6) * Core.SOIL[s.soil])) + ' days in ' + s.soil + ' soil'); add('Family', p.family && p.family + (p.perennial ? '' : ', move beds each year')); add('Comes back', p.perennial && 'Yes, every year'); add('Botanical name', p.scientific)
  const facts = el('div'); facts.innerHTML = rows.map(([k, v]) => '<div class="fact"><small>' + k + '</small><span>' + esc(v) + '</span></div>').join(''); info.append(facts)
  const act = el('div', { className: 'line', style: 'margin-top:12px' }); info.append(act)
  if (Plants.list().includes(p)) { const on = picked(p.id); control(act, on ? '★ On the list for ' + garden().settings.name : '☆ Add to ' + garden().settings.name, () => { togglePick(p); marks() }, false, on ? '' : 'save') }
  control(act, p.tree ? 'Place this tree' : 'Plant it now', () => { into = null; hold(p, 'Row'); scrollTo(0, 0) })
  if (inspected && items().includes(inspected) && guide(inspected) !== p) { const a = inspected; control(act, 'Use this guide for ' + a.name, () => { change(() => { a.reference = { id: p.id, name: p.name, scientific: p.scientific, taxon: p.taxon, photo: p.photo, credit: p.credit, gap: p.gap, days: p.days }; for (const k in a.reference) if (a.reference[k] === undefined) delete a.reference[k] }); locate(a) }) }
  if (p.custom) { control(act, 'Edit', () => ownPlant(doc.custom.find(c => c.id === p.id))); control(act, 'Delete', () => { change(() => { doc.custom = doc.custom.filter(c => c.id !== p.id) }); showCards(); toast(p.name + ' deleted', true) }) }
  if (!p.gap) info.append(el('small', { textContent: 'There’s no spacing guide for this one. Check its packet and set the spacing before you plant a row.' }))
  if (p.photo && /^https:\/\/(static\.inaturalist\.org|inaturalist-open-data\.s3\.amazonaws\.com)\/photos\//.test(p.photo)) { const i = el('img', { className: 'photo', alt: p.name, referrerPolicy: 'no-referrer', src: p.photo }); i.onerror = () => i.remove(); info.append(i, el('small', { textContent: p.credit || '' })) }
  const link = (t, u) => info.append(el('a', { href: u, textContent: t + ' ↗', target: '_blank', rel: 'noopener noreferrer' }))
  if (Plants.sources[p.src]) link(...Plants.sources[p.src]); if (p.cat === 0 && !p.custom && p.name !== 'Garlic') { link(...Plants.sources.timing); link(...Plants.sources.sprout); link(...Plants.sources.roots) }
  if (p.rough) info.append(el('small', { textContent: 'Days to picking or bloom are a rough guide. The packet knows your variety.' }))
  if (!p.custom && !p.src && p.gap) info.append(el('small', { textContent: 'General garden guidance. Check the packet or plant tag for your variety.' }))
  if (p.taxon) link('iNaturalist', 'https://www.inaturalist.org/taxa/' + Number(p.taxon)); else if (!p.custom) control(act, 'Photos', () => { search.value = p.name; online() })
}
function ownPlant(c, name = search.value) {
  const g = c ? Plants.range(c.gap) : [12], likes = Plants.all.filter(p => p.look).sort((a, b) => a.name.localeCompare(b.name))
  modal(c ? 'Edit ' + c.name : 'My own plant', field('Name', 'name', c?.name ?? name, 'text', 'required maxlength="45"') + '<div class="pair">' + number('Inches apart', 'gap', g.at(-1), 400) + field('Days to harvest', 'days', c?.days ? Plants.range(c.days)[0] : '', 'number', 'min="1" max="400"') + '</div><label>Looks and grows most like<select name="like">' + likes.map(p => '<option value="' + p.id + '"' + (p.id === c?.like ? ' selected' : '') + '>' + esc(p.name) + '</option>').join('') + '</select></label><small>Its planting time, plant family and drawing come from that plant.</small><p></p>', d => {
    const l = likes.find(p => p.id === d.like), made = Core.cleanCustom({ id: c?.id || 'my-' + uid(), t: c?.t || 0, name: d.name, gap: String(+d.gap), days: d.days || undefined, like: l.id, family: l.family, perennial: l.perennial, out: l.out, how: l.how, start: l.start, fall: l.fall, long: l.long, germ: l.germ, water: l.water })
    doc.custom = doc.custom.filter(a => a.id !== made.id).concat(made); Plants.setCustom(doc.custom); drawn.clear(); if (!c) garden().picks.push({ id: made.id, t: 0 })
    if (page === 'Plants') { search.value = made.name; category = -1; setTimeout(() => showCards(doc.custom.find(a => a.id === made.id))) } else find = ''
  })
}
async function online() {
  const q = search.value.trim(), note = $('#guideNote')
  if (q.length < 2) { note.textContent = 'Enter at least two letters.'; search.focus(); return }
  if (Date.now() - lastQuery < 1200) return
  lastQuery = Date.now(); request?.abort(); const req = request = new AbortController(), timer = setTimeout(() => req.abort(), 11000); note.textContent = 'Looking up ' + q + '…'
  try {
    const r = await fetch('https://api.inaturalist.org/v1/taxa/autocomplete?taxon_id=47126&is_active=true&locale=en&per_page=12&q=' + encodeURIComponent(q), { signal: req.signal, referrerPolicy: 'no-referrer' })
    if (!r.ok) throw Error(); const list = (await r.json()).results.filter(v => v.name && v.id)
    if (req !== request || req.signal.aborted) return
    if (!list.length) { note.textContent = 'No matches. Try the botanical name.'; return }
    cards.replaceChildren(); note.textContent = 'From iNaturalist. Only your search words were sent.'
    list.forEach((v, i) => {
      const name = v.preferred_common_name || v.name, photo = v.default_photo, own = Plants.match(name), ref = { ...own, name, scientific: v.name, taxon: v.id }
      if (photo && ['cc0', 'cc-by', 'cc-by-sa'].includes(photo.license_code) && photo.attribution) { ref.photo = photo.medium_url || photo.square_url; ref.credit = photo.attribution }
      card(ref, name, v.name); if (!i) showPlant(ref)
    })
  } catch { if (req === request && search.value.trim() === q) note.textContent = 'iNaturalist didn’t answer. The built-in guides still work.' } finally { clearTimeout(timer) }
}
$('#onlineLookup').onclick = online; $('#ownPlant').onclick = () => ownPlant()
search.oninput = () => { category = -1; showCards() }
search.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); online() } }

load(); outlook(); status(); shell()
/* A link ending in #zip=12345 sets up a garden that has no place yet, so nothing has to be typed on a new device. */
const asked2 = location.hash.match(/^#zip=(\d{5})$/); if (asked2) { history.replaceState(null, '', location.pathname + location.search); if (!garden().settings.place) findPlace(asked2[1]) }
forecast(); setInterval(forecast, 6e5); document.addEventListener('visibilitychange', forecast); addEventListener('online', forecast)
Sync.begin(linkUp); status()
