import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { normalizeTerminalEggContent } from '../src/shared/terminalEggContent.js'
import { loadAdminWebsiteContent } from '../src/services/websiteContentRemote.js'
import { applyRawDrafts } from '../src/windows/admin/editorUtils.js'

const legacyContent = () => ({
  desktop: {}, about: {}, socials: {}, applications: {}, arcade: {},
  shell: {
    projects: [{ title: 'Unrelated project', details: 'Do not change.' }],
    terminalEasterEggs: {
      eggs: { lines: ['SIGNALS:', '  WAKEUP - movie protocol', '  retired - unsupported', '', 1], phoneMsg: 'Indexed.' },
      wakeup: { lines: ['Custom text'], phoneMsg: 'Custom phone text.' },
      retired: { lines: ['Outdated text'] }
    },
    easterEggAliases: { matrix: 'wakeup', oldAlias: 'retired' }
  }
})

test('retired terminal entries, aliases and hints are removed together without mutating content', () => {
  const source = legacyContent()
  const original = structuredClone(source)
  const result = normalizeTerminalEggContent(source)
  assert.deepEqual(source, original)
  assert.deepEqual(Object.keys(result.shell.terminalEasterEggs), ['eggs', 'wakeup'])
  assert.deepEqual(result.shell.easterEggAliases, { matrix: 'wakeup' })
  assert.deepEqual(result.shell.terminalEasterEggs.eggs.lines, ['SIGNALS:', '  WAKEUP - movie protocol', '', 1])
  assert.equal(result.shell.terminalEasterEggs.wakeup, source.shell.terminalEasterEggs.wakeup)
  assert.equal(result.shell.projects, source.shell.projects)
  assert.equal(result.desktop, source.desktop)
  assert.equal(normalizeTerminalEggContent(result), result)
})

test('missing and malformed content is not repaired or seeded during filtering', () => {
  for (const source of [null, {}, { shell: null }, { shell: {} }, { shell: { terminalEasterEggs: [], easterEggAliases: null } }]) {
    assert.equal(normalizeTerminalEggContent(source), source)
  }
})

test('admin reads exclude retired entries from both guided and raw views without writing to live storage', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async (_path, options) => {
    assert.equal(options.method, undefined)
    return Response.json({ content: legacyContent(), updatedAt: 'fixture-version' })
  })
  const result = await loadAdminWebsiteContent()
  assert.equal(fetch.mock.callCount(), 1)
  assert.equal(result.updatedAt, 'fixture-version')
  assert.equal(result.content.shell.terminalEasterEggs.retired, undefined)
  assert.equal(result.content.shell.easterEggAliases.oldAlias, undefined)
})

test('raw drafts and backup preparation use the same supported terminal content', () => {
  const source = legacyContent()
  const sections = [{ id: 'shell', label: 'Shell', path: ['shell'] }]
  const result = applyRawDrafts(source, { shell: JSON.stringify(source.shell) }, sections)
  assert.deepEqual(result, normalizeTerminalEggContent(source))
  assert.ok(source.shell.terminalEasterEggs.retired)
})

test('bundled terminal data contains only active entries and no retired project pixel maps', async () => {
  const content = JSON.parse(await readFile(new URL('../src/data/websiteContent.json', import.meta.url)))
  assert.equal(normalizeTerminalEggContent(content), content)
  assert.deepEqual(Object.keys(content.shell.terminalEasterEggs).sort(), ['eggs', 'glitch', 'pantheon', 'runner', 'samurai', 'wakeup'])
  assert.equal(content.shell.pixelArtMaps, undefined)
})
