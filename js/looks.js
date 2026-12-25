/* Draws each plant from above as a small watercolor symbol, about 10 units in radius.
   Petals use currentColor so she can pick her own flower colors. */
const Looks = (() => {
const f = n => +n.toFixed(2)
const spin = (n, fn, off = 0) => Array.from({ length: n }, (_, i) => fn(off + 360 * i / n, i)).join('')
const leaf = (deg, from, len, w, fill, o = .9, extra = '') =>
  `<path transform="rotate(${f(deg)})" d="M0 ${-from}Q${f(-w)} ${f(-from - len * .55)} 0 ${f(-from - len)}Q${f(w)} ${f(-from - len * .55)} 0 ${-from}" fill="${fill}" opacity="${o}" ${extra}/>`
const line = (deg, a, b, c, w, o = .8) => `<path transform="rotate(${f(deg)})" d="M0 ${-a}V${f(-b)}" stroke="${c}" stroke-width="${w}" opacity="${o}" stroke-linecap="round"/>`
const at = (deg, r) => [f(Math.sin(deg * Math.PI / 180) * r), f(-Math.cos(deg * Math.PI / 180) * r)]
const dot = (deg, r, s, c, o = 1, extra = '') => { const [x, y] = at(deg, r); return `<circle cx="${x}" cy="${y}" r="${s}" fill="${c}" opacity="${o}" ${extra}/>` }
const edge = 'stroke="#33482a" stroke-width=".28" stroke-opacity=".55"'
const shade = '<circle r="8.6" fill="#4d5a2c" opacity=".2"/>'
const green = '#6d9047', deep = '#4c733a'
const draw = {
  rosette({ a, b, rib = '#dbe7b6', n = 8, ruffle, thin, core }) {
    const w = thin ? 2 : ruffle ? 5.4 : 4.4
    const frill = ruffle ? 'stroke="' + b + '" stroke-width="1" stroke-dasharray="1.2 .7"' : edge
    return shade + spin(n, d => leaf(d, .5, 9.3, w, a, .92, frill) + line(d, 1, 8, rib, .55)) +
      spin(Math.max(4, n - 2), d => leaf(d, 0, 6, w * .8, b, .92, frill) + line(d, .6, 4.6, rib, .4), 24) +
      (core ? `<circle r="2.3" fill="${core}" ${edge}/><circle cx="-.6" cy="-.6" r=".7" fill="#fff" opacity=".45"/>` : `<circle r="1.5" fill="${b}"/>`)
  },
  head({ a, head, bumpy, sprouts }) {
    return shade + spin(8, d => leaf(d, 1, 9, 5, a, .92, edge) + line(d, 2, 8.6, '#e3ecd2', .5)) + (sprouts ? spin(7, d => dot(d, 4.4, 1.5, head, 1, edge), 20) + `<circle r="2.6" fill="${a}" ${edge}/>` :
      `<circle r="4.7" fill="${head}" ${edge}/>` + (bumpy ? spin(8, d => dot(d, 3.3, 1.5, head, 1, edge)) + spin(4, d => dot(d, 1.3, 1.3, head, 1, edge)) :
        '<path d="M-3.8 1.5Q-1-3.5 3.8-1.7M-2.6 3.2Q0 0 3.9 1.6M-1-4.3Q-.6-1 1.7 4" fill="none" stroke="#7a9d70" stroke-width=".5"/>'))
  },
  feather({ a, core, umbel, n = 7, plain }) {
    return shade + spin(n, (d, i) => {
      const s = i % 2 ? 8.2 : 9.6; let v = line(d, 0, s, a, .75, 1)
      for (let y = 2.2; y < s; y += 1.35) { const w = plain ? 1.5 : 2.4 * (1 - y / (s + 3)); v += `<path transform="rotate(${f(d)})" d="M${f(-w)} ${f(-y - w * .8)}L0 ${f(-y)}L${f(w)} ${f(-y - w * .8)}" fill="none" stroke="${a}" stroke-width=".7" opacity=".85"/>` }
      return v
    }) + (core ? `<circle r="1.9" fill="${core}" ${edge}/>` : '') + (umbel ? spin(3, d => { const [x, y] = at(d, 4.6); return `<g transform="translate(${x} ${y})">` + spin(6, e => dot(e, 1.4, .65, umbel)) + '</g>' }, 30) : '')
  },
  strap({ a, n, w, core, ear, tip, bulb }) {
    return shade + spin(n, (d, i) => leaf(d + (i % 2) * 7, .5, i % 2 ? 7.8 : 9.8, w, a, .93, edge) + line(d + (i % 2) * 7, 1, 7, '#e6edc6', .3)) +
      (core ? `<circle r="${bulb ? 3.5 : 1.8}" fill="${core}" ${edge}/>` : '') +
      (ear ? spin(2, d => `<g transform="rotate(${d}) translate(2.4 -2.4) rotate(35)"><ellipse rx="1.5" ry="3" fill="${ear}" ${edge}/><path d="M0-2.6V2.6M-.8-2V2M.8-2V2" stroke="#c4932b" stroke-width=".25"/></g>`) : '') +
      (tip ? spin(4, d => dot(d, 5.6, 1.7, tip, .95, edge) + dot(d, 5.6, .8, '#f3dff3', .7), 15) : '')
  },
  bush({ fruit, size = 2, n = 5, long, trio, lobed, big, pale, eye, seeds }) {
    const a = pale ? '#86ab63' : green
    let v = shade + spin(9, (d, i) => trio ? leaf(d - 17, 3, 5.6, 2.6, a, .9, edge) + leaf(d + 17, 3, 5.6, 2.6, deep, .75) : leaf(d, 1.6, lobed ? 8 : 7.6, lobed ? 4.6 : 3.4, i % 2 ? a : deep, .88, edge) + line(d, 2, 7.6, '#dfe8b8', .3)) +
      spin(6, d => leaf(d, 0, 5.4, 2.7, '#88ab58', .9, edge) + line(d, .5, 4.4, '#e9f0c9', .3), 28)
    return v + spin(n, (d, i) => {
      const r = n > 8 ? (i % 2 ? 6.4 : 3.6) : i % 2 ? 5.6 : 4
      if (!long) return dot(d, r, size, fruit, 1, edge) + (eye ? dot(d, r, size * .4, eye) : seeds ? dot(d - 4, r - .5, .3, '#fbe6a4') + dot(d + 5, r + .6, .3, '#fbe6a4') : dot(d - 5, r + .4, size * .28, '#fff', .65))
      const [x, y] = at(d, r), rx = long === 2 ? .75 : big ? 2 : 1.4, ry = long === 2 ? 3 : big ? 3.6 : 2.5
      return `<g transform="translate(${x} ${y}) rotate(${f(d + 25)})"><ellipse rx="${rx}" ry="${ry}" fill="${fruit}" ${edge}/><path d="M${-rx * .35} ${-ry * .5}V${ry * .3}" stroke="#fff" stroke-width=".4" opacity=".45"/></g>`
    }, 14)
  },
  vine({ leaf: c = '#5e8a45', fruit, rx, ry, stripe, net, ribs, flower, bare, grapes }) {
    const pad = (d, r, s) => { const [x, y] = at(d, r); return `<g transform="translate(${x} ${y}) rotate(${f(d)}) scale(${s})"><path d="M0 2.8Q-4 3-3.6-.4Q-3.2-3 0-3.4Q3.2-3 3.6-.4Q4 3 0 2.8Z" fill="${c}" opacity=".92" ${edge}/><path d="M0 2.6V-2.6M0 1L-2.4-.6M0 1L2.4-.6" stroke="#dbe6b4" stroke-width=".3" fill="none"/></g>` }
    let v = shade + '<path d="M-9 3Q-4-2 0 0T9-3M2 9Q-2 4 0 0T-3-9" stroke="#6f8f43" stroke-width=".7" fill="none"/><path d="M9-3q1.6-1.6.2-2.2t-1 1M-3-9q-2-.6-2 .8" stroke="#86a653" stroke-width=".4" fill="none"/>' + spin(7, (d, i) => pad(d, i % 2 ? 6.6 : 5.6, i % 2 ? .82 : 1))
    if (bare) return v + pad(0, 1, 1.05)
    if (grapes) return v + pad(180, 1.5, .8) + `<g transform="translate(1 -.5)">` + [[0, 0], [2, 0], [-2, 0], [1, 1.7], [-1, 1.7], [0, 3.4]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.2" fill="${fruit}" ${edge}/>`).join('') + '</g>'
    v += `<g transform="rotate(-24)"><ellipse rx="${rx}" ry="${ry}" fill="${fruit}" ${edge}/>`
    if (stripe) v += `<path d="M${-rx + .6}-.8Q0-3.8 ${rx - .6}-.8M${-rx + .3} .6H${rx - .3}M${-rx + .8} 1.6Q0 4 ${rx - .8} 1.6" fill="none" stroke="${stripe}" stroke-width=".7" stroke-dasharray="1.4 .3"/>`
    if (ribs) v += `<path d="M0-${ry}Q-3 0 0 ${ry}M0-${ry}Q3 0 0 ${ry}M0-${ry}V${ry}" fill="none" stroke="#b65317" stroke-width=".5"/><circle r=".9" fill="#5e7a34"/>`
    if (net) v += '<path d="M-3-1.5L2 2.6M-1.6-2.8L3.2 1M-3 1L1.4-3M-1.4 2.8L3.2-1.2" stroke="#f5e4bd" stroke-width=".35"/>'
    v += `<path d="M${-rx * .5} ${-ry * .55}H${rx * .15}" stroke="#fff" stroke-width=".6" opacity=".4" stroke-linecap="round"/></g>`
    return v + (flower ? spin(5, d => leaf(d, 0, 2.3, 1.1, '#f2ab25', 1), 10).replace(/^/, '<g transform="translate(5 5)">') + '</g>' : '')
  },
  herb({ a, b, big, small, frill, thin, bloom }) {
    const n = small ? 11 : 7, w = thin ? 1.5 : big ? 3.7 : small ? 1.4 : 2.5
    let v = shade + spin(n, d => {
      if (frill) { const [x, y] = at(d, 6.2); return line(d, 0, 6, a, .5) + `<g transform="translate(${x} ${y}) rotate(${f(d)})">` + [-55, 0, 55].map(e => leaf(e, 0, 3.4, 2, a, .9, edge)).join('') + '</g>' }
      return small ? line(d, 0, 8.6, a, .4) + [3, 5, 7, 8.4].map(r => dot(d - 7, r, .95, a, .95) + dot(d + 9, r - .7, .9, b, .95)).join('') : leaf(d, 1.5, 7.8, w, a, .92, edge) + line(d, 2, 8, '#e4edc4', .3)
    }) + (small ? '' : spin(frill ? 6 : 5, d => frill ? [-40, 0, 40].map(e => { const [x, y] = at(d, 2.6); return `<g transform="translate(${x} ${y})">` + leaf(d + e, 0, 3, 1.7, b, .95, edge) + '</g>' }).join('') : leaf(d, 0, 5.2, w * .85, b, .95, edge), 26))
    return v + (bloom ? spin(5, d => dot(d, 5.2, 1.1, bloom, .95), 12) + dot(0, 1.4, 1, bloom) : '')
  },
  spike({ a, bloom, needle, fat }) {
    return shade + spin(needle ? 15 : 11, d => leaf(d, 0, 8.8, .8, a, .95)) + spin(needle ? 5 : 8, (d, i) => {
      let v = ''; for (let r = needle ? 5 : 4.4; r < 9.4; r += fat ? 1.5 : 1.1) v += dot(d, r, fat ? 1.35 - (r - 4) * .12 : needle ? .6 : .85, needle ? bloom : 'currentColor', .92)
      return v
    }, 10)
  },
  daisy({ petals, rings = 1, bigEye, leafy, star, pads, wispy, eye }) {
    const c = 'currentColor', e = 'stroke="#5c2f3d" stroke-width=".2" stroke-opacity=".5"', w = 22 / petals + (star ? -.4 : 1)
    let v = shade + (pads ? spin(5, d => dot(d, 6.8, 2.7, '#7aa354', .95, edge) + dot(d, 6.8, .4, '#e9f1cd')) : wispy ? spin(12, d => line(d, 3, 9.8, '#6d9750', .6)) : spin(leafy ? 7 : 5, d => leaf(d, 3, 6.8, 2.6, green, .9, edge), 18))
    for (let r = 0; r < rings; r++) v += spin(petals, d => leaf(d, .8, 7.2 - r * 2.2, w, c, r ? 1 : .92, e), r * 180 / petals)
    return v + `<circle r="${bigEye ? 3 : 1.7}" fill="${eye}"/>` + spin(6, d => dot(d, bigEye ? 1.9 : 1, .35, '#fff3c4', .7))
  },
  pom({ deep: d2, big }) {
    const s = big ? 1.12 : 1
    return shade + spin(5, d => leaf(d, 4, 6, 2.8, green, .92, edge)) + `<g transform="scale(${s})">` + [[12, 7.4, 2.1], [10, 5.7, 1.9], [8, 4, 1.7], [5, 2.3, 1.3]].map(([n, len, w], r) => spin(n, d => leaf(d, .2, len, w, 'currentColor', 1, `stroke="${d2}" stroke-width=".28" stroke-opacity=".7"`), r * 17)).join('') + `<circle r=".8" fill="${d2}"/></g>`
  },
  cup() {
    return shade + spin(3, d => leaf(d, 1, 9, 2.1, '#86a878', .95, edge), 30) + spin(3, d => leaf(d, -.6, 6, 4.8, 'currentColor', .85, 'stroke="#6b1f28" stroke-width=".25" stroke-opacity=".5"')) + spin(3, d => leaf(d, -.4, 5, 3.8, 'currentColor', 1, 'stroke="#6b1f28" stroke-width=".25" stroke-opacity=".5"'), 60) + '<circle r="1.1" fill="#3a2a2e"/>' + spin(5, d => dot(d, 1.6, .35, '#f0cf5a'))
  },
  cluster({ n, size, dome }) {
    let v = shade + spin(8, d => leaf(d, 2, 7.6, 3, green, .85, edge))
    for (let i = 0; i < n; i++) { const [x, y] = at(i * 137.5, Math.sqrt((i + .4) / n) * (dome ? 7.2 : 7.6)); v += `<g transform="translate(${x} ${y})">` + (size < 1.2 ? `<circle r="${size}" fill="currentColor" stroke="#90917c" stroke-width=".2"/>` : spin(size > 2.4 ? 5 : 4, d => dot(d, size * .46, f(size * .52), 'currentColor', .95, 'stroke="#55405f" stroke-width=".14" stroke-opacity=".5"'), i * 20) + `<circle r="${f(size * .2)}" fill="#f4e5a0"/>`) + '</g>' }
    return v
  },
  plain() { return shade + spin(6, d => leaf(d, 1.5, 7.8, 3.4, green, .9, edge) + line(d, 2, 7.5, '#e4edc4', .3)) + spin(5, d => leaf(d, 0, 4.6, 2.6, 'currentColor', .95, edge), 25) + '<circle r="1.2" fill="#fff6cf"/>' }
}
const tone = p => p?.look?.[1]
const leafColor = p => { const t = tone(p); return !t ? green : t.a || t.leaf || (p.look[0] === 'bush' ? green : t.color || green) }
/* Tiny plants get a three-shape version, so a bed of hundreds of carrots stays quick to draw. */
const tiny = p => { const t = tone(p) || {}, c = p && !flowery(p) ? leafColor(p) : 'currentColor'; return `<circle r="8.5" fill="#4d5a2c" opacity=".2"/><path d="M0-9L2.6-2.6L9 0L2.6 2.6L0 9L-2.6 2.6L-9 0L-2.6-2.6Z" fill="${c === 'currentColor' ? green : c}"/><path d="M0-9L2.6-2.6L9 0L2.6 2.6L0 9L-2.6 2.6L-9 0L-2.6-2.6Z" transform="rotate(45) scale(.8)" fill="${c}"/><circle r="2.8" fill="${t.core || t.fruit || t.head || t.eye || '#e9e2a8'}"/>` }
const flowery = p => !!p && ['daisy', 'pom', 'cup', 'cluster', 'spike'].includes(p.look?.[0]) && !p.look[1].needle
const color = p => p?.look?.[1]?.bloom || p?.look?.[1]?.color || '#829250'
const body = p => p?.look ? draw[p.look[0]](p.look[1]) : draw.plain()
const symbols = plants => [{ id: 'plain' }, ...plants.filter(p => p.look)].map(p => `<g id="pl-${p.id}">${body(p)}</g><g id="ps-${p.id}">${tiny(p.look ? p : null)}</g>`).join('')
const thumb = (p, size = 34) => p.tree ? `<img alt="" width="${size}" height="${size}" src="art/${p.tree}.webp">` : `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="-10.5 -10.5 21 21" style="color:${color(p)}">${body(p)}</svg>`
return { symbols, thumb, flowery, color, leafColor, body }
})()
if (typeof module !== 'undefined') module.exports = Looks
