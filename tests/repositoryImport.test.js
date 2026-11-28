import assert from 'node:assert/strict'
import test from 'node:test'
import { applyRepositoryFields, buildRepositoryFields, extractReadmeDetails, extractRepositoryVisuals, parseRepositoryUrl, repositoryAssetPath, shouldSelectImportedField } from '../src/shared/repositoryImport.js'
import { importRepository, RepositoryImportError } from '../cloudflare/repository.js'
import { createAdminSession } from '../cloudflare/admin.js'
import { onRequestGet } from '../functions/__chaos-admin/repository.js'
import { loadRepository, loadRepositoryVisual } from '../src/services/repositoryImport.js'

const commit = 'a'.repeat(40)
const repository = parseRepositoryUrl('https://github.com/fixture-owner/packet-scope')
const markdown = `# Packet Scope

A packet inspection utility that turns recorded network traffic into readable reports.

## Features
- Inspect packet headers without modifying the capture.
- Export filtered capture summaries.

## Tech Stack
- Python
- Scapy

## Platforms
- Linux
- Windows

![CHAoS preview](docs/packet%20preview.svg)
![Screenshot](docs/screen.png)

## Installation
Run the setup instructions. This must not become the project description.
`
const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect x="0" y="10" width="8" height="8" fill="white"><animate attributeName="x" values="0;48;0" dur="3s" repeatCount="indefinite"/></rect></svg>'
const file = (text, path = 'README.md') => ({ path, encoding: 'base64', size: text.length, content: btoa(text) })

function fixtureFetcher({ missingReadme = false, privateRepo = false, asset = svg, assetHeaders = {} } = {}) {
  const calls = []
  const fetcher = async (url, options) => {
    calls.push({ url, options })
    const parsed = new URL(url)
    assert.equal(options.redirect, 'error')
    if (parsed.hostname === 'raw.githubusercontent.com') {
      assert.equal(options.headers?.Authorization, undefined)
      return new Response(asset, { headers: assetHeaders })
    }
    assert.equal(parsed.hostname, 'api.github.com')
    const path = parsed.pathname
    if (path.endsWith('/commits/main')) return Response.json({ sha: commit })
    if (path.endsWith('/languages')) return Response.json({ Python: 2000, Shell: 100 })
    if (path.endsWith('/readme')) return missingReadme ? new Response('', { status: 404 }) : Response.json(file(markdown))
    if (path.endsWith('/contents')) return Response.json([{ type: 'file', name: 'requirements.txt' }])
    if (path.endsWith('/contents/requirements.txt')) return Response.json(file('scapy>=2.5\npytest>=8\n', 'requirements.txt'))
    assert.equal(path, '/repos/fixture-owner/packet-scope')
    return Response.json({ name: 'packet-scope', private: privateRepo, default_branch: 'main', description: '', topics: ['networking'], homepage: 'javascript:alert(1)' })
  }
  return { calls, fetcher }
}

const importRequest = (query = '') => new Request(`https://example.test/__chaos-admin/repository?url=${encodeURIComponent(repository.url)}${query}`)

test('repository URLs accept root links only, never credentials, alternative hosts or arbitrary fetch targets', () => {
  assert.deepEqual(parseRepositoryUrl(' https://github.com/fixture-owner/packet-scope.git/ '), repository)
  for (const url of ['http://github.com/a/b', 'https://github.com:444/a/b', 'https://user:password@github.com/a/b', 'https://github.com.evil.test/a/b', 'https://127.0.0.1/a/b', 'file:///a/b', 'javascript:alert(1)', 'https://github.com/a/b/tree/main', 'https://github.com/a/b?x=1', 'https://github.com/a/b#readme', 'https://github.com/a/%2f..', 'https://github.com/a']) assert.throws(() => parseRepositoryUrl(url))
})

test('README extraction keeps introductions and explicit sections, not installation or fenced instructions', () => {
  const details = extractReadmeDetails(markdown + '\n```markdown\n## Features\n- Invented feature from a code example\n```\n')
  assert.match(details.paragraphs[0], /packet inspection utility/)
  assert.equal(details.paragraphs.some(value => value.includes('setup')), false)
  assert.equal(details.features.length, 2)
  assert.deepEqual(details.technologies, ['Python', 'Scapy'])
  assert.deepEqual(details.platforms, ['Linux', 'Windows'])
  assert.deepEqual(extractReadmeDetails('# Name\n\n## Tech Stack\nReact, Vite, CSS\n').technologies, ['React', 'Vite', 'CSS'])
  assert.deepEqual(extractReadmeDetails('## Tech Stack\n| Technology | Role |\n| --- | --- |\n| React | Components, windows, and interactions. |\n| Python | A language. |').technologies, ['React', 'Python'])
  assert.deepEqual(extractReadmeDetails('## Tech Stack\nReact\n\nThere is no runtime conversion dependency.\n').technologies, ['React'])
})

test('README blank lines, unfinished comments and long fences cannot cause repeated scans or import code examples', () => {
  const started = performance.now()
  const blank = '\n'.repeat(32768)
  assert.deepEqual(extractReadmeDetails(blank).features, [])
  assert.deepEqual(extractRepositoryVisuals(blank, repository, commit, 'main'), [])
  const fenced = '\x60'.repeat(16384) + '\n![CHAoS preview](example.gif)\n'
  assert.deepEqual(extractRepositoryVisuals(fenced, repository, commit, 'main'), [])
  assert.deepEqual(extractRepositoryVisuals('<!--'.repeat(16384) + '![CHAoS preview](example.gif)', repository, commit, 'main'), [])
  assert.ok(performance.now() - started < 1000, 'README cleanup must not tie up the request worker')
  assert.deepEqual(extractRepositoryVisuals('~~~md\n![Example](example.gif)\n~~~~\n![CHAoS preview](actual.gif)', repository, commit, 'main').map(item => item.path), ['actual.gif'])
})

test('README artwork finds the marked image, resolves relative paths, and never accepts external hosts', () => {
  const visuals = extractRepositoryVisuals(markdown, repository, commit, 'main', 'README.md')
  assert.equal(visuals[0].path, 'docs/packet preview.svg')
  assert.equal(visuals[0].marked, true)
  assert.equal(visuals[0].type, 'image/svg+xml')
  assert.equal(repositoryAssetPath('../image.webp', repository, commit, 'main', 'docs/README.md'), 'image.webp')
  assert.equal(repositoryAssetPath('https://github.com/fixture-owner/packet-scope/blob/main/docs/art.apng?raw=true', repository, commit, 'main'), 'docs/art.apng')
  assert.equal(repositoryAssetPath(`https://raw.githubusercontent.com/fixture-owner/packet-scope/${commit}/art.gif`, repository, commit, 'main'), 'art.gif')
  for (const path of ['https://evil.test/art.gif', '//evil.test/art.gif', 'data:image/svg+xml,abc', '../../art.gif', '%252fsecret.gif', '/+/secret.gif', '/.git/secret.gif', 'art\\evil.gif']) assert.equal(repositoryAssetPath(path, repository, commit, 'main'), null)
  assert.deepEqual(extractRepositoryVisuals('```md\n![CHAoS preview](sample.gif)\n```\n![Badge](https://evil.test/badge.svg)', repository, commit, 'main'), [])
  const html = extractRepositoryVisuals('<img alt="CHAoS visual" src="./art.webp">', repository, commit, 'main')
  assert.equal(html[0].marked, true)
})

test('one explicit repository read extracts metadata, documented features and real dependencies without accessing storage', async () => {
  const { calls, fetcher } = fixtureFetcher()
  const result = await importRepository(importRequest(), { CHAOS_GITHUB_TOKEN: 'test-only-read-token', CHAOS_CONTENT_DB: new Proxy({}, { get() { throw new Error('must not read or write D1') } }), CHAOS_ASSETS: new Proxy({}, { get() { throw new Error('must not touch R2') } }) }, fetcher)
  assert.equal(result.title, 'Packet Scope')
  assert.equal(result.commit, commit)
  assert.match(result.summary, /packet inspection utility/)
  assert.ok(result.technologies.includes('Scapy'))
  assert.ok(result.technologies.includes('Python'))
  assert.equal(result.technologies.includes('React'), false)
  assert.equal(result.homepageUrl, '')
  assert.equal(result.features.length, 2)
  assert.equal(result.visuals[0].marked, true)
  assert.ok(calls.every(call => call.options.headers.Authorization === 'Bearer test-only-read-token'))
  assert.ok(!JSON.stringify(result).includes('test-only-read-token'))
  assert.ok(calls.filter(call => /readme|contents/.test(call.url)).every(call => call.url.includes(commit)))
})

test('missing README data stays missing and produces warnings instead of fictional fields', async () => {
  const { fetcher } = fixtureFetcher({ missingReadme: true })
  const result = await importRepository(importRequest(), {}, fetcher)
  assert.equal(result.summary, '')
  assert.deepEqual(result.features, [])
  assert.deepEqual(result.visuals, [])
  assert.ok(result.warnings.some(value => value.includes('No description')))
  assert.equal(Object.hasOwn(buildRepositoryFields(result, 'shell'), 'intro'), false)
})

test('private repositories and GitHub limits fail before any content can be imported', async () => {
  const fixture = fixtureFetcher({ privateRepo: true })
  await assert.rejects(importRepository(importRequest(), {}, fixture.fetcher), /Only public/)
  assert.equal(fixture.calls.length, 1)
  for (const status of [403, 429]) await assert.rejects(importRepository(importRequest(), {}, async () => new Response('', { status })), error => error instanceof RepositoryImportError && error.status === 429)
})

test('upstream API and artwork errors release their response bodies', async () => {
  let canceled = 0
  const failure = status => new Response(new ReadableStream({
    start(controller) { controller.enqueue(new TextEncoder().encode('Failure fixture')) },
    cancel() { canceled++ }
  }), { status })
  for (const status of [401, 403, 404, 429, 500]) {
    await assert.rejects(importRepository(importRequest(), {}, async () => failure(status)))
  }
  assert.equal(canceled, 5)
  const fixture = fixtureFetcher()
  await assert.rejects(importRepository(importRequest(`&commit=${commit}&asset=art.gif`), {}, (url, options) => (
    new URL(url).hostname === 'raw.githubusercontent.com' ? failure(404) : fixture.fetcher(url, options)
  )))
  assert.equal(canceled, 6)
})

test('selected artwork is pinned, byte-limited, script-free, and never receives an API token', async () => {
  const { calls, fetcher } = fixtureFetcher()
  const response = await importRepository(importRequest(`&commit=${commit}&asset=docs%2Fpacket%20preview.svg`), { CHAOS_GITHUB_TOKEN: 'test-only-read-token' }, fetcher)
  assert.equal(await response.text(), svg)
  assert.equal(response.headers.get('Content-Type'), 'image/svg+xml')
  assert.match(response.headers.get('Content-Security-Policy'), /sandbox/)
  assert.equal(response.headers.get('Cache-Control'), 'no-store')
  assert.ok(calls[1].url.endsWith(`/${commit}/docs/packet%20preview.svg`))
  const invalid = fixtureFetcher({ asset: '<svg><script>alert(1)</script></svg>' })
  await assert.rejects(importRepository(importRequest(`&commit=${commit}&asset=art.svg`), {}, invalid.fetcher), /not a supported image/)
  const large = fixtureFetcher({ assetHeaders: { 'Content-Length': '12582913' } })
  await assert.rejects(importRepository(importRequest(`&commit=${commit}&asset=art.svg`), {}, large.fetcher), /too large/)
  for (const query of ['&asset=art.html&commit='+commit, '&asset=art.svg&commit=main', '&asset=..%2Fart.svg&commit='+commit]) {
    const fixture = fixtureFetcher()
    await assert.rejects(importRepository(importRequest(query), {}, fixture.fetcher))
    assert.equal(fixture.calls.length, 1)
  }
})

test('repository import endpoints require a signed session before performing even a GitHub read', async t => {
  const secrets = { CHAOS_ADMIN_SESSION_SECRET: 'test-only-import-secret' }
  const mock = t.mock.method(globalThis, 'fetch', async () => { throw new Error('must not fetch') })
  const denied = await onRequestGet({ request: importRequest(), env: secrets })
  assert.equal(denied.status, 401)
  assert.equal(mock.mock.callCount(), 0)
  const token = await createAdminSession(secrets)
  const authorized = new Request(importRequest().url, { headers: { Cookie: `chaos_admin=${token}` } })
  const failure = await onRequestGet({ request: authorized, env: secrets })
  assert.equal(failure.status, 502)
  assert.equal((await failure.text()).includes('must not fetch'), false)
})

test('review/apply changes selected fields only, retains IDs and manual edits, and never clears absent data', () => {
  const data = { url: repository.url, commit, title: 'Imported project', summary: 'New summary', details: '', features: [], technologies: ['Python'], homepageUrl: '' }
  const fields = buildRepositoryFields(data, 'shell')
  const original = { id: 7, kind: 'projects', title: 'Manual title', intro: 'Original intro', details: 'Manual details', stack: 'Original stack', highlights: ['Keep this'], imagePath: '/existing.gif' }
  const applied = applyRepositoryFields(original, fields, ['intro', 'stack', 'details'], data, undefined, 'shell')
  assert.equal(applied.title, 'Manual title')
  assert.equal(applied.intro, 'New summary')
  assert.equal(applied.stack, 'Python')
  assert.equal(applied.details, 'Manual details')
  assert.deepEqual(applied.highlights, ['Keep this'])
  assert.equal(applied.id, 7)
  assert.equal(applied.imagePath, '/existing.gif')
  assert.equal(original.intro, 'Original intro')
  assert.equal(shouldSelectImportedField(applied, 'intro'), true)
  assert.equal(shouldSelectImportedField({ ...applied, intro: 'Hand-edited later' }, 'intro'), false)
})

test('Applications preview import preserves manual screenshots; Arcade fields are grounded in supplied metadata', () => {
  const data = { url: repository.url, commit, title: 'Project', summary: 'Summary', features: ['A documented feature'], technologies: ['Godot'], engine: 'Godot', platforms: ['Linux'] }
  const original = { id: 'project', screenshots: [{ id: 'manual', imagePath: '/manual.png' }, { id: 'old', source: 'repository', imagePath: '/old.gif' }] }
  const applied = applyRepositoryFields(original, buildRepositoryFields(data, 'applications'), ['name'], data, '/content-assets/new.webp', 'applications')
  assert.equal(applied.screenshots.length, 2)
  assert.equal(applied.screenshots[0], original.screenshots[0])
  assert.equal(applied.screenshots[1].imagePath, '/content-assets/new.webp')
  assert.equal(applied.id, 'project')
  assert.equal(buildRepositoryFields(data, 'arcade').engine, 'Godot')
  assert.deepEqual(buildRepositoryFields(data, 'arcade').technical, ['A documented feature'])
})

test('client import requests retain cancellation and session errors; malformed results and HTML cannot become artwork', async t => {
  const controller = new AbortController()
  const fetch = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(options.credentials, 'same-origin')
    assert.equal(options.signal, controller.signal)
    assert.equal(options.headers.Authorization, 'Bearer test-local-token')
    assert.ok(url.startsWith('/__chaos-admin/repository?'))
    return Response.json({ error: 'Denied' }, { status: 401 })
  })
  await assert.rejects(loadRepository(repository.url, { signal: controller.signal, token: 'test-local-token' }), { status: 401 })
  fetch.mock.mockImplementation(async () => Response.json({ url: repository.url, commit }))
  await assert.rejects(loadRepository(repository.url), /incomplete/)
  fetch.mock.mockImplementation(async () => new Response('<html>not an image</html>', { headers: { 'Content-Type': 'text/html' } }))
  await assert.rejects(loadRepositoryVisual({ url: repository.url, commit }, { path: 'art.gif' }), /not a supported image/)
})
