import test from 'node:test'
import assert from 'node:assert/strict'
import { spokenTrackFirst } from '../src/lib/spoken-track.ts'
import { sendCodeViaFormSubmit } from '../src/lib/formsubmit.ts'
import { safeNextPath } from '../src/lib/safe-next-path.ts'
import { calculateAnnualPrice, getPlanById } from '../src/lib/plans.ts'
import { AiError, callAI, DEFAULT_MODELS, readSse, resolveModel } from '../src/lib/ai-provider.ts'

test('dopo il login si torna solo su pagine del sito', () => {
  assert.equal(safeNextPath('/pricing?a=1#b'), '/pricing?a=1#b')
  for (const path of [null, '', 'https://evil.com', '//evil.com', '/\\evil.com', '/\t/evil.com', 'javascript:alert(1)']) {
    assert.equal(safeNextPath(path), '/', String(path))
  }
})

test('prezzi e piani', () => {
  assert.equal(Math.round(calculateAnnualPrice(9.99).annual * 100), 9590)
  assert.equal(getPlanById('constructor').id, 'free')
})

test('i modelli spenti vengono sostituiti', () => {
  assert.equal(resolveModel('gemini', 'gemini-2.0-flash'), DEFAULT_MODELS.gemini)
  assert.equal(resolveModel('openai', 'gpt-6-luna'), 'gpt-6-luna')
  assert.equal(resolveModel('xkiro', 'llama3.2'), DEFAULT_MODELS.xkiro)
})

test('legge gli eventi SSE con \\r\\n e senza riga finale', async () => {
  const events = []
  const body = new Response('data: {"a":1}\r\n\r\ndata: {"a":2}').body
  for await (const e of readSse(body)) events.push(e)
  assert.equal(events.length, 2)
})

test('xKiro: indirizzo, chiave, modello ed errori', async (t) => {
  t.mock.method(console, 'error', () => {})
  let sent
  let reply
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    sent = { url: String(url), auth: new Headers(init.headers).get('authorization'), body: JSON.parse(init.body) }
    return reply()
  })
  const sse = (...events) => () =>
    new Response(events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join('') + 'data: [DONE]\n\n', {
      headers: { 'content-type': 'text/event-stream' },
    })
  const call = () => callAI({ provider: 'xkiro', apiKey: 'chiave-finta', prompt: 'Ciao' })

  reply = sse({ choices: [{ delta: { content: '[1] ' } }] }, { choices: [{ delta: { content: 'Hi' } }] })
  assert.equal(await call(), '[1] Hi')
  assert.equal(sent.url, 'https://api.xkiro.com/v1/chat/completions')
  assert.equal(sent.auth, 'Bearer chiave-finta')
  assert.equal(sent.body.model, DEFAULT_MODELS.xkiro)

  reply = () => Response.json({ error: { message: 'This API key reached its cap', code: 'spend_limit_exceeded' } }, { status: 402 })
  await assert.rejects(call, (e) => e instanceof AiError && /Credito/.test(e.message))

  reply = sse({ error: { message: 'timeout', code: 'gateway_timeout' } })
  await assert.rejects(call, (e) => e instanceof AiError && /non ha risposto/.test(e.message))
})

test('la trascrizione usa la lingua parlata, meglio se scritta a mano', () => {
  const ar = { languageCode: 'ar' }
  const enAuto = { languageCode: 'en', kind: 'asr' }
  const enGb = { languageCode: 'en-GB' }
  assert.deepEqual(spokenTrackFirst([ar, enAuto, enGb]), [enGb, ar, enAuto])
  assert.deepEqual(spokenTrackFirst([ar, enAuto]), [enAuto, ar])
  assert.deepEqual(spokenTrackFirst([ar]), [ar])
})

test('FormSubmit: copia al solo utente, successo solo se confermato', async (t) => {
  t.mock.method(console, 'error', () => {})
  process.env.FORMSUBMIT_EMAIL = 'owner@example.com'
  t.after(() => { delete process.env.FORMSUBMIT_EMAIL })
  const sent = []
  let success = 'true'
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    sent.push({ url, body: JSON.parse(init.body) })
    return Response.json({ success, message: 'This form needs Activation.' })
  })
  const send = (to) => sendCodeViaFormSubmit(to, 'Oggetto', 'Testo', '123456')

  assert.equal(await send('utente@example.com'), true)
  assert.equal(sent[0].url, 'https://formsubmit.co/ajax/owner%40example.com')
  assert.equal(sent[0].body._cc, 'utente@example.com')
  assert.equal(sent[0].body.Codice, '123456')
  success = 'false'
  assert.equal(await send('utente@example.com'), false, 'modulo non ancora attivato')
  assert.equal(await send('utente@example.com,altro@example.com'), false)
  assert.equal(sent.length, 2, 'un elenco di indirizzi non parte')
})
