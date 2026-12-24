/* The page itself: saving, drawing, and every button. Rules live in core.js, plant data in plants.js. */
const $ = (s, p = document) => p.querySelector(s)
const { FT, WIDTH, HEIGHT, clamp, uid, isBed, isPlant, isTree, grows, guide, pretty } = Core
const esc = v => String(v ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const today = () => Core.key(new Date())
const map = $('#map'), dlg = $('dialog'), form = $('dialog form'), command = $('#cmd input')

/* ---------- icons and small builders ---------- */
const paths = {
  'This week': 'M4 12a8 8 0 1 0 16 0a8 8 0 1 0-16 0M12 7v5l3 3', Garden: 'M4 20l5-1L21 7l-4-4L5 15zM14 6l4 4', Calendar: 'M4 5h16v16H4zM4 10h16M8 2v5M16 2v5', Plants: 'M12 21v-7Q1 15 3 5Q13 6 12 14Q11 3 22 3Q22 13 12 14M6 21h12', Journal: 'M5 3h15v18H5zM9 3v18M12 8h5M12 12h5',
  Move: 'M12 2v20M2 12h20M8 6l4-4 4 4M8 18l4 4 4-4M6 8l-4 4 4 4M18 8l4 4-4 4', Bed: 'M3 4h18v16H3zM12 4v16M3 12h18', Path: 'M3 21C3 10 20 13 13 3M12 21C12 14 26 13 16 3', Water: 'M12 2Q5 11 5 15a7 7 0 0 0 14 0Q19 11 12 2M8 15q0 3 3 3', Harvest: 'M2 10h20l-3 10H5zM6 10l5-7M18 10l-5-7M9 14v3M15 14v3', Erase: 'M3 14L15 2l7 7-11 12H9zM8 9l7 7M11 21h11', More: 'M5 12h.01M12 12h.01M19 12h.01',
  Undo: 'M4 10h10a6 6 0 0 1 0 12M10 4l-6 6 6 6', Redo: 'M20 10H10a6 6 0 0 0 0 12M14 4l6 6-6 6', Menu: 'M4 5h16M4 12h16M4 19h16'
}
paths.Plant = paths.Plants
const icon = n => n === 'Tree' ? '<img alt="" src="art/tree.webp">' : '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="' + paths[n] + '"/></svg>'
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
const KEY = 'gardenbook:v2', OLD = 'gardenbook:v1', PREV = KEY + ':previous', DAMAGED = 'gardenbook:damaged', DEVICE = 'gardenbook:device'
const store = { get: k => { try { return localStorage.getItem(k) } catch { return null } }, set: (k, v) => { try { localStorage.setItem(k, v); return true } catch { return false } } }
let doc, saved, lastRaw = null, year, fresh = false, unsaved = false, pending, past = [], future = []
const planYear = () => new Date().getFullYear() + (new Date().getMonth() > 9 ? 1 : 0)
const season = () => doc.seasons[year], items = () => season().items
const by = id => items().find(o => o.id === id)
const read = raw => { try { return Core.clean(JSON.parse(raw)) } catch { return null } }
function make(k, x, y, w, h, name, more) { return { id: uid(), t: 0, k, x, y, w, h, name, ...more } }
function example() {
  const d = Core.blank(), beds = [make(6, 350, 133, 180, 110, 'Kitchen herbs'), make(6, 622, 133, 180, 110, 'Cut flowers'), make(6, 350, 347, 180, 110, 'Salad greens'), make(6, 622, 347, 180, 80, 'New bed')]
  const row = (b, y, name) => { const p = Plants.match(name), space = Plants.gapMax(p); return make(6, b.x, b.y + y, b.w, 34, name, { plant: true, parent: b.id, space, n: Core.fits(b.w, space), color: Looks.color(p) }) }
  d.seasons[planYear()] = { logs: [], gone: {}, items: [
    { id: uid(), t: 0, kind: 'Path', pts: [[487, 478], [482, 445], [487, 378], [486, 300], [488, 240], [483, 150], [483, 71]] }, { id: uid(), t: 0, kind: 'Path', pts: [[158, 242], [280, 241], [491, 242], [712, 242], [857, 216]] },
    make(3, 136, 122, 186, 183, 'Apple'), make(5, 134, 363, 188, 146, 'English roses'), make(4, 853, 123, 183, 186, 'Greenhouse'), make(3, 861, 358, 161, 160, 'Pear'), ...beds,
    row(beds[0], -27, 'Dill'), row(beds[0], 27, 'Parsley'), row(beds[1], -27, 'Cosmos'), row(beds[1], 27, 'Lavender'), row(beds[2], -27, 'Lettuce'), row(beds[2], 27, 'Kale')] }
  return d
}
function load() {
  const raw = store.get(KEY), old = store.get(OLD)
  let got = raw && read(raw), trouble
  if (raw && (!got || got.lost)) { trouble = store.set(DAMAGED, raw) ? 'kept' : 'lost' }
  if (raw && !got) { got = read(store.get(PREV)); trouble = got ? 'restored' : 'empty'; if (!store.get(DAMAGED)) trouble = 'stop' }
  if (!raw && old) {
    try { got = Core.fromV1(JSON.parse(old), today(), planYear()) } catch {}
    if (!got || got.lost) { store.set(DAMAGED, old); trouble = got ? 'kept' : 'empty' }
  }
  if (got) doc = got.doc; else { doc = example(); fresh = !raw && !old }
  lastRaw = raw
  if (raw && got && !trouble) store.set(PREV, raw)
  Plants.setCustom(doc.custom); saved = structuredClone(doc)
  let device = {}; try { device = JSON.parse(store.get(DEVICE)) || {} } catch {}
  const years = Object.keys(doc.seasons).sort()
  if (!years.length) { doc.seasons[planYear()] = { items: [], logs: [], gone: {} }; years.push(String(planYear())) }
  year = years.includes(String(device.year)) ? String(device.year) : years.at(-1)
  if (trouble) notice({
    kept: 'Part of your saved garden couldn’t be read, so those entries were left out. The full original is kept.',
    restored: 'Your last save couldn’t be read, so this is the copy from the time before. The unreadable save is kept.',
    empty: 'Your saved garden couldn’t be read, so this is the example garden. The unreadable save is kept, so nothing has been thrown away.',
    lost: 'Part of your saved garden couldn’t be read and this browser is out of space to keep the original. Download it before changing anything.',
    stop: 'Your saved garden couldn’t be read and this browser is out of space to keep the original. Download it before changing anything.'
  }[trouble], [['Download the original', () => download('garden-original.json', store.get(DAMAGED) || raw || old)], ['Restore a backup', importFile]])
}
function remember(y) { store.set(DEVICE, JSON.stringify({ year: y })) }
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
  if (!doc.seasons[year]) year = Object.keys(doc.seasons).sort().at(-1)
  persist(); render()
}
const busy = () => !!drag || dlg.open || document.activeElement?.matches('#ins input, #page input, #page select')
addEventListener('storage', e => { if (e.key !== KEY || !e.newValue || e.newValue === lastRaw) return; const got = read(e.newValue); if (!got) return; if (busy()) pending = pending ? Core.merge(pending, got.doc) : got.doc; else adopt(got.doc) })
setInterval(() => { if (pending && !busy()) { const p = pending; pending = null; adopt(p) } }, 1000)
function snapshot() { past.push(structuredClone(doc)); if (past.length > 50) past.shift(); future = [] }
function change(fn) { snapshot(); const r = fn(); save(); return r }
function step(a, b) { if (!a.length) return; b.push(structuredClone(doc)); doc = a.pop(); if (!doc.seasons[year]) year = Object.keys(doc.seasons).sort().at(-1); if (!by(selected)) selected = null; save() }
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
    let got; try { const d = JSON.parse(await f.files[0].text()); got = d.v === 2 ? Core.clean(d) : Core.fromV1(d, today(), planYear()) } catch {}
    if (!got) return toast('That file isn’t a garden backup, so nothing changed.')
    if (confirm('Replace the garden on this page with the backup?' + (got.lost ? ' ' + got.lost + ' entries in it can’t be read and will be left out.' : '') + ' You can undo this before you leave.')) { snapshot(); doc = got.doc; year = Object.keys(doc.seasons).sort().at(-1) || String(planYear()); doc.seasons[year] ??= { items: [], logs: [], gone: {} }; selected = null; dlg.close(); $('#notice').hidden = true; save() }
  }
  f.click()
}

/* ---------- pages ---------- */
const pages = { 'This week': '#cfd9a8', Garden: '#bdd0ae', Calendar: '#eacfa2', Plants: '#ebc1b6', Journal: '#d5c7dd' }
let page = 'Garden', tool = 'Move', extra = 'Label', selected = null, drag = null, zoom = 1, crop = null, spacing = 12, ink = '#829250', placing = 'Row', decor = 'Apple', listView = false, month = new Date()
month.setDate(1)
const sel = () => by(selected)
function go(p) { page = p; shell(); scrollTo(0, 0) }
function setTool(t) { tool = t; page = 'Garden'; shell() }
const tools = ['Move', 'Bed', 'Plant', 'Tree', 'Path', 'Water', 'Harvest', 'Erase', 'More'], extras = { Label: 'Label', Pencil: 'Pencil', Line: 'Drip line', Measure: 'Measure' }
const active = () => tool === 'More' ? extra : tool
function shell() {
  const nav = $('nav'), foot = $('footer'); nav.replaceChildren(); foot.replaceChildren()
  for (const [p, c] of Object.entries(pages)) { const b = iconButton(nav, p, () => { if (p === 'Plants') browse(); else go(p) }, page === p); b.style.setProperty('--paper', c); if (page === p) b.setAttribute('aria-current', 'page') }
  for (const t of tools) iconButton(foot, t, () => setTool(t), tool === t)
  $('#garden').hidden = page !== 'Garden'; $('#guide').hidden = page !== 'Plants'; $('#page').hidden = ['Garden', 'Plants'].includes(page)
  render()
}
function render() {
  const s = $('#season'), years = Object.keys(doc.seasons).sort(), next = +years.at(-1) + 1
  s.replaceChildren(...years.map(y => new Option(y, y)), new Option('Start ' + next + '…', 'new')); s.value = year
  $('#undo').disabled = !past.length; $('#redo').disabled = !future.length
  if (page === 'Garden') { inspect(); drawMap(); bedCards() } else if (page !== 'Plants') ({ 'This week': weekPage, Calendar: calendarPage, Journal: journalPage })[page]()
}
$('#season').onchange = e => { if (e.target.value === 'new') { e.target.value = year; newSeason() } else { year = e.target.value; selected = null; remember(year); render() } }
function newSeason() {
  const next = String(+Object.keys(doc.seasons).sort().at(-1) + 1)
  modal('Start ' + next, '<p>This copies your beds, paths, trees and perennials from ' + year + ' into a clean page for ' + next + '. ' + year + ' stays just as it is, and you can switch back any time.</p>', () => { Core.nextSeason(doc, year, next); year = next; selected = null; remember(year); toast('Welcome to ' + next + '. Beds and perennials are in place.') }, 'Start ' + next)
}
const span = $('#tools')
iconButton(span, 'Undo', () => step(past, future), false, false).id = 'undo'; iconButton(span, 'Redo', () => step(future, past), false, false).id = 'redo'; iconButton(span, 'Menu', menu, false, false)

/* ---------- moving and sizing ---------- */
function bound(o) {
  const b = by(o.parent)
  if (b) { o.w = Math.min(o.w, b.w); o.h = Math.min(o.h, b.h); o.x = clamp(o.x, b.x - (b.w - o.w) / 2, b.x + (b.w - o.w) / 2); o.y = clamp(o.y, b.y - (b.h - o.h) / 2, b.y + (b.h - o.h) / 2) }
  else { const w = o.w || 70, h = o.h || 20; o.x = clamp(o.x, w / 2, WIDTH - w / 2); o.y = clamp(o.y, h / 2, HEIGHT - h / 2) }
}
const inside = b => items().filter(o => isPlant(o) && o.parent === b.id)
function reshape(o, x, y, w, h) {
  const was = { x: o.x, y: o.y, w: o.w, h: o.h }, long = Math.max(o.w, o.h)
  Object.assign(o, { x, y, w, h }); bound(o)
  if (isPlant(o) && Math.max(o.w, o.h) !== long) Core.refit(o, long)
  if (isBed(o)) for (const a of inside(o)) {
    const sx = o.w / was.w, sy = o.h / was.h, len = Math.max(a.w, a.h), single = a.n === 1 && !a.space
    a.x = o.x + (a.x - was.x) * sx; a.y = o.y + (a.y - was.y) * sy
    if (!single) { if (a.w >= a.h) a.w = Math.max(5, a.w * sx); else a.h = Math.max(5, a.h * sy) }
    bound(a); if (Math.max(a.w, a.h) !== len) Core.refit(a, len)
  }
}
const remove = o => { season().items = items().filter(a => a !== o && a.parent !== o.id); if (!by(selected)) selected = null }
function erase(o) { const n = isBed(o) ? inside(o).length : 0; change(() => remove(o)); toast('Removed ' + (o.name || (extras[o.kind] || o.kind).toLowerCase()) + (n ? ' and ' + n + (n > 1 ? ' plantings' : ' planting') : ''), true) }
function duplicate(o) {
  const a = { ...structuredClone(o), id: uid(), name: o.name + ' copy' }, kids = isBed(o) ? inside(o) : []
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
map.innerHTML = '<defs><filter id="rough" x="-60" y="-60" width="1120" height="630" filterUnits="userSpaceOnUse"><feTurbulence baseFrequency=".08" numOctaves="3" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="15"/></filter><pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="#827d573d"/></pattern></defs><rect id="gridRect" width="1000" height="480" fill="url(#grid)"/><path d="M26 484v8h100v-8" fill="none" stroke="#77795a"/><text x="150" y="498">5 ft</text><text x="963" y="38">N</text><path d="M963 45l-8 26 8-6 8 6z" fill="#657358"/><g id="things"></g><g id="over"></g>'
const things = $('#things', map), over = $('#over', map)
const drawn = new Set()
function symbol(p) { const id = p?.look ? p.id : 'plain'; if (!drawn.has(id)) { drawn.add(id); const g = svgNode('g'); g.innerHTML = Looks.symbols(p?.look ? [p] : []); $('#defs defs').append(...[...g.children].filter(c => !$('#' + CSS.escape(c.id)))) } return id }
const lookOf = o => { const p = guide(o); return p?.look ? p : o.sprite !== undefined ? Plants.match(['tomato', 'lettuce', 'cosmos'][o.sprite]) : null }
const f1 = n => +n.toFixed(1)
function foliage(o) {
  const p = lookOf(o), id = symbol(p), across = o.w >= o.h, long = across ? o.w : o.h, short = across ? o.h : o.w, gap = long / o.n, r = Math.max(1.5, Math.min(gap * .56, short * .56, 50))
  let s = '<rect class="hit" x="' + -o.w / 2 + '" y="' + -o.h / 2 + '" width="' + o.w + '" height="' + o.h + '" fill="transparent"/><g style="color:' + o.color + '"' + (o.over ? ' opacity=".28"' : o.planted ? '' : ' opacity=".82"') + '>'
  for (let j = 0; j < o.n; j++) { const d = f1((j - (o.n - 1) / 2) * gap); s += '<use href="#' + (r < 4.5 ? 'ps-' : 'pl-') + id + '" transform="translate(' + (across ? d + ' 0' : '0 ' + d) + ') rotate(' + j * 137 % 360 + ') scale(' + (r / 10).toFixed(2) + ')"/>' }
  return s + '</g>'
}
const distance = o => o.pts.slice(1).reduce((s, [x, y], i) => s + Math.hypot(x - o.pts[i][0], y - o.pts[i][1]) / FT, 0)
const text = (x, y, s, cls = '') => '<text x="' + f1(x) + '" y="' + f1(y) + '" class="' + cls + '">' + esc(s) + '</text>'
const feet = n => +(n / FT).toFixed(2)
const ago = d => { const n = Core.between(d, today()); return n === 0 ? 'today' : n === 1 ? 'yesterday' : n > 0 ? n + ' days ago' : pretty(d) }
const watering = () => page === 'Garden' && active() === 'Water', sizing = () => ['Bed', 'Measure'].includes(active())
function sketch(o) {
  const { w, h, k, kind } = o
  if (o.pts) {
    const [color, size] = { Path: ['#dfc79e', 36], Pencil: ['#46593e', 2], Line: ['#528ea4', 6], Measure: ['#9b6049', 2] }[kind]
    return '<polyline class="hit" points="' + o.pts.join(' ') + '" stroke="' + color + '" stroke-width="' + size + '" fill="none" stroke-linecap="round" stroke-linejoin="round" ' + (kind === 'Path' ? 'opacity=".57" filter="url(#rough)"' : kind === 'Measure' ? 'stroke-dasharray="6 3"' : '') + '/>' + (kind === 'Pencil' ? '<polyline points="' + o.pts.join(' ') + '" stroke="transparent" stroke-width="16" fill="none"/>' : '') + (['Line', 'Measure'].includes(kind) ? text(...o.pts.at(-1), distance(o).toFixed(1) + ' ft') : '')
  }
  if (kind === 'Label') return text(0, 0, o.name)
  if (isPlant(o)) return foliage(o)
  if (!isBed(o)) { const art = k === 4 ? 'greenhouse' : k === 5 ? 'roses' : guide(o)?.tree || 'tree'; return '<rect class="hit" x="' + -w / 2 + '" y="' + -h / 2 + '" width="' + w + '" height="' + h + '" fill="transparent"/><image href="art/' + art + '.webp" x="' + -w / 2 + '" y="' + -h / 2 + '" width="' + w + '" height="' + h + '" preserveAspectRatio="none"/>' }
  const last = watering() && Core.lastWater(o, season()), wet = last && Core.between(last, today()) < (doc.settings.waterDays || 3)
  return '<rect class="hit" x="' + -w / 2 + '" y="' + -h / 2 + '" width="' + w + '" height="' + h + '" rx="4" fill="#e6cfaa" stroke="#967552" stroke-width="4"/><rect x="' + (3 - w / 2) + '" y="' + (3 - h / 2) + '" width="' + Math.max(0, w - 6) + '" height="' + Math.max(0, h - 6) + '" fill="' + (wet ? '#a9b7b0' : '#d6b589') + '" stroke="#fff1cf" stroke-width="2"/>'
}
function caption(o) {
  if (o.kind || isPlant(o) && selected !== o.id) return ''
  const y = o.h / 2 + 21, warn = !drag && (isBed(o) ? Core.crowding(o, items()) : 0), last = watering() && !isPlant(o) && Core.lastWater(o, season())
  let s = text(0, y, o.name + (sizing() && isBed(o) ? ' · ' + feet(o.w) + ' × ' + feet(o.h) + ' ft' : ''))
  if (last) s += text(0, y + 18, 'watered ' + ago(last), 'sub'); else if (warn) s += text(0, y + 18, 'too full', 'warn')
  return s
}
const rank = o => o.kind === 'Path' ? 0 : isBed(o) ? 1 : isPlant(o) ? 3 : o.kind ? 4 : 2
const describe = o => o.kind ? (o.name || extras[o.kind] || o.kind) : o.name + (isPlant(o) ? ', ' + o.n + (o.n > 1 ? ' plants' : ' plant') + (by(o.parent) ? ' in ' + by(o.parent).name : '') : isBed(o) ? ', bed ' + feet(o.w) + ' by ' + feet(o.h) + ' feet' : '')
/* Only touches the pieces that changed, so dragging stays smooth in a big garden. */
function drawMap() {
  const list = items().filter(o => !(o.kind === 'Line' && !watering() && active() !== 'Line' && selected !== o.id) && !(o.kind === 'Measure' && active() !== 'Measure' && selected !== o.id)).sort((a, b) => rank(a) - rank(b)), keep = new Set()
  const focused = document.activeElement?.dataset?.id
  let labels = '', at = things.firstChild
  for (const o of list) {
    keep.add(o.id)
    let n = nodes.get(o.id)
    if (!n) { n = { g: svgNode('g') }; n.g.dataset.id = o.id; n.g.setAttribute('tabindex', 0); n.g.setAttribute('role', 'button'); nodes.set(o.id, n) }
    const mark = [o.w, o.h, o.n, o.color, o.name, o.planted ? 1 : 0, o.over ? 1 : 0, o.k, o.kind, o.sprite, o.reference?.id, o.reference?.name, o.pts ? o.pts.length + ':' + o.pts[0] + o.pts.at(-1) : '', isBed(o) && watering() ? Core.lastWater(o, season()) : ''].join('|')
    if (n.mark !== mark) { n.mark = mark; n.g.innerHTML = sketch(o) }
    const move = o.pts ? '' : 'translate(' + f1(o.x) + ' ' + f1(o.y) + ')'; if (n.move !== move) { n.move = move; n.g.setAttribute('transform', move) }
    const say = describe(o); if (n.say !== say) { n.say = say; n.g.setAttribute('aria-label', say) }
    if (n.g === at) at = at.nextSibling; else things.insertBefore(n.g, at)
    const c = caption(o); if (c) labels += '<g transform="' + move + '">' + c + '</g>'
  }
  for (const [id, n] of nodes) if (!keep.has(id)) { n.g.remove(); nodes.delete(id) }
  over.innerHTML = '<g pointer-events="none">' + labels + '</g>' + handles(sel())
  $('#gridRect').style.display = sizing() || isBed(sel()) && tool === 'Move' || drag?.handle ? '' : 'none'
  map.setAttribute('class', active() === 'Move' ? 'move' : ['Water', 'Harvest', 'Erase'].includes(active()) ? '' : 'draw')
  if (focused && document.activeElement?.dataset?.id !== focused) nodes.get(focused)?.g.focus({ preventScroll: true })
}
function handles(o) {
  if (!o || o.kind || active() !== 'Move') return ''
  let s = '<rect x="' + (o.x - o.w / 2) + '" y="' + (o.y - o.h / 2) + '" width="' + o.w + '" height="' + o.h + '" fill="none" stroke="#345a49" stroke-width="2" stroke-dasharray="5 3" pointer-events="none"/>'
  for (const u of [-1, 1]) for (const v of [-1, 1]) { const at = 'cx="' + (o.x + u * o.w / 2) + '" cy="' + (o.y + v * o.h / 2) + '"'; s += '<g data-h="' + u + ',' + v + '" style="cursor:' + (u === v ? 'nwse' : 'nesw') + '-resize;touch-action:none"><circle ' + at + ' r="13" fill="transparent"/><circle ' + at + ' r="7" fill="#fffdf1" stroke="#345a49" stroke-width="2"/></g>' }
  return s
}

/* ---------- the strip above the map ---------- */
const hints = { Move: 'Tap a bed to select it, then tap a planting inside it. Drag to move.', Bed: 'Drag corner to corner to draw a bed, or tap for an 8 × 4 ft one. 1 square = 1 ft.', Path: 'Trace a path.', Water: 'Tap a bed to log watering today. It counts for everything in the bed.', Harvest: 'Tap a planting to record a harvest.', Erase: 'Tap to remove. Removing a bed takes its plants too.', Label: 'Tap to place a label, then type its name.', Pencil: 'Draw freely.', Line: 'Drag to draw a drip line.', Measure: 'Drag to measure in feet.', Tree: 'Tap the page to place it.' }
function inspect() {
  const p = $('#ins'), o = sel(), t = active(); p.replaceChildren(); let tip = hints[t] || ''
  if (tool === 'More') for (const [k, n] of Object.entries(extras)) control(p, n, () => { extra = k; shell() }, extra === k)
  else if (tool === 'Tree') pick(p, 'What to place', [...Plants.all.filter(a => a.tree).map(a => [a.name, a.name + ' tree']), ['Tree', 'Shade tree'], ['Roses', 'Rose bed'], ['Greenhouse', 'Greenhouse']], decor, v => { decor = v })
  else if (tool === 'Plant') {
    if (!crop) { control(p, 'Choose a plant', () => browse(), false, 'save'); tip = 'Pick what to plant first.' } else {
      const b = control(p, crop.name + ' · change', () => browse()); b.insertAdjacentHTML('afterbegin', '<span style="display:inline-block;vertical-align:middle;margin-right:6px">' + Looks.thumb(crop, 26) + '</span>')
      control(p, 'Row', () => { placing = 'Row'; shell() }, placing === 'Row'); control(p, 'One at a time', () => { placing = 'One'; shell() }, placing === 'One')
      if (placing === 'Row') input(p, 'Inches apart', spacing, v => { spacing = v; inspect() }, 'number', 1, 240, 1)
      if (Looks.flowery(crop) || !crop.look) input(p, 'Color', ink, v => { ink = v }, 'color')
      tip = placing === 'Row' ? 'Drag along a row, or tap a bed to fill its width. Spacing sets the count.' : 'Tap to place each plant.'
    }
  } else if (tool === 'Move' && !o) { control(p, '＋ Draw a bed', () => setTool('Bed')); control(p, '＋ Add plants', () => crop ? setTool('Plant') : browse()) }
  else if (tool === 'Move') {
    if (o.pts) p.append(el('b', { textContent: extras[o.kind] || o.kind }))
    else {
      if (by(o.parent)) control(p, '↑ ' + by(o.parent).name, () => { selected = o.parent; render() })
      input(p, '', o.name, v => change(() => { o.name = v }))
    }
    if (!o.kind) {
      if (isPlant(o)) {
        input(p, 'Count', o.n, v => change(() => { o.n = v; if (o.space || v > 1) o.space = Core.lengthIn(o) / v }), 'number', 1, 600, 1)
        if (Looks.flowery(lookOf(o)) || !lookOf(o)) input(p, 'Color', o.color, v => change(() => { o.color = v }), 'color')
        control(p, o.planted ? '✓ Planted ' + pretty(o.planted) : 'Mark planted', () => o.planted ? details(o) : change(() => { o.planted = today() }))
      } else {
        for (const [k, n, max] of [['w', 'Width ft', 50], ['h', 'Depth ft', 24]]) input(p, n, Math.round(o[k] / 5) / 4, v => change(() => reshape(o, o.x, o.y, k === 'w' ? v * FT : o.w, k === 'h' ? v * FT : o.h)), 'number', .25, max, .25)
        if (isBed(o)) control(p, '＋ Add plants', () => crop ? setTool('Plant') : browse())
      }
      if (grows(o)) control(p, 'Growing guide', () => browse(o))
      control(p, isBed(o) ? 'Notes' : 'Dates and notes', () => details(o)); control(p, 'Copy', () => change(() => duplicate(o)))
      const c = Core.crowding(o, items()), r = Core.rotation(doc, year, o)
      tip = isBed(o) ? Core.kids(items(), o).reduce((s, a) => s + a.n, 0) + ' plants · ' + (o.w * o.h / 400).toFixed(1) + ' sq ft' : isPlant(o) ? o.n + (o.n > 1 ? ' plants, about ' + (Core.lengthIn(o) / o.n).toFixed(1).replace('.0', '') + ' in apart' : ' plant') : 'Drag the corners to resize.'
      if (c) tip = c.text + (c.room ? '. This row has room for ' + c.room + '.' : '.')
      else if (r) tip = r.name + ' (' + r.family + ' family) grew in this bed in ' + r.year + '. Moving the family each year helps avoid disease.'
      $('#tip').classList.toggle('warn', !!c)
    } else tip = o.pts ? '' : hints.Move
    control(p, 'Remove', () => erase(o)); control(p, 'Done', () => { selected = null; render() })
  } else p.append(el('span', { textContent: { Water: 'Watering', Harvest: 'Harvesting', Erase: 'Erasing', Bed: 'Drawing a bed', Path: 'Drawing a path' }[tool] }))
  if (tool !== 'Move' || !o) $('#tip').classList.remove('warn')
  $('#tip').textContent = tip
}
function bedCards() {
  const p = $('#beds'); p.replaceChildren(); if (getComputedStyle(p).display === 'none') return
  const list = items().filter(isBed); if (!list.length) return
  p.append(el('h3', { textContent: 'Beds' })); const g = el('div', { className: 'cards' }); p.append(g)
  for (const b of list) {
    const c = el('div', { className: 'card' }), kids = Core.kids(items(), b), warn = Core.crowding(b, items()), last = Core.lastWater(b, season())
    c.append(el('button', { type: 'button', className: 'name', textContent: b.name, onclick: () => { selected = b.id; setTool('Move'); $('#ins').scrollIntoView({ block: 'nearest' }) } }), el('small', { textContent: feet(b.w) + ' × ' + feet(b.h) + ' ft' + (last ? ' · watered ' + ago(last) : '') }), el('span', { textContent: kids.map(o => o.name + ' × ' + o.n).join(', ') || 'Empty' }))
    if (warn) c.append(el('small', { className: 'warn', textContent: warn.text })); g.append(c)
  }
}

/* ---------- touch and mouse ---------- */
function point(e) { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(map.getScreenCTM().inverse()); return [Math.round(p.x), Math.round(p.y)] }
function finish(o, keep) { selected = o?.id; if (!keep) tool = 'Move'; save(); shell() }
map.onpointerdown = e => {
  if (drag || e.button !== 0) return
  const [x, y] = point(e), t = active(), handle = e.target.closest('[data-h]')?.dataset.h
  let o = handle ? sel() : by(e.target.closest('[data-id]')?.dataset.id)
  if (t === 'Move' && !handle && isPlant(o) && by(o.parent)) { const here = sel(); if (!here || here.id !== o.parent && here.parent !== o.parent) o = by(o.parent) }
  if (t === 'Erase') { if (o) erase(o); return }
  if (t === 'Water') { if (o && !o.kind) water(o); return }
  if (t === 'Harvest') { if (o && !o.kind) isBed(o) ? toast('Tap a planting inside the bed.') : harvestLog(o); return }
  if (t === 'Move' && !o) { if (selected) { selected = null; render() } return }
  if (t === 'Label' || t === 'Tree') {
    snapshot(); const k = { Roses: 5, Greenhouse: 4 }[decor] || 3, a = t === 'Label' ? { id: uid(), t: 0, kind: 'Label', x, y, name: 'New note' } : make(k, x, y, 150, k === 5 ? 110 : 150, decor)
    bound(a); items().push(a); finish(a); if (t === 'Label') $('#ins input')?.select(); return
  }
  if (t === 'Plant') {
    if (!crop) return browse()
    if (placing === 'One') { snapshot(); const s = wide(crop), a = addPlant(under(x, y), x, y, s, s, 1, crop); finish(a, true); report(a); return }
  }
  map.setPointerCapture(e.pointerId)
  drag = { x, y, t, o, pid: e.pointerId, handle, b: under(x, y), orig: structuredClone(o), kids: isBed(o) ? structuredClone(inside(o)) : [] }
  if (t === 'Move') return
  snapshot(); drag.changed = true
  if (t === 'Bed') drag.o = addBed(x, y, 160, 80)
  else if (t === 'Plant') { const b = drag.b, w = b?.w || 120; drag.o = addPlant(b, b?.x ?? x, y, w, thick(crop), Core.fits(w, spacing), crop, { space: spacing }) }
  else { drag.o = { id: uid(), t: 0, kind: t, pts: [[x, y]] }; items().push(drag.o) }
}
let frame, lastMove
map.onpointermove = e => { if (!drag || drag.pid !== e.pointerId) return; if (['Path', 'Pencil', 'Line'].includes(drag.t)) return moveTo(e); lastMove = e; frame ??= requestAnimationFrame(() => { frame = null; if (drag) moveTo(lastMove) }) }
function moveTo(e) {
  let [x, y] = point(e); const { o, orig, handle, b, t } = drag, dx = x - drag.x, dy = y - drag.y
  if (!drag.moved && Math.hypot(dx, dy) < 4) return
  drag.moved = true
  if (!drag.changed) { snapshot(); drag.changed = true }
  if (t === 'Bed' || handle) {
    if (orig) { Object.assign(o, structuredClone(orig)); for (const k of drag.kids) Object.assign(by(k.id), structuredClone(k)) }
    const [u, v] = handle ? handle.split(',').map(Number) : [1, 1], ax = handle ? orig.x - u * orig.w / 2 : snap(drag.x), ay = handle ? orig.y - v * orig.h / 2 : snap(drag.y)
    x = clamp(snap(x), 0, WIDTH); y = clamp(snap(y), 0, HEIGHT)
    const w = clamp(Math.abs(x - ax), 5, WIDTH), h = clamp(Math.abs(y - ay), 5, HEIGHT)
    reshape(o, ax + (x < ax ? -1 : 1) * w / 2, ay + (y < ay ? -1 : 1) * h / 2, w, h)
  } else if (t === 'Plant') {
    if (b) { x = clamp(x, b.x - b.w / 2, b.x + b.w / 2); y = clamp(y, b.y - b.h / 2, b.y + b.h / 2) }
    const across = Math.abs(dx) >= Math.abs(dy), len = Math.max(5, Math.abs(across ? x - drag.x : y - drag.y)), th = thick(crop)
    Object.assign(o, across ? { x: (x + drag.x) / 2, y: drag.y, w: len, h: th } : { x: drag.x, y: (y + drag.y) / 2, w: th, h: len }); bound(o); o.n = Core.fits(len, spacing)
  } else if (t === 'Move') {
    if (o.pts) o.pts = orig.pts.map(([u, v]) => [u + dx, v + dy])
    else {
      Object.assign(o, structuredClone(orig)); for (const k of drag.kids) Object.assign(by(k.id), structuredClone(k))
      if (isPlant(o)) { const to = under(orig.x + dx, orig.y + dy); if (to) o.parent = to.id; else delete o.parent }
      if (o.kind) { o.x = orig.x + dx; o.y = orig.y + dy; bound(o) } else reshape(o, orig.x + dx, orig.y + dy, o.w, o.h)
    }
  } else if (t === 'Measure') o.pts[1] = [x, y]
  else if (Math.hypot(x - o.pts.at(-1)[0], y - o.pts.at(-1)[1]) >= 3) o.pts.push([x, y])
  if (t === 'Move' && !handle) selected = o.id
  drawMap()
  if (!o.kind) $('#tip').textContent = feet(o.w) + ' × ' + feet(o.h) + ' ft' + (isPlant(o) ? ' · ' + o.n + (o.n > 1 ? ' plants' : ' plant') : '')
}
map.onpointerup = e => {
  if (!drag || e.pointerId !== drag.pid) return
  if (frame) { cancelAnimationFrame(frame); frame = null; moveTo(lastMove) }
  const { changed, o, t } = drag; drag = null
  if (o.pts && t !== 'Move') { if (o.pts.length === 1) { doc = past.pop(); render() } else save(); return }
  if (changed) { finish(o); if (t === 'Plant') report(o) } else { selected = o.id; render() }
}
map.onpointercancel = () => { if (!drag) return; const c = drag.changed; drag = null; if (c) { doc = past.pop(); render() } }
map.onfocus = null
$('#zoom').onclick = e => { const b = e.target.closest('button'); if (!b) return; zoom = clamp(zoom * (b.ariaLabel === 'Zoom in' ? 1.4 : 1 / 1.4), 1, 4); if (zoom < 1.1) zoom = 1; const v = $('#viewport'), cx = (v.scrollLeft + v.clientWidth / 2) / v.scrollWidth, cy = (v.scrollTop + v.clientHeight / 2) / v.scrollHeight; map.style.setProperty('--z', zoom); v.scrollTo(cx * v.scrollWidth - v.clientWidth / 2, cy * v.scrollHeight - v.clientHeight / 2) }
function report(o) { const c = Core.crowding(o, items()) || by(o.parent) && Core.crowding(by(o.parent), items()), r = Core.rotation(doc, year, o); if (c) toast(c.text, true); else if (r) toast(r.name + ' (same family) grew here in ' + r.year + '. Consider another bed.') }
function locate(o) { selected = o.id; tool = 'Move'; go('Garden'); requestAnimationFrame(() => nodes.get(o.id)?.g.scrollIntoView({ block: 'nearest', inline: 'center' })) }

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

/* ---------- this week ---------- */
function weekPage() {
  const p = $('#page'), now = today(), w = Core.week(doc, year, now), s = doc.settings; p.replaceChildren()
  p.append(el('h2', { textContent: new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }), style: 'margin-top:14px' }))
  if (!s.lastFrost || !s.firstFrost) { const c = el('div', { className: 'card setup' }, el('b', { textContent: 'When does frost end and begin where you garden?' }), el('span', { textContent: 'Those two dates are what planting times are counted from. Without them this page can only show dates you’ve set yourself.' })); const l = el('div', { className: 'line' }); control(l, 'Set frost dates', settingsDialog, false, 'save'); c.append(l); p.append(c) }
  if (w.frost !== undefined) p.append(el('div', { className: 'card late', style: 'margin-top:12px' }, el('b', { textContent: 'Frost season is close' }), el('span', { textContent: 'Your average first frost is ' + pretty(Core.inYear(s.firstFrost, +year)) + '. Watch the forecast, and pick or cover anything tender.' })))
  if (+year < planYear() && !doc.seasons[planYear()] && +Object.keys(doc.seasons).sort().at(-1) + 1 === planYear()) { const c = el('div', { className: 'card setup' }, el('b', { textContent: 'Ready to plan ' + planYear() + '?' }), el('span', { textContent: 'Keep ' + year + ' as it is and start a clean page with your beds and perennials in place.' })); const l = el('div', { className: 'line' }); control(l, 'Start ' + planYear(), newSeason, false, 'save'); c.append(l); p.append(c) }
  p.append(el('h3', { textContent: 'To do now' }))
  if (!w.now.length) p.append(el('p', { textContent: 'Nothing needs doing this week.' + (items().some(isPlant) ? '' : ' Add some plants and they’ll show up here when it’s time.') }))
  const g = el('div', { className: 'cards' }); p.append(g)
  for (const t of w.now) {
    const o = by(t.id), c = el('div', { className: 'card' + (t.late ? ' late' : '') }, el('button', { type: 'button', className: 'name', textContent: t.title, onclick: () => locate(o) }), el('small', { textContent: t.note })), l = el('div', { className: 'line' }); c.append(l); g.append(c)
    const set = (label, fn, said, main) => control(l, label, () => { change(fn); toast(said, true) }, false, main ? 'save' : '')
    if (t.type === 'plant') { set('Planted today', () => { o.planted = now }, o.name + ' marked planted', true); control(l, 'Pick a date', () => details(o)) }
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

/* ---------- calendar and list ---------- */
let dateType = 'sow'
function calendarPage() {
  const p = $('#page'); p.replaceChildren()
  const line = el('div', { className: 'line', style: 'justify-content:center;margin-top:12px' }), list = items().filter(grows); p.append(line)
  control(line, 'Month', () => { listView = false; render() }, !listView); control(line, 'List', () => { listView = true; render() }, listView)
  if (!list.length) { p.append(el('p', { textContent: 'Plants you add will show up here with their dates.' })); control(p.appendChild(el('div', { className: 'line' })), '＋ Add plants', () => browse(), false, 'save'); return }
  if (listView) {
    const t = el('table'), box = el('div', { className: 'scroll' }, t); p.append(box); t.innerHTML = '<thead><tr><th>Plant</th><th>Where</th><th>Count</th><th>Plan to plant</th><th>Planted</th><th>Harvest</th><th></th></tr></thead><tbody></tbody>'
    const body = $('tbody', t), order = [...items().filter(isBed).flatMap(b => list.filter(o => o.parent === b.id)), ...list.filter(o => !by(o.parent))]
    for (const o of order) {
      const r = body.insertRow(); r.classList.toggle('active', selected === o.id); input(r.insertCell(), '', o.name, v => change(() => { o.name = v }))
      const c = Core.crowding(o, items()), cell = r.insertCell(); cell.textContent = by(o.parent)?.name || 'On its own'; if (c) cell.append(el('small', { className: 'warn', style: 'display:block', textContent: c.text }))
      if (isPlant(o)) { const n = input(r.insertCell(), '', o.n, v => change(() => { o.n = v; if (o.space || v > 1) o.space = Core.lengthIn(o) / v }), 'number', 1, 600, 1); n.ariaLabel = 'Count' } else r.insertCell().textContent = '1'
      for (const [k, n] of [['sow', 'Plan to plant'], ['planted', 'Planted'], ['date', 'Harvest']]) input(r.insertCell(), n, o[k], v => change(() => { if (v) o[k] = v; else delete o[k] }), 'date')
      control(r.insertCell(), 'Find', () => locate(o))
    }
    return
  }
  const top = el('div', { className: 'line', style: 'justify-content:center' }), shift = n => { month.setMonth(month.getMonth() + n); render() }; p.append(top)
  control(top, '‹', () => shift(-1)).ariaLabel = 'Previous month'; top.append(el('strong', { textContent: month.toLocaleString('en-US', { month: 'long', year: 'numeric' }) })); control(top, '›', () => shift(1)).ariaLabel = 'Next month'; control(top, 'Today', () => { month = new Date(); month.setDate(1); render() })
  const opts = el('div', { className: 'line', style: 'justify-content:center' }); p.append(opts)
  const who = pick(opts, 'Schedule a planting', [['', 'Set a date for…'], ...list.map(o => [o.id, (by(o.parent)?.name ? by(o.parent).name + ' / ' : '') + o.name + (isPlant(o) ? ' × ' + o.n : '')])], list.some(o => o.id === selected) ? selected : '', v => { selected = v || null; render() }); who.style.width = 'auto'
  pick(opts, 'Which date', [['sow', 'Plan to plant'], ['planted', 'Planted'], ['date', 'Harvest']], dateType, v => { dateType = v }).style.width = 'auto'
  const tip = el('small', { style: 'text-align:center', textContent: 'Choose a planting, then tap a day. Dashed entries are estimates.' }); p.append(tip)
  const grid = el('div', { id: 'days' }); p.append(el('div', { className: 'scroll' }, grid)); grid.innerHTML = 'Sun Mon Tue Wed Thu Fri Sat'.split(' ').map(n => '<b>' + n + '</b>').join('') + '<div></div>'.repeat(month.getDay())
  for (let d = 1, last = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate(); d <= last; d++) {
    const k = Core.key(new Date(month.getFullYear(), month.getMonth(), d)), cell = el('div', { className: 'day' + (k === today() ? ' today' : '') }); grid.append(cell)
    const assign = () => { if (!who.value) { who.focus(); tip.textContent = 'Choose a planting first.'; return } change(() => { by(who.value)[dateType] = k }) }
    control(cell, d, assign).ariaLabel = pretty(k); cell.onclick = e => { if (e.target === cell) assign() }
    const event = (o, label, cls, fn = () => o && locate(o)) => { control(cell, label, fn).className = 'event ' + cls }
    for (const o of list) {
      if (o.planted === k) event(o, 'Planted ' + o.name, ''); else if (o.sow === k && !o.planted) event(o, 'Plant ' + o.name, '')
      if (o.date === k) event(o, 'Harvest ' + o.name, 'pick'); else if (!o.date && !o.over && isPlant(o) && Core.harvestOf(o)?.[0] === k) event(o, o.name + ' ready?', 'est')
    }
    for (const l of season().logs) if (l.date === k) event(null, l.mode === 'Water' ? 'Watered ' + l.name : 'Picked ' + l.qty + ' ' + l.unit + ' ' + l.name, l.mode === 'Water' ? 'water' : 'pick', () => editLog(l))
  }
}

/* ---------- journal ---------- */
let journalMode = 'All'
function journalPage() {
  const p = $('#page'); p.replaceChildren(el('h2', { textContent: year + ' journal', style: 'margin-top:14px' }))
  const { years, rows } = Core.harvests(doc)
  if (rows.length) {
    p.append(el('h3', { textContent: years.length > 1 ? 'Harvest by year' : 'Harvest so far' })); const t = el('table'); t.innerHTML = '<thead><tr><th>Crop</th>' + years.map(y => '<th>' + y + '</th>').join('') + '</tr></thead><tbody>' + rows.map(r => '<tr><td>' + esc(r.name) + '</td>' + years.map(y => '<td>' + (r.by[y] ? +r.by[y].toFixed(2) + ' ' + r.unit : '–') + '</td>').join('') + '</tr>').join('') + '</tbody>'; p.append(el('div', { className: 'scroll' }, t))
  }
  const line = el('div', { className: 'line', style: 'margin-top:16px' }); p.append(line); for (const m of ['All', 'Harvest', 'Water']) control(line, m, () => { journalMode = m; render() }, journalMode === m)
  const logs = season().logs.filter(l => journalMode === 'All' || l.mode === journalMode).sort((a, b) => b.date.localeCompare(a.date))
  if (!logs.length) { p.append(el('p', { textContent: 'Nothing logged yet. Use Water and Harvest on the Garden page.' })); return }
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
function details(o) {
  const dates = !grows(o) ? '' : (isPlant(o) ? '<div class="pair">' + field('Plan to plant', 'sow', o.sow, 'date', '') + field('Planted', 'planted', o.planted, 'date', '') + '</div>' : '') + '<div class="pair">' + field('Expect harvest', 'date', o.date, 'date', '') + (isPlant(o) ? field('Finished', 'over', o.over, 'date', '') : '') + '</div>'
  modal(o.name, field('Name', 'name', o.name, 'text', 'required maxlength="45"') + dates + '<label>Notes<textarea name="notes" rows="4">' + esc(o.notes) + '</textarea></label>', d => { for (const k in d) if (d[k]) o[k] = d[k]; else if (k !== 'name') delete o[k] })
}
function settingsDialog() {
  const s = doc.settings, y = +year, val = v => v ? Core.inYear(v, y) : ''
  modal('Garden settings', '<p>Search for your town or zip code plus “average frost dates”, then enter them here. The year doesn’t matter.</p><div class="pair">' + field('Average last spring frost', 'last', val(s.lastFrost), 'date', '') + field('Average first fall frost', 'first', val(s.firstFrost), 'date', '') + '</div>' + number('Remind me to water after this many days', 'days', s.waterDays || 3, 30), d => { for (const [k, n] of [['lastFrost', 'last'], ['firstFrost', 'first']]) if (d[n]) s[k] = d[n].slice(5); else delete s[k]; s.waterDays = +d.days })
}
function menu() {
  modal('Garden notebook', '<p>The page is 50 × 24 ft.</p>')
  const add = (t, fn) => control(form, t, () => { dlg.close(); fn() })
  add('Frost dates and watering', settingsDialog); add('Sync between devices', syncDialog); add('Type a command', () => promptBar()); add('Add dates to my phone’s calendar', () => { download('julias-garden-' + year + '.ics', Core.calendarFile(doc, year, new Date().toISOString().replace(/[-:]|\.\d+/g, '')), 'text/calendar'); toast('Open the downloaded file to add the dates.') })
  add('Export a backup', exportFile); add('Restore a backup', importFile); add('Print', () => { go('Garden'); print() })
  add('Clear ' + year, () => { if (confirm('Clear everything in ' + year + '? Other years stay. You can undo this before you leave.')) change(() => { season().items = []; season().logs = []; selected = null }) })
}
function syncDialog() {
  if (Sync.on()) {
    const s = Sync.state(); modal('Sync between devices', '<p>' + (s.bad ? '<b class="warn">' + esc(s.why) + '</b>' : 'On. ' + esc(s.text) + '.') + '</p><p>To add another device, open this page there and connect it with the same key.</p>')
    control(form, 'Sync now', () => { dlg.close(); Sync.soon(0) }, false, 'save'); control(form, 'Turn off on this device', () => { dlg.close(); Sync.disconnect() }); return
  }
  modal('Sync between devices', '<p>The garden is kept in a file on GitHub, so any device with the same key shows the same garden. Changes made on two devices are combined.</p><p>1. <a href="https://github.com/settings/tokens/new?scopes=gist&description=Julias%20Garden" target="_blank" rel="noopener noreferrer">Make a sync key on GitHub ↗</a>. Leave only “gist” ticked and copy the key.<br>2. Paste it here, on each device.</p>' + field('Sync key', 'token', '', 'password', 'required autocomplete="off"') + '<small>The key is stored in this browser. The garden file is unlisted, but anyone who has its link could read it.</small><p id="syncNote" role="status"></p><button class="save">Connect</button>')
  form.onsubmit = async e => {
    e.preventDefault(); const note = $('#syncNote'), b = $('button.save', form), token = form.elements.token.value.trim(); b.disabled = true; note.textContent = 'Connecting…'
    const choose = () => new Promise(done => { note.textContent = 'There’s already a shared garden. What should happen to the one on this device?'; const box = el('span'); note.after(box); control(box, 'Use the shared garden', () => done('replace')); control(box, 'Combine both', () => done('merge')); dlg.addEventListener('close', () => done(null), { once: true }) })
    try { if (await Sync.connect(token, choose)) { dlg.close(); toast('Connected. This garden now syncs.') } } catch (err) { note.textContent = /HTTP|fetch|abort|time/i.test(err.message) ? 'Couldn’t reach GitHub. Check the connection and try again.' : err.message }
    b.disabled = false
  }
}
const linkUp = {
  doc: () => doc, status, fresh: () => fresh,
  receive(theirs) { if (busy() || pending) return false; adopt(theirs); return true },
  join(theirs, how) { if (how === 'replace') { if (!fresh) store.set(DAMAGED + ':before-sync', JSON.stringify(doc)); doc = structuredClone(theirs) } else doc = Core.merge(doc, theirs); past = []; future = []; selected = null; lastRaw = store.get(KEY); if (!doc.seasons[year]) year = Object.keys(doc.seasons).sort().at(-1); persist(); render() }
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
  let m = s.match(/^(?:show |open |go to )?(this week|garden|calendar|plants|journal|list)$/i), a
  if (m) { const p = m[1].toLowerCase(); if (p === 'list') listView = true; if (p === 'plants') browse(); else go(p === 'list' ? 'Calendar' : p === 'this week' ? 'This week' : p[0].toUpperCase() + p.slice(1)); return 'Opened ' + p }
  if (m = s.match(/^(add|create|draw|make|resize)(?: a)?\s+(?:bed\s+)?(?:(.*?)\s+to\s+)?(\d+(?:\.\d+)?)\s*(?:ft|feet|')?\s*(?:x|×|by)\s*(\d+(?:\.\d+)?)\s*(?:ft|feet|')?(?:\s*bed)?(?:\s+(?:called |named )?(.+))?$/i)) {
    const w = +m[3] * FT, h = +m[4] * FT
    if (w < 5 || h < 5 || w > WIDTH || h > HEIGHT) throw Error('Use a size between 0.25 × 0.25 and 50 × 24 ft.')
    if (m[1].toLowerCase() === 'resize') { const name = m[2] === 'bed' ? '' : m[2]; a = target(name && !items().some(o => Plants.lower(o.name) === Plants.lower(name)) && items().some(o => Plants.lower(o.name) === 'bed ' + Plants.lower(name)) ? 'Bed ' + name : name, isBed); change(() => reshape(a, a.x, a.y, w, h)) } else {
      let spot; outer: for (let y = h / 2; y <= HEIGHT - h / 2; y += 10) for (let x = w / 2; x <= WIDTH - w / 2; x += 10) if (!items().some(o => !o.kind && Math.abs(o.x - x) < (o.w + w) / 2 + 8 && Math.abs(o.y - y) < (o.h + h) / 2 + 8)) { spot = [x, y]; break outer }
      if (!spot) throw Error('There’s no open space that size. Draw the bed where you want it.')
      change(() => { a = addBed(...spot, w, h, m[5]) })
    }
  } else if (m = s.match(/^water(?: (?:the )?(.+))?$/i)) { a = target(m[1], o => isBed(o) || grows(o)); water(a); return '' }
  else if (m = s.match(/^(?:remove|delete)(?: (?:the )?(.+))?$/i)) { erase(target(m[1])); return '' }
  else if (m = s.match(/^(plant|sow|harvest|pick)(?: (.+?))? on (.+)$/i)) {
    a = target(m[2], grows); let k = m[3].trim(); if (!Core.isDate(k)) { const d = new Date(/\d{4}/.test(k) ? k : k + ', ' + year); if (isNaN(d)) throw Error('Try a date like June 15.'); k = Core.key(d) }
    change(() => { a[/plant|sow/i.test(m[1]) ? 'sow' : 'date'] = k }); selected = a.id; month = Core.day(k); month.setDate(1); listView = false; go('Calendar'); return a.name + ' is on the calendar for ' + pretty(k)
  } else if (m = s.match(/^(?:plant|add|sow) (?:(\d+|an?) )?(rows? of )?(.+?)(?: (?:in|into|to) (?:the )?(.+))?$/i)) {
    const b = target(m[4], isBed), p = Plants.match(m[3]) || { name: m[3] }, given = +m[1] || 0, row = !!m[2], rows = row ? given || 1 : 1, gap = Plants.gapMax(p) || 12
    if (given > 600 || rows > 40) throw Error('Choose up to 600 plants or 40 rows.')
    const there = inside(b).filter(o => !o.over); let th, ys
    for (const t of [thick(p), 26, 14]) {
      const slots = Math.max(rows, Math.floor(b.h / t)); if (th && t > th) continue
      th = Math.min(t, b.h / slots); ys = []
      for (let i = 0; i < slots; i++) { const y = b.y - b.h / 2 + (i + .5) * b.h / slots; if (!there.some(o => Math.abs(o.y - y) < (o.h + th) / 2 - 1)) ys.push(y) }
      if (ys.length >= rows) break
    }
    if (ys.length < rows) throw Error('There’s no open row in ' + b.name + '. Move a planting or draw the row yourself.')
    const n = row || !given ? Core.fits(b.w, gap) : given; ink = Looks.color(p)
    change(() => { for (const y of ys.slice(0, rows)) a = addPlant(b, b.x, y, b.w, th, n, { ...p, name: m[3][0].toUpperCase() + m[3].slice(1) }, { space: row || !given ? gap : b.w * 12 / FT / n }) })
    locate(a); const c = Core.crowding(a, items()) || Core.crowding(b, items()); return c ? c.text : (rows > 1 ? rows + ' rows of ' : '') + n + ' ' + a.name.toLowerCase() + ' in ' + b.name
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
  const o = node ? by(node.dataset.id) : e.target === document.body ? sel() : null
  if (!o) return
  if (['enter', ' '].includes(k) && node) { e.preventDefault(); const t = active(); if (t === 'Water' && !o.kind) water(o); else if (t === 'Harvest' && grows(o)) harvestLog(o); else if (t === 'Erase') erase(o); else { selected = o.id; if (tool !== 'Move') setTool('Move'); else render() } return }
  if (['delete', 'backspace'].includes(k)) { e.preventDefault(); erase(o); return }
  const dir = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k]
  if (dir && !mod) { e.preventDefault(); const s = e.shiftKey ? FT : 5, [dx, dy] = dir.map(n => n * s); selected = o.id; change(() => { if (o.pts) o.pts = o.pts.map(([x, y]) => [x + dx, y + dy]); else if (o.kind) { o.x += dx; o.y += dy; bound(o) } else reshape(o, o.x + dx, o.y + dy, o.w, o.h) }) }
})

/* ---------- plants page ---------- */
const search = $('#findPlant'), cards = $('#cards'), info = $('#plantDetails')
let category = -1, inspected, request, lastQuery = 0
function browse(o, p) { inspected = o && !isBed(o) ? o : null; category = -1; const ref = p || guide(o); search.value = ref ? ref.name : o && !isBed(o) ? o.name : ''; go('Plants'); showCards(ref) }
function showCards(first) {
  request?.abort(); cards.replaceChildren(); info.replaceChildren(); const bar = $('#categories'), q = Plants.lower(search.value); bar.replaceChildren()
  ;['All', ...Plants.categories].forEach((c, i) => { if (i === 5 && !doc.custom.length) return; control(bar, c, () => { category = i - 1; search.value = ''; showCards() }, i === category + 1) })
  const list = Plants.list().filter(p => (category < 0 || p.cat === category) && (!q || Plants.lower(p.name + ' ' + (p.aliases || '')).includes(q) || Plants.match(q) === p)).sort((a, b) => a.name.localeCompare(b.name))
  for (const p of list) card(p, p.name, Plants.inches(p.gap) + ' apart')
  $('#guideNote').textContent = list.length ? list.length + (list.length > 1 ? ' plants' : ' plant') : 'No guide for that yet. Search iNaturalist, or add your own plant with its packet spacing.'
  if (first || list.length) showPlant(first || list[0])
}
function card(p, name, sub) { const b = el('button', { type: 'button', onclick: () => { showPlant(p); if (innerWidth <= 760) info.scrollIntoView({ behavior: 'smooth', block: 'nearest' }) } }); b.innerHTML = Looks.thumb(p) + '<span>' + esc(name) + '<small>' + esc(sub) + '</small></span>'; b.plant = p; cards.append(b) }
function showPlant(p) {
  for (const b of cards.children) b.classList.toggle('sel', b.plant === p)
  info.replaceChildren(); info.scrollTop = 0
  const top = el('div', { className: 'top' }); top.innerHTML = Looks.thumb(p, 74) + '<h2>' + esc(p.name) + '</h2>'; info.append(top)
  const rows = [], s = doc.settings, y = Math.max(+year, new Date().getFullYear()), add = (k, v) => v && rows.push([k, v])
  for (const w of Core.windows(p, s, y)) add(w.label, pretty(w.from) + ' to ' + pretty(w.to))
  if (!s.lastFrost && p.out) add('When', 'Set your frost dates to see this')
  add('Spacing', p.gap && Plants.inches(p.gap)); add('Between rows', p.rows && Plants.inches(p.rows)); add('Ready in', p.days && p.days + ' days'); add('Planting depth', p.depth && p.depth + ' in'); add('Height', p.height && p.height + ' in'); add('Season', p.season); add('Light', p.cat === 1 || p.cat === 2 || p.part ? ['Full sun', 'Sun to part shade', 'Part shade'][p.part || 0] : ''); add('Sprouts in', p.sprout && 'about ' + p.sprout + ' days'); add('Family', p.family && p.family + (p.perennial ? '' : ', move beds each year')); add('Comes back', p.perennial && 'Yes, every year'); add('Botanical name', p.scientific)
  const facts = el('div'); facts.innerHTML = rows.map(([k, v]) => '<div class="fact"><small>' + k + '</small><span>' + esc(v) + '</span></div>').join(''); info.append(facts)
  const act = el('div', { className: 'line', style: 'margin-top:12px' }); info.append(act)
  const use = how => { crop = p; spacing = Plants.gapMax(p) || 12; ink = Looks.color(p); placing = how; selected = null; setTool('Plant'); scrollTo(0, 0) }
  if (p.tree) control(act, 'Place this tree', () => { decor = p.name; selected = null; setTool('Tree') }, false, 'save'); else { control(act, 'Plant a row', () => use('Row'), false, 'save'); control(act, 'Plant one at a time', () => use('One'), false, 'save') }
  if (inspected && items().includes(inspected) && guide(inspected) !== p) { const a = inspected; control(act, 'Use this guide for ' + a.name, () => { change(() => { a.reference = { id: p.id, name: p.name, scientific: p.scientific, taxon: p.taxon, photo: p.photo, credit: p.credit, gap: p.gap, days: p.days }; for (const k in a.reference) if (a.reference[k] === undefined) delete a.reference[k] }); locate(a) }) }
  if (p.custom) { control(act, 'Edit', () => ownPlant(doc.custom.find(c => c.id === p.id))); control(act, 'Delete', () => { change(() => { doc.custom = doc.custom.filter(c => c.id !== p.id) }); showCards(); toast(p.name + ' deleted', true) }) }
  if (!p.gap) info.append(el('small', { textContent: 'There’s no spacing guide for this one. Check its packet and set the spacing before you plant a row.' }))
  if (p.photo && /^https:\/\/(static\.inaturalist\.org|inaturalist-open-data\.s3\.amazonaws\.com)\/photos\//.test(p.photo)) { const i = el('img', { className: 'photo', alt: p.name, referrerPolicy: 'no-referrer', src: p.photo }); i.onerror = () => i.remove(); info.append(i, el('small', { textContent: p.credit || '' })) }
  const link = (t, u) => info.append(el('a', { href: u, textContent: t + ' ↗', target: '_blank', rel: 'noopener noreferrer' }))
  if (Plants.sources[p.src]) link(...Plants.sources[p.src]); if (p.cat === 0 && !p.custom && p.name !== 'Garlic') link(...Plants.sources.timing)
  if (!p.custom && !p.src && p.gap) info.append(el('small', { textContent: 'General garden guidance. Check the packet or plant tag for your variety.' }))
  if (p.taxon) link('iNaturalist', 'https://www.inaturalist.org/taxa/' + Number(p.taxon)); else if (!p.custom) control(act, 'Photos', () => { search.value = p.name; online() })
}
function ownPlant(c) {
  const g = c ? Plants.range(c.gap) : [12], likes = Plants.all.filter(p => p.look).sort((a, b) => a.name.localeCompare(b.name))
  modal(c ? 'Edit ' + c.name : 'My own plant', field('Name', 'name', c?.name ?? search.value, 'text', 'required maxlength="45"') + '<div class="pair">' + number('Inches apart', 'gap', g.at(-1), 400) + field('Days to harvest', 'days', c?.days ? Plants.range(c.days)[0] : '', 'number', 'min="1" max="400"') + '</div><label>Looks and grows most like<select name="like">' + likes.map(p => '<option value="' + p.id + '"' + (p.id === c?.like ? ' selected' : '') + '>' + esc(p.name) + '</option>').join('') + '</select></label><small>Its planting time, plant family and drawing come from that plant.</small><p></p>', d => {
    const l = likes.find(p => p.id === d.like), made = Core.cleanCustom({ id: c?.id || 'my-' + uid(), t: c?.t || 0, name: d.name, gap: String(+d.gap), days: d.days || undefined, like: l.id, family: l.family, perennial: l.perennial, out: l.out, how: l.how, start: l.start, fall: l.fall })
    doc.custom = doc.custom.filter(a => a.id !== made.id).concat(made); Plants.setCustom(doc.custom); drawn.clear(); search.value = made.name; category = -1; setTimeout(() => showCards(doc.custom.find(a => a.id === made.id)))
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

load(); status(); shell()
Sync.begin(linkUp); status()
let wide0 = innerWidth; addEventListener('resize', () => { if (innerWidth !== wide0) { wide0 = innerWidth; if (page === 'Garden' && !drag) bedCards() } })
