import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'

const event = () => ({ listeners: [], addListener(fn) { this.listeners.push(fn) } })

/** Carica uno script dell'estensione con un finto `chrome` in memoria. */
function load(file, { local = {}, sync = {}, fetch } = {}) {
  const area = (data) => ({
    data,
    async get(keys) {
      if (Array.isArray(keys)) {
        return Object.fromEntries(keys.filter((k) => k in data).map((k) => [k, data[k]]))
      }
      return { ...keys, ...data }
    },
    async set(values) { Object.assign(data, values) },
    async remove(keys) { for (const k of keys) delete data[k] },
  })
  const chrome = {
    runtime: {
      onMessage: event(), onConnect: event(), onInstalled: event(),
      getPlatformInfo() {},
    },
    storage: { local: area(local), sync: area(sync), onChanged: event() },
    cookies: { getAll: async () => [] },
  }
  const context = vm.createContext({
    chrome, fetch, console: { ...console, warn() {}, error() {} },
    TextDecoder, AbortController, setInterval, clearInterval, atob,
    window: { location: { pathname: '/', search: '' }, addEventListener() {} },
    document: { body: {}, getElementById: () => null },
    MutationObserver: class { observe() {} },
  })
  vm.runInContext(fs.readFileSync(new URL(`../extension/${file}`, import.meta.url), 'utf8'), context)
  return { context, chrome, local, sync }
}

// Gli oggetti creati nel contesto vm hanno prototipi diversi
const plain = (value) => JSON.parse(JSON.stringify(value))

const sse = (...chunks) =>
  new Response(new Blob(chunks).stream(), { headers: { 'Content-Type': 'text/event-stream' } })
const token = (text) => `data: ${JSON.stringify({ token: text })}\n\n`
const captions = [
  { start: 0, end: 2, text: 'Hello' },
  { start: 2, end: 4, text: 'World' },
]
const request = { captions, targetLanguage: 'it', videoId: 'dQw4w9WgXcQ', videoTitle: 'T' }

test('traduce, salva nell\'account e poi usa la cache', async () => {
  const calls = []
  const { context, local } = load('background.js', {
    local: { captionboost_auth_token: 'jwt' },
    fetch: async (url, init) => {
      calls.push({ url, body: init.body && JSON.parse(init.body) })
      return url.endsWith('/stream')
        ? sse(token('[1] Ci'), token('ao\n[2] Mon'), token('do'), 'data: [DONE]')
        : Response.json({})
    },
  })
  const lines = []
  const result = await context.translateCaptions(request, (i, t) => lines.push([i, t]))
  assert.equal(result.complete, true)
  assert.deepEqual(lines, [[0, 'Ciao'], [1, 'Mondo']])
  assert.equal(calls[0].url, 'https://captionboost.vercel.app/api/ai/stream')
  assert.equal(calls[0].body.model, undefined)
  assert.deepEqual(calls[1].body.lines[1], { start: 2, end: 4, text: 'Mondo' })

  await context.translateCaptions(request, () => {})
  assert.equal(calls.length, 2, 'la seconda volta non chiama il server')
  assert.ok(local.translationCache['dQw4w9WgXcQ:it'])
})

test('una traduzione parziale non finisce in cache', async () => {
  const { context, local } = load('background.js', {
    local: { captionboost_auth_token: 'jwt' },
    fetch: async () => sse(token('[1] Ciao\n[9] fuori\nnota'), 'data: {"error":"interrotta"}\n\n'),
  })
  const result = await context.translateCaptions(request, () => {})
  assert.equal(result.complete, false)
  assert.equal(local.translationCache, undefined)
})

test('gli errori del server arrivano con messaggio e stato', async () => {
  const { context } = load('background.js', {
    local: { captionboost_auth_token: 'jwt' },
    fetch: async () => Response.json({ error: 'Limite raggiunto' }, { status: 429 }),
  })
  await assert.rejects(context.translateCaptions(request, () => {}), {
    message: 'Limite raggiunto', status: 429,
  })
})

test('un token scaduto viene rimosso, un server spento no', async () => {
  const expired = load('background.js', {
    local: { captionboost_auth_token: 'vecchio' },
    fetch: async () => Response.json({}, { status: 401 }),
  })
  assert.equal((await expired.context.checkAuth()).authenticated, false)
  assert.equal(expired.local.captionboost_auth_token, undefined)

  const offline = load('background.js', {
    local: { captionboost_auth_token: 'jwt' },
    fetch: async () => { throw new TypeError('Failed to fetch') },
  })
  assert.equal((await offline.context.checkAuth()).authenticated, true)
  assert.equal(offline.local.captionboost_auth_token, 'jwt')
})

test('provider e modello si inviano solo con la propria API key', async () => {
  const cloud = load('background.js', { sync: { aiProvider: 'openai', apiKey: 'k', model: 'm' } })
  assert.deepEqual(plain(await cloud.context.getCustomAi()), {})
  const own = load('background.js', { sync: { aiEngine: 'custom_key', aiProvider: 'openai', apiKey: 'k' } })
  assert.deepEqual(plain(await own.context.getCustomAi()), { provider: 'openai', apiKey: 'k' })
  const missing = load('background.js', { sync: { aiEngine: 'custom_key' } })
  await assert.rejects(missing.context.getCustomAi(), { status: 400 })
})

test('i tempi dei sottotitoli non si sovrappongono e nessun testo va perso', () => {
  const { context } = load('content-script.js')
  const result = plain(context.optimizeSubtitleTiming([
    { start: 3, end: 6, text: 'c' },
    { start: 0, end: 5, text: ' a  a ' },
    { start: 2.8, end: 2.9, text: 'b' },
    { start: 6, end: 6.1, text: 'd' },
    { start: 7, end: 9, text: '  ' },
  ]))
  assert.deepEqual(result, [
    { start: 0, end: 2.8, text: 'a a' },
    { start: 2.8, end: 6, text: 'b c' },
    { start: 6, end: 7.2, text: 'd' },
  ])
  assert.equal(context.captionAt(result, 2.8).text, 'b c')
  assert.equal(context.captionAt(result, 8), null)
})

test('sceglie la traccia nella lingua parlata, meglio se scritta a mano', () => {
  const { context } = load('content-script.js')
  const de = { languageCode: 'de' }
  const enAuto = { languageCode: 'en', kind: 'asr' }
  const enGb = { languageCode: 'en-GB' }
  assert.equal(context.pickCaptionTrack([de, enAuto, enGb], ''), enGb)
  assert.equal(context.pickCaptionTrack([de, enAuto], ''), enAuto)
  assert.equal(context.pickCaptionTrack([de, enAuto], 'de'), de)
  assert.equal(context.pickCaptionTrack([], ''), null)
})

test('il sito legge e salva l\'aspetto dei sottotitoli', async () => {
  const { chrome, sync } = load('background.js', { sync: { translateTo: 'fr' } })
  const send = (message) => new Promise((resolve) => chrome.runtime.onMessage.listeners[0](message, null, resolve))

  const before = plain(await send({ action: 'getSubtitleSettings' }))
  assert.equal(before.settings.outputLanguage, 'fr')
  assert.equal(before.settings.captionPosition, 'bottom')

  await send({ action: 'syncSubtitleSettings', settings: {
    outputLanguage: 'es', captionPosition: 'top', showCaptions: 'no', apiKey: 'rubata', aiEngine: 'custom_key',
  } })
  assert.deepEqual(plain(sync), { translateTo: 'es', captionPosition: 'top' })
})

test('accesso con Google: apre il sito, o usa la sessione già aperta', async () => {
  const open = (cookies, fetch) => {
    const ext = load('background.js', { local: { cb_signed_out: true }, fetch })
    const opened = []
    ext.chrome.tabs = { create: async ({ url }) => opened.push(url) }
    ext.chrome.cookies.getAll = async () => cookies
    return { ...ext, opened }
  }
  const out = open([])
  assert.deepEqual(plain(await out.context.loginOnSite()), { success: true, authenticated: false })
  assert.deepEqual(out.opened, [
    'https://captionboost.vercel.app/login?google=1&callbackUrl=%2F%3Fextension%3Dconnected',
  ])
  assert.equal(out.local.cb_signed_out, undefined, 'il sito può di nuovo collegare l\'estensione')

  const value = 'base64-' + Buffer.from(JSON.stringify({ access_token: 'sito' })).toString('base64url')
  const already = open([{ name: 'sb-x-auth-token', value }], async () => Response.json({ token: 'jwt', user: {} }))
  assert.equal((await already.context.loginOnSite()).authenticated, true)
  assert.deepEqual(already.opened, [])
  assert.equal(already.local.captionboost_auth_token, 'jwt')
})

test('traduzione sul dispositivo: lingue, clic per il download e annullamento', async () => {
  const { context } = load('content-script.js')
  const clicks = []
  let availability = 'available'
  let created
  Object.assign(context, {
    self: context,
    navigator: { userActivation: { isActive: false } },
    showToast() {},
    Translator: {
      availability: async () => availability,
      create: async (options) => {
        created = options
        return { translate: async (text) => `IT ${text}`, destroy() {} }
      },
    },
  })
  context.document.addEventListener = (type, fn) => clicks.push(fn)
  const set = (code) => vm.runInContext(code, context)
  set(`originalCaptions = ${JSON.stringify(captions)}; originalLang = 'en-GB'`)
  const run = async (lang) => {
    const lines = []
    const pending = context.translateOnDevice(lang, (i, text) => lines.push(text))
    return { lines, pending }
  }

  let r = await run('it')
  assert.deepEqual(plain(await r.pending), { complete: true })
  assert.deepEqual(r.lines, ['IT Hello', 'IT World'])
  assert.equal(created.sourceLanguage, 'en-GB')

  r = await run('en')
  await r.pending
  assert.deepEqual(r.lines, ['Hello', 'World'], 'stessa lingua: testo invariato')

  availability = 'unavailable'
  assert.match((await (await run('it')).pending).error, /coppia di lingue/)

  availability = 'downloadable'
  r = await run('it')
  while (!clicks.length) await new Promise((resolve) => setImmediate(resolve))
  assert.deepEqual(r.lines, [], 'aspetta il clic')
  clicks.pop()()
  assert.equal((await r.pending).complete, true)

  r = await run('it')
  set('cancelTranslation()')
  assert.equal(await r.pending, null)
})
