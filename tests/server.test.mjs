import test from 'node:test'
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import nodemailer from 'nodemailer'
import { sendEmail } from '../src/lib/resend.ts'
import { spokenTrackFirst } from '../src/lib/spoken-track.ts'
import { safeNextPath } from '../src/lib/safe-next-path.ts'
import { calculateAnnualPrice, getPlanById } from '../src/lib/plans.ts'
import { exportSubtitles } from '../src/lib/subtitle-export.ts'
import { applyTranslation, buildTranslationPrompt, cleanLines } from '../src/lib/subtitle-lines.ts'
import { isPublicIp, parseWebhookUrl, sendWebhook, signWebhook } from '../src/lib/webhook.ts'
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

test('Gmail: spedisce al solo destinatario e segnala gli errori', async (t) => {
  t.mock.method(console, 'error', () => {})
  Object.assign(process.env, { GMAIL_USER: 'sito@example.com', GMAIL_APP_PASSWORD: 'abcd efgh ijkl mnop' })
  t.after(() => { delete process.env.GMAIL_USER; delete process.env.GMAIL_APP_PASSWORD })
  let options
  let mail
  let failure
  t.mock.method(nodemailer, 'createTransport', (o) => {
    options = o
    return { sendMail: async (m) => { if (failure) throw failure; mail = m; return { messageId: 'id' } } }
  })
  const send = () => sendEmail({ to: 'utente@example.com', subject: 'Codice', html: '<b>123456</b>' })

  assert.equal((await send()).sent, true)
  assert.equal(options.auth.pass, 'abcdefghijklmnop')
  assert.equal(mail.to, 'utente@example.com')
  assert.equal(mail.from.address, 'sito@example.com')
  failure = new Error('Invalid login')
  assert.equal((await send()).sent, false)
})

test('esportazione nei cinque formati', () => {
  const lines = [
    { start: 1.2, end: 3.3600000000000003, text: 'A <b> & {c}' },
    { start: 3661.5, end: 3662, text: 'due\n\nrighe' },
  ]
  assert.equal(
    exportSubtitles('SRT', lines),
    '1\n00:00:01,200 --> 00:00:03,360\nA <b> & {c}\n\n2\n01:01:01,500 --> 01:01:02,000\ndue\nrighe\n'
  )
  assert.match(exportSubtitles('VTT', lines), /^WEBVTT\n\n00:00:01\.200 --> 00:00:03\.360\nA &lt;b&gt; &amp; \{c\}\n\n/)
  assert.match(exportSubtitles('ASS', lines), /\nDialogue: 0,0:00:01\.20,0:00:03\.36,Default,,0,0,0,,A <b> & \(c\)\nDialogue: 0,1:01:01\.50,1:01:02\.00,Default,,0,0,0,,due\\Nrighe\n$/)
  assert.match(exportSubtitles('SBV', lines), /^0:00:01\.200,0:00:03\.360\nA/)
  assert.equal(JSON.parse(exportSubtitles('JSON', lines))[1].text, 'due\nrighe')
})

test('API: le traduzioni si riabbinano ai tempi, le righe mancanti restano originali', () => {
  const lines = cleanLines([{ start: 0, end: 1, text: 'Hello', x: 1 }, { text: '' }, null, { start: '1', end: 2, text: 'World\nagain' }])
  assert.deepEqual(lines[1], { start: 1, end: 2, text: 'World\nagain' })
  assert.match(buildTranslationPrompt(lines, 'Italiano'), /\[1\] Hello\n\[2\] World again$/)

  const partial = applyTranslation(lines, 'Ecco:\n[1] Ciao\n[9] altro')
  assert.deepEqual([partial.complete, partial.translated], [false, 1])
  assert.deepEqual(partial.lines.map((l) => l.text), ['Ciao', 'World\nagain'])
  assert.equal(applyTranslation(lines, '[1] Ciao\r\n[2] Mondo').complete, true)
})

test('webhook: solo indirizzi https pubblici', async (t) => {
  t.mock.method(console, 'error', () => {})
  assert.equal(parseWebhookUrl(' https://esempio.it/a?b=1 '), 'https://esempio.it/a?b=1')
  for (const url of [
    'http://esempio.it', 'https://localhost', 'https://127.0.0.1', 'https://2130706433', 'https://[::1]',
    'https://[::ffff:10.0.0.1]', 'https://esempio.it:8443', 'https://u:p@esempio.it', 'ftp://esempio.it', '', null, {},
  ]) {
    assert.equal(parseWebhookUrl(url), null, String(url))
  }
  for (const ip of ['10.1.2.3', '127.0.0.1', '169.254.169.254', '172.31.0.1', '192.168.1.1', '100.64.0.1', '0.0.0.0', '::1']) {
    assert.equal(isPublicIp(ip), false, ip)
  }
  assert.equal(isPublicIp('8.8.8.8'), true)
  // Un dominio che porta a un indirizzo interno viene fermato alla connessione
  assert.equal(await sendWebhook({ url: 'https://localhost./x', secret: 's' }, 'ping', {}), false)
  assert.match(console.error.mock.calls[0].arguments[1], /non pubblico/)
  assert.equal(signWebhook('s', '1', '{}'), 'sha256=' + createHmac('sha256', 's').update('1.{}').digest('hex'))
})
