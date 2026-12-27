/* Weather for a garden's ZIP code. Frost dates come from up to 30 years of readings at nearby stations (NOAA records
   through the Regional Climate Centers), and the forecast from Open-Meteo. Neither needs a key. Only the ZIP code,
   and then the middle of that town, are ever sent. */
const Weather = (() => {
const GEO = 'https://geocoding-api.open-meteo.com/v1/search', FORECAST = 'https://api.open-meteo.com/v1/forecast', ARCHIVE = 'https://archive-api.open-meteo.com/v1/archive', STATIONS = 'https://data.rcc-acis.org/'
const FREEZE = 32, FROST = 36, HOUR = 36e5
async function get(url, ms = 25000) { const r = await fetch(url, { referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(ms) }); if (!r.ok) throw Error('HTTP ' + r.status); return r.json() }
const station = (kind, params) => get(STATIONS + kind + '?params=' + encodeURIComponent(JSON.stringify(params)))
/* An address may start with a five-digit house number, so the ZIP code is the last one. */
const zipOf = text => String(text).match(/\b\d{5}\b/g)?.at(-1)
async function locate(zip) {
  const list = (await get(GEO + '?name=' + zip + '&count=10&language=en&countryCode=US')).results || [], p = list.find(a => a.postcodes?.includes(zip)) || list[0]
  if (!p) return null
  return { zip, name: p.name + (p.admin1 ? ', ' + p.admin1 : ''), lat: +p.latitude.toFixed(2), lon: +p.longitude.toFixed(2), elev: Math.round((p.elevation || 0) * 3.281) }
}
const DAY = 864e5, doy = md => Math.round((Date.UTC(2023, +md.slice(0, 2) - 1, Math.min(+md.slice(3), md.startsWith('02') ? 28 : 31)) - Date.UTC(2023, 0, 1)) / DAY)
const monthDay = n => new Date(Date.UTC(2023, 0, 1) + Math.round(n) * DAY).toISOString().slice(5, 10)
/* Turns daily lows, [date, °F], into each year's last spring and first fall freeze, plus the usual low for each week. */
function summarize(rows) {
  const years = {}, weeks = Array.from({ length: 52 }, () => [0, 0])
  for (const [date, v] of rows) {
    const low = v === 'M' || v === null || v === '' ? NaN : +v; if (!Number.isFinite(low)) continue
    const y = years[date.slice(0, 4)] ??= { n: 0, last: 0, first: 364 }, d = doy(date.slice(5)), w = weeks[Math.min(51, Math.floor(d / 7))]
    y.n++; w[0] += low; w[1]++
    if (low <= FREEZE) { if (d < 181) y.last = Math.max(y.last, d); else y.first = Math.min(y.first, d) }
  }
  const good = Object.values(years).filter(y => y.n > 330), at = (k, q) => { const a = good.map(y => y[k]).sort((x, y) => x - y), i = (a.length - 1) * q, lo = Math.floor(i); return a[lo] + (a[Math.ceil(i)] - a[lo]) * (i - lo) }
  /* Average, careful (3 years in 10 are worse) and very safe (1 in 10). */
  return good.length ? { years: good.length, last: [.5, .7, .9].map(q => at('last', q)), first: [.5, .3, .1].map(q => at('first', q)), lows: weeks.map(([s, n]) => n ? s / n : null) } : null
}
function blend(list) {
  const all = list.reduce((s, a) => s + a.weight, 0), mix = f => list.reduce((s, a) => s + f(a) * a.weight, 0) / all
  return { last: [0, 1, 2].map(i => monthDay(Math.max(14, mix(a => a.last[i])))), first: [0, 1, 2].map(i => monthDay(Math.min(353, mix(a => a.first[i])))), lows: Array.from({ length: 52 }, (_, i) => Math.round(mix(a => a.lows[i] ?? 40))), years: Math.max(...list.map(a => a.years)) }
}
const miles = (a, b, c, d) => Math.hypot((a - c) * 69, (b - d) * 69 * Math.cos(a * Math.PI / 180))
/* The closest stations at about the same height: a mountaintop next door says little about the valley. */
function nearby(place, meta) {
  return meta.filter(m => m.ll && m.sids?.length && m.valid_daterange?.[0]?.length).map(m => ({ sid: m.sids[0], name: m.name, far: miles(place.lat, place.lon, m.ll[1], m.ll[0]), up: Math.abs((m.elev ?? place.elev) - place.elev), span: (new Date(m.valid_daterange[0][1]) - new Date(m.valid_daterange[0][0])) / DAY / 365 }))
    .filter(m => m.up <= 450 && m.span >= 15).sort((a, b) => a.far + a.up / 60 - b.far - b.up / 60)
}
async function climate(place, lastYear = new Date().getFullYear() - 1) {
  const sdate = lastYear - 29 + '-01-01', edate = lastYear + '-12-31', { lat, lon } = place
  try {
    for (const r of [.35, .8]) {
      const meta = (await station('StnMeta', { bbox: [lon - r * 1.2, lat - r, lon + r * 1.2, lat + r].map(n => n.toFixed(2)).join(','), elems: 'mint', sdate, edate, meta: 'name,sids,ll,elev,valid_daterange' })).meta || []
      const got = await Promise.all(nearby(place, meta).slice(0, 5).map(async m => { try { const s = summarize((await station('StnData', { sid: m.sid, sdate, edate, elems: 'mint' })).data || []); return s && s.years >= 15 && { ...s, name: m.name, weight: 1 / (m.far + 1 + m.up / 60) } } catch { return null } }))
      const use = got.filter(Boolean).slice(0, 3)
      if (use.length) return { ...blend(use), from: use.map(a => a.name.toLowerCase().replace(/\bap\b/, 'airport').replace(/(^|[\s-])[a-z]/g, c => c.toUpperCase()).replace(/\b(Sw|Se|Nw|Ne)\b/g, c => c.toUpperCase())).join(' and '), thru: lastYear }
    }
  } catch {}
  const d = (await get(ARCHIVE + '?latitude=' + lat + '&longitude=' + lon + '&start_date=' + sdate + '&end_date=' + edate + '&daily=temperature_2m_min&temperature_unit=fahrenheit&timezone=auto')).daily, s = summarize(d.time.map((t, i) => [t, d.temperature_2m_min[i]]))
  if (!s) throw Error('No records')
  return { ...blend([{ ...s, weight: 1 }]), from: 'global weather records', thru: lastYear }
}
/* ---------- forecast, kept on this device for an hour ---------- */
const STORE = 'gardenbook:weather', keyOf = p => p ? p.lat + ',' + p.lon : '', tried = {}
let cache = {}; try { cache = JSON.parse(localStorage.getItem(STORE)) || {} } catch {}
function days(place) { const c = cache[keyOf(place)]; return c && Date.now() - c.at < 36 * HOUR ? c.days : null }
async function refresh(place) {
  const k = keyOf(place); if (!k || cache[k] && Date.now() - cache[k].at < HOUR || Date.now() - (tried[k] || 0) < 3e5) return false
  tried[k] = Date.now()
  const d = (await get(FORECAST + '?latitude=' + place.lat + '&longitude=' + place.lon + '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max&past_days=10&forecast_days=16&temperature_unit=fahrenheit&precipitation_unit=inch&timezone=auto')).daily
  cache[k] = { at: Date.now(), days: d.time.map((date, i) => ({ date, code: d.weather_code[i], high: d.temperature_2m_max[i], low: d.temperature_2m_min[i], rain: d.precipitation_sum[i] || 0, chance: d.precipitation_probability_max[i] })).filter(a => a.low !== null) }
  try { localStorage.setItem(STORE, JSON.stringify(cache)) } catch {}
  return true
}
const sky = { sun: '<circle cx="12" cy="12" r="5" fill="#eeb83c"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2" stroke="#eeb83c" stroke-width="2" stroke-linecap="round"/>', part: '<circle cx="9" cy="9" r="5" fill="#eeb83c"/>', cloud: '<path d="M7 18a4 4 0 0 1 .3-8A5.500 5.500 0 0 1 18 11.500 3.300 3.300 0 0 1 17.500 18Z" fill="#b9c3c6" stroke="#8d9a9e"/>', rain: '<path d="M8 20l-1 2.500M12 20l-1 2.500M16 20l-1 2.500" stroke="#4d86a6" stroke-width="2" stroke-linecap="round"/>', snow: '<path d="M8 21h.1M12 22.500h.1M16 21h.1" stroke="#7fa9c4" stroke-width="3" stroke-linecap="round"/>' }
const wordOf = c => c <= 1 ? 'Sunny' : c === 2 ? 'Partly cloudy' : c <= 48 ? 'Cloudy' : c >= 71 && c <= 77 || c === 85 || c === 86 ? 'Snow' : c >= 95 ? 'Storms' : 'Rain'
const icon = c => { const w = wordOf(c); return '<svg aria-hidden="true" viewBox="0 0 24 24" width="26" height="26" fill="none">' + (w === 'Sunny' ? sky.sun : (w === 'Partly cloudy' ? sky.part : '') + sky.cloud + (w === 'Snow' ? sky.snow : w === 'Rain' || w === 'Storms' ? sky.rain : '')) + '</svg>' }
return { FROST, zipOf, locate, climate, refresh, days, keyOf, icon, wordOf, summarize, blend, nearby }
})()
if (typeof module !== 'undefined') module.exports = Weather
