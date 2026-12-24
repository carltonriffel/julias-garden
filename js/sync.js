/* Keeps the garden the same on every device through one secret gist in a GitHub account.
   Each device pulls, merges entry by entry, and pushes only when it has something new. */
const Sync = (() => {
const STORE = 'gardenbook:sync', FILE = 'julias-garden.json', API = 'https://api.github.com/gists'
let conf = null, app, timer, running, again, state = { text: '', bad: false }
try { conf = JSON.parse(localStorage.getItem(STORE)) } catch {}
if (!conf?.token || !/^[0-9a-f]+$/i.test(conf.gist)) conf = null
const say = (text, bad = false) => { state = { text, bad }; app?.status() }
class Refused extends Error {}
async function call(url, token, opts = {}) {
  const r = await fetch(url, { ...opts, cache: 'no-store', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(20000), headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + token } })
  if (r.status === 401) throw new Refused('GitHub didn’t accept the sync key. Make a new one and connect again.')
  if (r.status === 404 || r.status === 403) throw new Refused(r.status === 403 && r.headers.get('x-ratelimit-remaining') === '0' ? 'GitHub is busy. Sync will try again later.' : 'The sync key can’t reach the shared garden. It needs the “gist” permission.')
  if (!r.ok) throw Error('HTTP ' + r.status)
  return r.json()
}
async function pull(token, gist) {
  const file = (await call(API + '/' + gist, token)).files?.[FILE]
  if (!file) throw new Refused('The shared garden file is missing from GitHub.')
  let text = file.content
  if (file.truncated) { const r = await fetch(file.raw_url, { cache: 'no-store', referrerPolicy: 'no-referrer' }); if (!r.ok) throw Error('HTTP ' + r.status); text = await r.text() }
  let got; try { got = Core.clean(JSON.parse(text)) } catch {}
  if (!got) throw new Refused('The shared garden couldn’t be read, so nothing was changed on this device.')
  return got.doc
}
const files = doc => ({ [FILE]: { content: JSON.stringify(doc) } })
async function run() {
  if (!conf) return
  if (running) { again = true; return }
  running = true; again = false
  const { token, gist } = conf
  try {
    say('Syncing…')
    const theirs = await pull(token, gist)
    if (conf?.gist !== gist) return
    if (!app.receive(theirs)) { say('Synced'); timer = setTimeout(run, 5000); return }
    const mine = structuredClone(app.doc())
    if (!Core.same(mine, theirs)) await call(API + '/' + gist, token, { method: 'PATCH', body: JSON.stringify({ files: files(mine) }) })
    if (conf) say('Synced ' + new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }))
  } catch (e) { if (conf) say(e instanceof Refused ? 'Sync stopped' : 'Offline · saved here', e instanceof Refused); if (e instanceof Refused) state.why = e.message }
  finally { running = false; if (again) soon() }
}
function soon(ms = 2500) { if (!conf) return; clearTimeout(timer); timer = setTimeout(run, ms) }
async function connect(token, choose) {
  let found
  for (let page = 1; page <= 10 && !found; page++) {
    const list = await call(API + '?per_page=100&page=' + page, token)
    found = list.find(g => g.files?.[FILE]); if (list.length < 100) break
  }
  if (found) {
    const theirs = await pull(token, found.id), how = app.fresh() ? 'replace' : await choose()
    if (!how) return false
    app.join(theirs, how)
  } else found = await call(API, token, { method: 'POST', body: JSON.stringify({ description: 'Julia’s Garden · shared between devices', public: false, files: files(app.doc()) }) })
  conf = { token, gist: found.id }; localStorage.setItem(STORE, JSON.stringify(conf)); await run(); return true
}
function disconnect() { conf = null; clearTimeout(timer); localStorage.removeItem(STORE); say('') }
function begin(a) {
  app = a; soon(200)
  document.addEventListener('visibilitychange', () => { if (!document.hidden) soon(100) })
  addEventListener('online', () => soon(100))
  setInterval(() => { if (!document.hidden) soon(0) }, 60000)
}
return { begin, soon, connect, disconnect, on: () => !!conf, state: () => state }
})()
