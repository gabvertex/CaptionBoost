import test from 'node:test'
import assert from 'node:assert/strict'
import { hasOwnPlan } from '../src/lib/plans.ts'
import { mergeLines, splitPrompt } from '../src/lib/split-prompt.ts'
import {
  buildReport, canManage, hasRole, parseColor, parseEmail, parseLogo, parseName, parseRole, ROLES, toCsv,
} from '../src/lib/workspace-rules.ts'

test('ruoli: ognuno gestisce solo chi sta sotto di lui', () => {
  assert.ok(hasRole('owner', 'admin') && hasRole('member', 'member') && !hasRole('viewer', 'member'))
  const manages = (actor) => ROLES.filter((target) => canManage(actor, target))
  assert.deepEqual(manages('owner'), ['viewer', 'member', 'admin'])
  assert.deepEqual(manages('admin'), ['viewer', 'member'])
  assert.deepEqual(manages('member'), [])
  assert.deepEqual(manages('viewer'), [])
  assert.equal(parseRole('owner'), null)
  assert.equal(parseRole('admin'), 'admin')
})

test('piano proprio: conta solo un abbonamento attivo', () => {
  const user = (subscriptionPlan, subscriptionStatus) => ({ subscriptionPlan, subscriptionStatus })
  assert.ok(hasOwnPlan(user('pro', 'active')))
  assert.ok(hasOwnPlan(user('team', 'active'), 'team'))
  assert.ok(!hasOwnPlan(user('pro', 'active'), 'team'))
  assert.ok(!hasOwnPlan(user('team', 'past_due'), 'team'))
  assert.ok(!hasOwnPlan(user('free', 'active')))
})

test('dati dello spazio di lavoro: si accettano solo valori sicuri', () => {
  assert.equal(parseEmail(' Mario@Example.COM '), 'mario@example.com')
  for (const bad of ['', 'x', 'a@b', 'a b@c.it', 'a@b.it,c@d.it', null]) assert.equal(parseEmail(bad), null)
  assert.equal(parseName('  Studio   Uno '), 'Studio Uno')
  assert.equal(parseName('x'), null)
  assert.equal(parseColor('#A1B2C3'), '#a1b2c3')
  assert.equal(parseColor('red;background:url(x)'), null)
  assert.ok(parseLogo('data:image/png;base64,iVBORw0KGgo='))
  assert.equal(parseLogo('data:image/svg+xml;base64,PHN2Zz4='), null)
  assert.equal(parseLogo('https://example.com/logo.png'), null)
  assert.equal(parseLogo('data:image/png;base64,' + 'A'.repeat(200_000)), null)
})

test('CSV: virgolette raddoppiate e nessuna formula eseguibile', () => {
  assert.equal(toCsv([['a"b', '=1+1', '-2', null]]), '"a""b","\'=1+1","\'-2",""\r\n')
})

test('report: conta solo i sottotitoli salvati', () => {
  const log = (actor, action, details = {}) => ({ actor, action, details, createdAt: '' })
  const report = buildReport([
    log('a', 'subtitle.saved', { videoId: '1', language: 'it', lines: 10 }),
    log('b', 'subtitle.saved', { videoId: '1', language: 'fr', lines: 5 }),
    log('b', 'subtitle.saved', { videoId: '2', language: 'fr', lines: 5 }),
    log('b', 'subtitle.deleted', { videoId: '2', language: 'fr' }),
  ])
  assert.deepEqual([report.subtitles, report.videos, report.lines], [3, 2, 20])
  assert.deepEqual(report.byMember, [{ name: 'b', total: 2 }, { name: 'a', total: 1 }])
  assert.equal(report.byLanguage[0].name, 'fr')
})

test('priorità AI: il prompt si divide senza perdere righe', () => {
  const lines = Array.from({ length: 41 }, (_, i) => `[${i + 1}] riga ${i + 1}`)
  const parts = splitPrompt('Istruzioni\n\n' + lines.join('\n'), 2)
  assert.equal(parts.length, 2)
  assert.ok(parts.every((p) => p.startsWith('Istruzioni\n\n[')))
  assert.deepEqual(parts.flatMap((p) => p.split('\n').slice(2)), lines)
  // Video brevi e testi in un altro formato restano interi
  assert.equal(splitPrompt('Istruzioni\n[1] a\n[2] b', 2).length, 1)
  assert.equal(splitPrompt('Domanda libera', 2).length, 1)
})

test('priorità AI: le righe delle due metà non si mescolano', async () => {
  async function* slow(...chunks) {
    for (const c of chunks) { await new Promise((r) => setTimeout(r, 2)); yield c }
  }
  let text = ''
  for await (const t of mergeLines([slow('[1] ci', 'ao\n[2] ', 'fine'), slow('[3] a', 'ltro\n', '[4] ok\n')])) text += t
  assert.deepEqual(text.trim().split('\n').sort(), ['[1] ciao', '[2] fine', '[3] altro', '[4] ok'])

  async function* broken() { yield '[1] a\n'; throw new Error('rotto') }
  await assert.rejects(async () => { for await (const t of mergeLines([broken(), slow('[2] b\n')])) assert.ok(t) }, /rotto/)
})
