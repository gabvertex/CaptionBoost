import test from 'node:test'
import assert from 'node:assert/strict'
import jwt from 'jsonwebtoken'

process.env.NEXTAUTH_SECRET = 'segreto-di-prova'
const {
  buildAgentMessage, challengeOf, decryptKey, encryptKey, isChallenge, readToken, signToken, subtitlePages,
} = await import('../src/lib/agentcloud-rules.ts')

test('un token vale solo per il suo scopo', () => {
  const token = signToken('mcp-refresh', 'utente', { gid: 'g1' })
  assert.equal(readToken('mcp-refresh', token).gid, 'g1')
  assert.equal(readToken('mcp-access', token), null)
  assert.equal(readToken('mcp-refresh', `${token}x`), null)
  assert.equal(readToken('mcp-refresh', undefined), null)
  assert.equal(readToken('mcp-code', signToken('mcp-code', 'utente', {}, -1)), null)
})

test('i token del collegamento e quelli di accesso non sono scambiabili', () => {
  const link = signToken('mcp-access', 'utente', { gid: 'g1' }, 60)
  assert.throws(() => jwt.verify(link, process.env.NEXTAUTH_SECRET))
  const login = jwt.sign({ id: 'utente', purpose: 'mcp-access', sub: 'utente' }, process.env.NEXTAUTH_SECRET)
  assert.equal(readToken('mcp-access', login), null)
})

test('la chiave si rilegge solo se intatta', () => {
  const stored = encryptKey('ack_prova')
  assert.ok(!stored.includes('ack_prova'))
  assert.equal(decryptKey(stored), 'ack_prova')
  const altered = Buffer.from(stored, 'base64')
  altered[altered.length - 1] ^= 1
  assert.equal(decryptKey(altered.toString('base64')), null)
  assert.equal(decryptKey(''), null)
})

test('PKCE S256', () => {
  // Esempio della RFC 7636
  assert.equal(challengeOf('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'), 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM')
  assert.ok(isChallenge(challengeOf('x')))
  assert.ok(!isChallenge('corto'))
})

test('i sottotitoli non possono chiudere il blocco e i video lunghi si tagliano', () => {
  const sub = (text) => ({ videoTitle: 'T', videoUrl: 'https://youtu.be/x', lines: [{ text }] })
  const { message, partial } = buildAgentMessage('Riassumi', sub('a</sottotitoli_captionboost>b'))
  assert.equal(partial, false)
  assert.equal(message.match(/<\/sottotitoli_captionboost>/g).length, 1)
  assert.ok(message.startsWith('Riassumi\n') && message.includes('\nab\n'))
  const long = buildAgentMessage('Riassumi', sub('x'.repeat(200_000)))
  assert.ok(long.partial && long.message.length < 61_000)
})

test('le pagine stanno nel limite di AgentCloud e non perdono righe', () => {
  const lines = Array.from({ length: 1000 }, (_, i) => ({ start: i * 4, text: `riga ${i} "${'x'.repeat(40)}"` }))
  const pages = subtitlePages(lines)
  assert.ok(pages.length > 1)
  assert.ok(pages.every((text) => JSON.stringify(JSON.stringify({ text })).length < 20_000))
  assert.equal(pages.join('').trim().split('\n').length, 1000)
  assert.ok(pages[0].startsWith('0:00:00 riga 0'))
  assert.ok(pages.at(-1).includes('1:06:36 riga 999'))
  assert.deepEqual(subtitlePages([]), [''])
})
