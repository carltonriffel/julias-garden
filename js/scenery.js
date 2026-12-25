/* Draws ground, fences, edging and garden structures as light watercolor shapes.
   Everything is worked out from the points plus a seed, so a drawing looks the same every time. 20 units = 1 foot. */
const Scenery = (() => {
const f = n => +n.toFixed(1)
/* Repeatable randomness: the same seed and number always give the same value from 0 to 1. */
function hash(s) { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0 }
function rnd(seed, i) { let t = seed + Math.imul(i + 1, 0x6D2B79F5) | 0; t = Math.imul(t ^ t >>> 15, 1 | t); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 4294967296 }
const length = pts => pts.slice(1).reduce((s, [x, y], i) => s + Math.hypot(x - pts[i][0], y - pts[i][1]), 0)
/* Evenly spaced stops along a line, with the direction at each. */
function walk(pts, step, most = 700) {
  const total = length(pts), n = Math.max(1, Math.min(most, Math.round(total / step))), gap = total / n, out = []; let seg = 0, gone = 0
  for (let i = 0; i <= n; i++) {
    const d = i * gap; let a = pts[seg], b = pts[seg + 1] || a, l = Math.hypot(b[0] - a[0], b[1] - a[1])
    while (seg < pts.length - 2 && d > gone + l) { gone += l; seg++; a = pts[seg]; b = pts[seg + 1]; l = Math.hypot(b[0] - a[0], b[1] - a[1]) }
    const k = l ? Math.min(1, (d - gone) / l) : 0; out.push({ x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, a: Math.atan2(b[1] - a[1], b[0] - a[0]), i })
  }
  return out
}
const line = pts => 'M' + pts.map(p => f(p[0]) + ' ' + f(p[1])).join('L')
const stroke = (d, c, w, o = 1, more = '') => d ? '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + f(w) + '" opacity="' + o + '" stroke-linecap="round" stroke-linejoin="round" ' + more + '/>' : ''
const shift = (pts, dx, dy) => pts.map(([x, y]) => [x + dx, y + dy])

/* ---------- ground ---------- */
const grounds = {
  path: { name: 'Sandy path', color: '#dfc79e', o: .62, size: 36, bits: [['dot', '#c3a470', 1.6, .5], ['dot', '#f3e5c4', 2, .6]] },
  dirt: { name: 'Dirt', color: '#a98762', o: .72, size: 50, bits: [['dot', '#7d5b3b', 2, .55], ['dot', '#c9a883', 2.6, .5]] },
  grass: { name: 'Grass', color: '#a8be78', o: .72, size: 90, bits: [['blade', '#6f9148', 1.3, .75], ['blade', '#8fae5e', 1.5, .8], ['dot', '#c8d79a', 3, .5]] },
  chips: { name: 'Wood chips', color: '#b98e60', o: .72, size: 50, bits: [['chip', '#8f6239', 2.6, .75], ['chip', '#d9b384', 2.8, .85], ['chip', '#a97547', 2.2, .8]] },
  gravel: { name: 'Gravel', color: '#c8c3b6', o: .72, size: 40, bits: [['dot', '#99958b', 3, .7], ['dot', '#e8e4d9', 3.4, .85], ['dot', '#afa392', 2.2, .8]] },
  stones: { name: 'Limestone', size: 80 },
  leaves: { name: 'Fallen leaves', color: '#c29a5c', o: .5, size: 60, bits: [['chip', '#b5622f', 3.6, .7], ['chip', '#d59a3a', 3.8, .75], ['chip', '#8c6a35', 3, .7]] },
  woods: { name: 'Woods', color: '#8fa36c', o: .5, size: 160, bits: [['dot', '#5f7a45', 5, .35], ['blade', '#5c7a40', 1.6, .55]] }
}
function ground(pts, style, size, seed) {
  const g = grounds[style] || grounds.path; seed = hash(seed)
  if (pts.length === 1) pts = [pts[0], [pts[0][0] + .1, pts[0][1]]]
  if (style === 'stones') return flagstone(pts, size, seed)
  const total = Math.max(length(pts), size), half = size / 2
  /* A ragged outline: round blobs scattered along both sides, one path per size. */
  let out = stroke(line(pts), g.color, size, g.o)
  const rim = walk(pts, Math.max(6, size * .16), 260); let a = '', b = ''
  for (const p of rim) for (const side of [-1, 1]) { const k = p.i * 2 + (side + 1) / 2, d = half * (.86 + rnd(seed, k) * .2) * side, d2 = half * (.94 + rnd(seed, k + 9000) * .2) * side; a += 'M' + f(p.x - Math.sin(p.a) * d) + ' ' + f(p.y + Math.cos(p.a) * d) + 'h.1'; if (k % 3) b += 'M' + f(p.x - Math.sin(p.a) * d2) + ' ' + f(p.y + Math.cos(p.a) * d2) + 'h.1' }
  out = stroke(b, g.color, Math.max(3, size * .13), g.o * .75) + stroke(a, g.color, Math.max(4, size * .24), g.o * .55) + out
  g.bits.forEach(([kind, c, w, o], n) => {
    const each = kind === 'dot' ? 420 : 300, count = Math.min(900, Math.ceil(total * size / each)), way = walk(pts, total / count, 900); let d = ''
    for (const p of way) {
      const r = i => rnd(seed, p.i * 4 + i + n * 7919), off = (r(0) - .5) * size * .94, x = p.x - Math.sin(p.a) * off + (r(1) - .5) * 14, y = p.y + Math.cos(p.a) * off + (r(3) - .5) * 14
      if (kind === 'dot') d += 'M' + f(x) + ' ' + f(y) + 'h.1'
      else if (kind === 'chip') { const t = r(2) * Math.PI; d += 'M' + f(x) + ' ' + f(y) + 'l' + f(Math.cos(t) * 5) + ' ' + f(Math.sin(t) * 5) }
      else d += 'M' + f(x) + ' ' + f(y) + 'l' + f(-2 - r(2) * 2) + ' -6m' + f(2 + r(2) * 2) + ' 6l.4 -8m-.4 8l' + f(2 + r(2) * 2) + ' -5.5'
    }
    out += stroke(d, c, w, o)
  })
  if (style === 'woods') {
    const across = Math.max(1, Math.round(size / 75)), trees = []
    for (const p of walk(pts, 62, Math.floor(220 / across))) for (let j = 0; j < across; j++) { const r = i => rnd(seed, p.i * 97 + j * 5 + i + 40000), off = ((j + .5) / across - .5) * size + (r(0) - .5) * 26; trees.push({ x: p.x - Math.sin(p.a) * off + (r(1) - .5) * 26, y: p.y + Math.cos(p.a) * off + (r(3) - .5) * 20, s: 62 + r(2) * 42, flip: r(4) > .5, pine: r(4) * 10 % 1 > .62 }) }
    out += trees.sort((a, b) => a.y - b.y).map(t => t.pine ? pine(t) : '<g transform="translate(' + f(t.x) + ' ' + f(t.y) + ') scale(' + (t.flip ? -1 : 1) + ' 1)"><image href="art/tree.webp" x="' + f(-t.s / 2) + '" y="' + f(-t.s * .82) + '" width="' + f(t.s) + '" height="' + f(t.s) + '"/></g>').join('')
  }
  return out
}
const lime = ['#ddd5c1', '#d2cab7', '#e5dcc7', '#c8c1af', '#d9ccae', '#cfc9bd']
/* One slab: chipped edges, a lit top edge, and the bedding lines and pits limestone has. `r` gives repeatable randomness. */
function slab(poly, r) {
  const out = [], cx = poly.reduce((s, p) => s + p[0], 0) / poly.length, cy = poly.reduce((s, p) => s + p[1], 0) / poly.length
  poly.forEach(([x, y], i) => { const [u, v] = poly[(i + 1) % poly.length], l = Math.hypot(u - x, v - y), cut = Math.min(.3, 2.6 / (l || 1)); if (l < 1) return; const chip = (r(i + 20) - .5) * Math.min(2.6, l * .12), k = .35 + r(i + 40) * .3; out.push([x + (u - x) * cut, y + (v - y) * cut]); if (l > 9) out.push([x + (u - x) * k - (v - y) / l * chip, y + (v - y) * k + (u - x) / l * chip]); out.push([u - (u - x) * cut, v - (v - y) * cut]) })
  if (out.length < 3) return ''
  const d = line(out) + 'Z', w = Math.max(...out.map(p => p[0])) - Math.min(...out.map(p => p[0])), h = Math.max(...out.map(p => p[1])) - Math.min(...out.map(p => p[1])), at = (a, b) => f(cx + a * w) + ' ' + f(cy + b * h), t = r(3) - .5
  let v = '<path d="' + d + '" transform="translate(.7 1.5)" fill="#6d654f" opacity=".4"/><path d="' + d + '" fill="' + lime[Math.floor(r(1) * lime.length)] + '" stroke="#938b77" stroke-width=".9" stroke-linejoin="round"/>'
  v += '<path d="M' + at(-.3, -.24 + t * .12) + 'L' + at(-.05, -.29) + 'L' + at(.24, -.22 - t * .12) + '" stroke="#f6f0e0" stroke-width="1.1" fill="none" opacity=".55" stroke-linecap="round" stroke-linejoin="round"/>'
  if (r(4) > .35) v += '<path d="M' + at(-.32, .06 + t * .2) + 'L' + at(-.08, .1 + t * .1) + 'L' + at(.24, .04 - t * .2) + '" stroke="#a69d86" stroke-width=".7" fill="none" opacity=".75" stroke-linecap="round"/>'
  if (r(5) > .6) v += '<path d="M' + at(-.1, .24) + 'L' + at(.22, .2) + '" stroke="#b3a88d" stroke-width=".8" fill="none" opacity=".7" stroke-linecap="round"/>'
  return v + '<path d="M' + at(-.18 + t * .2, .2) + 'h.1M' + at(.12, -.05 + t * .2) + 'h.1M' + at(.25 * t, .28) + 'h.1" stroke="#8f8671" stroke-width="1.3" stroke-linecap="round" opacity=".55"/>'
}
/* Broken slabs fitted together. Each stone is the patch of ground nearest to its own middle, pulled in a little for the joint. */
function flagstone(pts, size, seed) {
  const [ox, oy] = pts[0], half = size / 2, total = length(pts); let cw = Math.max(17, Math.min(38, size * .52)); cw = Math.max(cw, Math.sqrt((total + size) * size / 600 / .74)); const ch = cw * .74
  const mid = (i, j) => { const n = Math.imul(i, 7349) ^ Math.imul(j, 9151); return [ox + (i + (j & 1) * .5 + (rnd(seed, n) - .5) * .72) * cw, oy + (j + (rnd(seed, n + 77) - .5) * .72) * ch] }
  const cells = new Map(), reach = Math.max(half - cw * .22, cw * .42)
  for (const p of walk(pts, ch * .6, 1500)) for (let j = Math.floor((p.y - oy - reach) / ch) - 1; j <= (p.y - oy + reach) / ch + 1; j++) for (let i = Math.floor((p.x - ox - reach) / cw) - 1; i <= (p.x - ox + reach) / cw + 1; i++) { const k = i + ',' + j; if (cells.has(k)) continue; const m = mid(i, j); if (Math.hypot(m[0] - p.x, m[1] - p.y) <= reach) cells.set(k, [i, j, m]) }
  let bed = '', out = ''; const tufts = stroke(walk(pts, 16, 400).map(p => { const o = (rnd(seed, p.i + 60000) - .5) * size * .8; return 'M' + f(p.x - Math.sin(p.a) * o) + ' ' + f(p.y + Math.cos(p.a) * o) + 'l-2-4m2 4l1-5' }).join(''), '#7f9a58', 1.2, .8)
  for (const [i, j, [x, y]] of [...cells.values()].sort((a, b) => a[1] - b[1] || a[0] - b[0])) {
    let poly = [[x - cw, y - cw], [x + cw, y - cw], [x + cw, y + cw], [x - cw, y + cw]]
    for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) {
      if (!a && !b) continue
      const [u, v] = mid(i + a, j + b), l = Math.hypot(u - x, v - y) || 1, nx = (u - x) / l, ny = (v - y) / l, edge = l / 2 - 1.3, side = p => (p[0] - x) * nx + (p[1] - y) * ny - edge, next = []
      poly.forEach((p, n) => { const q = poly[(n + 1) % poly.length], s = side(p), e = side(q); if (s <= 0) next.push(p); if (s * e < 0) { const k = s / (s - e); next.push([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]) } }); poly = next; if (poly.length < 3) break
    }
    /* Loose stones on the rim have nothing to fit against, so they are trimmed to a natural size. */
    if (poly.length > 2) { const most = cw * .68; poly = poly.map(([a, b]) => { const l = Math.hypot(a - x, b - y), k = l > most ? most / l : 1; return [x + (a - x) * k, y + (b - y) * k] }); const n = Math.imul(i, 7349) ^ Math.imul(j, 9151); bed += line(poly) + 'Z'; out += slab(poly, q => rnd(seed, n + 1000 + q * 13)) }
  }
  /* The sand they sit in only shows between and just around them. */
  return stroke(line(pts), 'transparent', size) + '<path d="' + bed + '" fill="#b9ac8a" stroke="#b9ac8a" stroke-width="7" stroke-linejoin="round" opacity=".5"/>' + tufts + out
}
function pine({ x, y, s }) {
  let v = '<ellipse rx="' + f(s * .24) + '" ry="' + f(s * .07) + '" cy="1" fill="#4d5a2c" opacity=".25"/><path d="M0 0V-10" stroke="#75563a" stroke-width="5"/>'
  for (let i = 0; i < 5; i++) { const w = s * (.31 - i * .055), b = -6 - i * s * .17; v += '<path d="M0 ' + f(b - s * .32) + 'L' + f(w) + ' ' + f(b) + 'L' + f(w * .55) + ' ' + f(b - 2) + 'L' + f(w * .3) + ' ' + f(b + 2.5) + 'L0 ' + f(b - 1) + 'L' + f(-w * .35) + ' ' + f(b + 2.5) + 'L' + f(-w * .6) + ' ' + f(b - 2) + 'L' + f(-w) + ' ' + f(b) + 'Z" fill="' + ['#486b4a', '#53794f', '#5f8757', '#6b9360', '#7ba06c'][i] + '" opacity=".95"/>' }
  return '<g transform="translate(' + f(x) + ' ' + f(y) + ')">' + v + '</g>'
}

/* ---------- fences: drawn standing up, like the greenhouse and trees ---------- */
const fences = { hedge: 'Living hedge', sticks: 'Rustic sticks', woven: 'Woven branches', rail: 'Split rail', picket: 'Picket', wire: 'Wire and posts' }
function fence(pts, style, seed) {
  seed = hash(seed); const base = line(pts), hit = stroke(base, 'transparent', 24) + stroke(line(shift(pts, 0, 2)), '#4d4a2c', 5, .16), r = i => rnd(seed, i)
  const posts = (step, h, w, c, dark) => walk(pts, step, 400).map(p => { const t = h * (.94 + r(p.i) * .12); return '<path d="M' + f(p.x) + ' ' + f(p.y + 1) + 'V' + f(p.y - t) + '" stroke="' + dark + '" stroke-width="' + (w + 1.2) + '" stroke-linecap="round"/><path d="M' + f(p.x - .4) + ' ' + f(p.y) + 'V' + f(p.y - t) + '" stroke="' + c + '" stroke-width="' + w + '" stroke-linecap="round"/>' }).join('')
  if (style === 'hedge') {
    const layer = (dy, c, w, k) => stroke(walk(pts, 7, 500).map(p => 'M' + f(p.x + (r(p.i + k) - .5) * 7) + ' ' + f(p.y + dy + (r(p.i + k + 500) - .5) * 6) + 'h.1').join(''), c, w)
    return hit + stroke(line(shift(pts, 0, -7)), '#5b7d45', 17) + layer(-2, '#4b6b3a', 9, 0) + layer(-10, '#688b4c', 9, 1000) + layer(-15, '#83a45f', 7, 2000) + layer(-9, '#9cba74', 3, 3000) + layer(-14, '#b4cc8b', 2.4, 4000)
  }
  if (style === 'sticks') {
    let d = '', e = ''; for (const p of walk(pts, 6.5, 700)) { const s = 'M' + f(p.x) + ' ' + f(p.y + 1) + 'L' + f(p.x + (r(p.i) - .5) * 5) + ' ' + f(p.y - 17 - r(p.i + 900) * 11); if (p.i % 2) d += s; else e += s }
    return hit + stroke(d + e, '#5e452d', 3.8) + stroke(d, '#9b7650', 2.4) + stroke(e, '#b8936a', 2.4) + [-7, -16].map(y => stroke(line(shift(pts, 0, y)), '#6b4e33', 2.6) + stroke(line(shift(pts, 0, y - .4)), '#c3a27a', 1.3)).join('')
  }
  if (style === 'woven') {
    let v = ''; const way = walk(pts, 5, 900)
    ;[-3, -6.5, -10, -13.5, -17].forEach((y, n) => { const d = 'M' + way.map((p, i) => f(p.x) + ' ' + f(p.y + y + Math.sin((i / 4 + n) * Math.PI) * 1.5)).join('L'); v += stroke(d, '#5e452d', 3.6) + stroke(d, ['#a57f56', '#bb9468', '#94704a'][n % 3], 2.2) })
    return hit + v + posts(20, 23, 2.4, '#8a6642', '#543c27')
  }
  if (style === 'picket') {
    const way = walk(pts, 7, 700); let d = ''; for (const p of way) d += 'M' + f(p.x - 2.2) + ' ' + f(p.y + 1) + 'v-17l2.2-4l2.2 4v17z'
    return hit + [-5, -13].map(y => stroke(line(shift(pts, 0, y)), '#8f8b7b', 3.6) + stroke(line(shift(pts, 0, y)), '#f4f0e2', 2.4)).join('') + '<path d="' + d + '" fill="#fffdf5" stroke="#8f8b7b" stroke-width=".9"/>'
  }
  if (style === 'wire') return hit + [-5, -11, -17, -23].map(y => stroke(line(shift(pts, 0, y)), '#7d857f', .9, .85)).join('') + stroke(walk(pts, 12, 500).map(p => 'M' + f(p.x) + ' ' + f(p.y - 5) + 'v-18').join(''), '#7d857f', .7, .6) + posts(80, 28, 3, '#a08763', '#5d4a33')
  return hit + [-7, -15].map((y, n) => stroke(line(shift(pts, 0, y)), '#5e452d', 5) + stroke(line(shift(pts, 0, y - .5)), n ? '#b08a60' : '#a07a52', 3.4) + stroke(line(shift(pts, 0, y - 1.4)), '#d2b48c', .8, .7)).join('') + posts(80, 22, 5, '#94704a', '#543c27')
}

/* ---------- edging: low, seen from above ---------- */
const edgings = { board: 'Boards', stone: 'Limestone', brick: 'Brick', logs: 'Log rounds', woven: 'Woven', metal: 'Steel' }
function edging(pts, style, seed, closed) {
  if (closed) pts = [...pts, pts[0]]
  seed = hash(seed); const hit = stroke(line(pts), 'transparent', 16), r = i => rnd(seed, i)
  if (style === 'stone') return hit + walk(pts, 17, 600).slice(closed ? 1 : 0).map(p => {
    const q = k => r(p.i * 61 + k), c = Math.cos(p.a), n = Math.sin(p.a), L = 7.6 + q(50) * 1.6, D = 4.4 + q(51) * 2
    return slab([[-.95, -.8], [.1, -1], [.9, -.85], [1.02, .3], [.75, .95], [-.8, .9], [-1.05, .1]].map(([a, b], k) => { const u = a * L * (.9 + q(k) * .2), v = b * D * (.85 + q(k + 9) * .3); return [p.x + u * c - v * n, p.y + u * n + v * c] }), k => q(k + 100))
  }).join('')
  if (style === 'brick') return hit + walk(pts, 11.5, 600).slice(1).map(p => '<rect transform="translate(' + f(p.x) + ' ' + f(p.y) + ') rotate(' + f(p.a * 57.3) + ')" x="-10.9" y="-3.6" width="10.3" height="7.2" rx="1" fill="' + ['#b5644a', '#a8573f', '#c2765a'][Math.floor(r(p.i) * 3)] + '" stroke="#743b2b" stroke-width=".8"/>').join('')
  if (style === 'logs') return hit + walk(pts, 8.5, 700).slice(closed ? 1 : 0).map(p => '<g transform="translate(' + f(p.x) + ' ' + f(p.y) + ')"><circle r="' + f(3.9 + r(p.i) * .7) + '" fill="#d3ad7c" stroke="#6b4b2f" stroke-width="1.5"/><circle r="1.6" fill="none" stroke="#a37d52" stroke-width=".7"/></g>').join('')
  if (style === 'woven') { const way = walk(pts, 4, 900), w = s => 'M' + way.map((p, i) => { const d = Math.sin(i / 2 * Math.PI + s) * 2.4; return f(p.x - Math.sin(p.a) * d) + ' ' + f(p.y + Math.cos(p.a) * d) }).join('L'); return hit + stroke(w(0), '#5e452d', 4) + stroke(w(0), '#a57f56', 2.4) + stroke(w(Math.PI), '#5e452d', 3.6) + stroke(w(Math.PI), '#c39d70', 2.2) + walk(pts, 20, 400).map(p => '<circle cx="' + f(p.x) + '" cy="' + f(p.y) + '" r="2.4" fill="#7a5838"/>').join('') }
  if (style === 'metal') return hit + stroke(line(pts), '#5b5f5c', 3.4) + stroke(line(pts), '#a9b0ab', 1.2)
  return hit + stroke(line(pts), '#7a5b3c', 7) + stroke(line(pts), '#a98460', 5) + stroke(line(pts), '#cfae86', 1.2, .8)
}

/* ---------- structures, drawn in a 100 x 100 box ---------- */
const structures = {
  teepee: { name: 'Stick teepee', w: 60, h: 80 }, arch: { name: 'Garden arch', w: 80, h: 90 }, trellis: { name: 'Trellis', w: 80, h: 70 }, cage: { name: 'Bean poles', w: 100, h: 60 },
  bench: { name: 'Bench', w: 80, h: 45 }, barrel: { name: 'Rain barrel', w: 40, h: 50 }, compost: { name: 'Compost bin', w: 60, h: 55 }, bath: { name: 'Bird bath', w: 40, h: 50 }, pond: { name: 'Pond', w: 120, h: 80 }
}
const pole = (x1, y1, x2, y2, w = 4) => '<path d="M' + x1 + ' ' + y1 + 'L' + x2 + ' ' + y2 + '" stroke="#5e452d" stroke-width="' + (w + 1.6) + '" stroke-linecap="round"/><path d="M' + x1 + ' ' + y1 + 'L' + x2 + ' ' + y2 + '" stroke="#b28b60" stroke-width="' + w + '" stroke-linecap="round"/>'
const vine = (d, seed) => '<path d="' + d + '" fill="none" stroke="#5f8443" stroke-width="1.6"/>'
const leaves = list => list.map(([x, y, s = 1], i) => '<path transform="translate(' + x + ' ' + y + ') rotate(' + i * 67 % 360 + ') scale(' + s + ')" d="M0 0Q-5-5 0-11Q5-5 0 0Z" fill="' + ['#7fa457', '#648b45', '#93b56a'][i % 3] + '" stroke="#4b6b3a" stroke-width=".5"/>').join('')
const ground_ = (rx, ry, cy = 45) => '<ellipse cy="' + cy + '" rx="' + rx + '" ry="' + ry + '" fill="#4d5a2c" opacity=".2"/>'
const art = {
  teepee: () => ground_(44, 7, 43) + pole(-20, 36, 5, -44, 3) + pole(22, 36, -6, -45, 3) + pole(-42, 44, 8, -46) + pole(42, 44, -8, -46) + pole(-3, 47, 1, -48) + [[-31, 27, 31, 27, 7], [-22, 8, 22, 8, 5], [-13, -10, 13, -10, 3]].map(([a, b, c, d, q]) => '<path d="M' + a + ' ' + b + 'Q0 ' + (b + q * 2) + ' ' + c + ' ' + d + '" fill="none" stroke="#8a6a45" stroke-width="1.6"/>').join('') + '<path d="M-6-31Q0-26 6-31M-6-34Q0-29 6-34M-5-37Q0-33 5-37" stroke="#e2cfa4" stroke-width="2.2" fill="none"/>' + vine('M-40 42Q-22 34-26 18Q-10 14-14-2Q-2-8-5-22') + vine('M38 42Q20 26 25 10Q10 4 11-12') + leaves([[-36, 38], [-28, 28], [-25, 16, .9], [-15, 13], [-13, 0, .9], [-6, -10, .8], [34, 38], [25, 26], [24, 12, .9], [14, 6], [11, -8, .8], [-5, -22, .7]]),
  arch: () => ground_(46, 5, 47) + pole(-40, 47, -40, -10, 5) + pole(40, 47, 40, -10, 5) + '<path d="M-40-10Q-38-46 0-46T40-10" fill="none" stroke="#5e452d" stroke-width="7"/><path d="M-40-10Q-38-46 0-46T40-10" fill="none" stroke="#b28b60" stroke-width="5"/><path d="M-30 47V-8Q-28-35 0-35T30-8V47" fill="none" stroke="#8a6642" stroke-width="3"/>' + [34, 20, 6, -8].map(y => pole(-40, y, -30, y, 1.6) + pole(30, y, 40, y, 1.6)).join('') + vine('M-38 45Q-46 20-36 0Q-40-26-14-42Q8-48 24-34') + leaves([[-40, 40], [-42, 28], [-37, 14], [-41, 2], [-35, -12], [-31, -24], [-20, -36], [-8, -43], [6, -44], [18, -38], [28, -30], [38, 38], [37, 26, .9]]) + '<g fill="#e59aa6" stroke="#b85c70" stroke-width=".8"><circle cx="-38" cy="20" r="4"/><circle cx="-34" cy="-18" r="4.4"/><circle cx="-14" cy="-40" r="4.6"/><circle cx="12" cy="-42" r="4"/><circle cx="26" cy="-32" r="3.6"/></g>',
  cage: () => ground_(48, 5, 45) + [-40, -20, 0, 20, 40].map(x => pole(x - 6, 45, x + 4, -40, 2.6) + pole(x + 6, 47, x - 4, -41, 2.6)).join('') + pole(-48, -33, 48, -33, 3) + leaves([-40, -20, 0, 20, 40].flatMap((x, i) => [[x - 4, 34], [x + 4, 22], [x - 2, 8], [x + 2, -6, .9], [x, -20, .8]])),
  bench: () => ground_(46, 6, 42) + '<g stroke="#6b4e33" stroke-width="2" fill="#c09a6c"><path d="M-40 40V0h7V40zM33 40V0h7V40z"/><path d="M-44-36h88v11h-88zM-44-20h88v11h-88z"/><path d="M-46 4h92v9h-92zM-46 15h92v8h-92z" fill="#d0ac7d"/><path d="M-41-38h6v44h-6zM35-38h6v44h-6z"/></g>',
  barrel: () => ground_(36, 7, 44) + '<path d="M-30-36Q-40 4-29 42H29Q40 4 30-36Z" fill="#a87c51" stroke="#5e452d" stroke-width="2.4"/><path d="M-16-36Q-20 4-15 42M0-36V42M16-36Q20 4 15 42" stroke="#7d5937" stroke-width="1.6" fill="none"/><path d="M-34-16Q0-10 34-16M-34 22Q0 28 34 22" stroke="#6d716d" stroke-width="4.5" fill="none"/><ellipse cy="-36" rx="30" ry="9" fill="#8fb0b8" stroke="#5e452d" stroke-width="2.6"/><path d="M-14-38Q0-42 13-37" stroke="#e4f0f0" stroke-width="2" fill="none"/>',
  compost: () => ground_(47, 6, 44) + '<path d="M-40-22Q-20-42 2-32Q22-44 40-22V38H-40Z" fill="#6f5138"/><g>' + leaves([[-24, -24], [-6, -28], [14, -28], [28, -20], [4, -20]]) + '</g>' + [-14, 2, 18, 34].map(y => '<rect x="-44" y="' + (y - 6) + '" width="88" height="10" rx="2" fill="#bd9466" stroke="#6b4e33" stroke-width="1.6"/>').join('') + pole(-42, 44, -42, -26, 6) + pole(42, 44, 42, -26, 6),
  bath: () => ground_(28, 6, 45) + '<path d="M-20 45Q-7 40-7 24V-12H7V24Q7 40 20 45Z" fill="#c9c4b5" stroke="#7f7a6c" stroke-width="2"/><path d="M-42-26Q-32-4 0-4T42-26Z" fill="#d6d1c3" stroke="#7f7a6c" stroke-width="2"/><ellipse cy="-27" rx="42" ry="11" fill="#d6d1c3" stroke="#7f7a6c" stroke-width="2"/><ellipse cy="-27" rx="34" ry="7.5" fill="#9cc0c9"/><path d="M-16-29Q0-33 16-28" stroke="#eaf5f5" stroke-width="2" fill="none"/>',
  pond: () => '<path d="M-46 4Q-48-34-14-42Q20-50 38-30Q54-6 38 24Q18 48-14 42Q-44 34-46 4Z" fill="#b9b3a2" stroke="#7b7668" stroke-width="2.5" stroke-dasharray="7 3"/><path d="M-39 3Q-40-28-12-35Q18-42 33-25Q46-5 33 18Q16 40-12 35Q-37 28-39 3Z" fill="#8db5bf"/><path d="M-24-12Q-8-20 10-14M-10 18Q8 12 24 16" stroke="#dceff0" stroke-width="2" fill="none"/><g fill="#7fa457" stroke="#4b6b3a" stroke-width=".8"><path d="M-14 6m-8 0a8 6 0 1 0 8-6l0 6z"/><path d="M14-4m-7 0a7 5 0 1 0 7-5l0 5z"/></g><circle cx="-15" cy="4" r="3" fill="#efb1bf"/>'
}
function lattice() { let d = ''; for (let i = -84; i <= 84; i += 14) { for (const s of [1, -1]) { const x1 = Math.max(-42, i - 39), x2 = Math.min(42, i + 39); if (x2 > x1) d += 'M' + x1 + ' ' + s * (x1 - i) + 'L' + x2 + ' ' + s * (x2 - i) } } return '<g transform="translate(0 -3)"><path d="' + d + '" stroke="#6b4e33" stroke-width="3.2"/><path d="' + d + '" stroke="#c09a6c" stroke-width="2"/></g>' }
art.trellis = () => ground_(46, 5, 47) + lattice() + pole(-42, 47, -42, -44, 5) + pole(42, 47, 42, -44, 5) + pole(-42, -42, 42, -42, 4) + pole(-42, 36, 42, 36, 3) + vine('M-30 46Q-34 20-20 6Q-24-14-6-26') + leaves([[-30, 38], [-31, 24], [-22, 12], [-22, 0, .9], [-18, -12], [-8, -24, .9]])
const structure = (style, w, h) => '<g transform="scale(' + w / 100 + ' ' + h / 100 + ')">' + (art[style] || art.teepee)() + '</g>'

/* Small pictures for the chooser. */
function thumb(kind, style, w = 96, h = 54) {
  const pts = [[8, 36], [w - 8, 36]], wave = [[16, 34], [36, 24], [60, 32], [w - 16, 22]]
  const body = kind === 'Path' ? style === 'woods' ? '<g transform="scale(.5)">' + ground([[40, 74], [152, 74]], style, 60, 'w') + '</g>' : ground(wave, style, style === 'stones' ? 36 : 28, 'thumb') : kind === 'Fence' ? fence(pts, style, 'thumb') : kind === 'Edging' ? edging([[8, 27], [w - 8, 27]], style, 'thumb') : '<g transform="translate(' + w / 2 + ' ' + h / 2 + ')">' + structure(style, ...(s => { const k = Math.min(50 / s.h, 80 / s.w); return [s.w * k, s.h * k] })(structures[style])) + '</g>'
  return '<svg aria-hidden="true" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '">' + body + '</svg>'
}
return { grounds, fences, edgings, structures, ground, fence, edging, structure, thumb, length }
})()
if (typeof module !== 'undefined') module.exports = Scenery
