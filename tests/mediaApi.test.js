import assert from 'node:assert/strict'
import test from 'node:test'
import { createAdminSession } from '../cloudflare/admin.js'
import * as media from '../functions/__chaos-admin/media.js'
import * as content from '../functions/__chaos-admin/content.js'

const secrets = { CHAOS_ADMIN_SESSION_SECRET: 'test-only-media-session-secret' }
const fixture = Object.fromEntries(['desktop', 'about', 'socials', 'applications', 'shell', 'arcade'].map(key => [key, {}]))
async function request(query = '', options = {}) {
  const token = await createAdminSession(secrets)
  return new Request(`https://example.test/__chaos-admin/media${query}`, { ...options, headers: { ...options.headers, Cookie: `chaos_admin=${token}` } })
}

test('media inventory, reads, restores and pruning all reject unauthenticated requests before storage access', async () => {
  const context = { request: new Request('https://example.test/__chaos-admin/media'), env: { ...secrets, CHAOS_ASSETS: new Proxy({}, { get: () => { throw new Error('must not touch storage') } }) } }
  for (const handler of [media.onRequestGet, media.onRequestPut, media.onRequestDelete]) assert.equal((await handler(context)).status, 401)
})

test('authenticated inventory retains pagination, metadata and private no-store responses', async () => {
  const req = await request('?cursor=page-two')
  const response = await media.onRequestGet({ request: req, env: { ...secrets, CHAOS_ASSETS: { list: async options => {
    assert.equal(options.cursor, 'page-two')
    assert.equal(options.limit, 200)
    return { objects: [{ key: 'about/a.gif', size: 3, httpEtag: '"a"', httpMetadata: { contentType: 'image/gif' } }], truncated: true, cursor: 'page-three' }
  } } } })
  assert.deepEqual(await response.json(), { version: 1, objects: [{ key: 'about/a.gif', size: 3, etag: '"a"', type: 'image/gif' }], cursor: 'page-three' })
  assert.equal(response.headers.get('Cache-Control'), 'no-store')
})

test('media reads stream the original GIF bytes behind authentication', async () => {
  const response = await media.onRequestGet({ request: await request('?key=about%2Fa.gif'), env: { ...secrets, CHAOS_ASSETS: { get: async key => {
    assert.equal(key, 'about/a.gif')
    return { body: 'gif-bytes', httpEtag: '"fixture"', httpMetadata: { contentType: 'image/gif' } }
  } } } })
  assert.equal(await response.text(), 'gif-bytes')
  assert.equal(response.headers.get('Content-Type'), 'image/gif')
  assert.equal(response.headers.get('Cache-Control'), 'no-store')
})

test('restoring media is create-only and rejects stale immutable keys', async () => {
  for (const exists of [false, true]) {
    const req = await request('?key=about/a.gif', { method: 'PUT', headers: { 'Content-Type': 'image/gif', 'Content-Length': '3' }, body: 'GIF' })
    const response = await media.onRequestPut({ request: req, env: { ...secrets, CHAOS_ASSETS: { put: async (key, bytes, options) => {
      assert.equal(key, 'about/a.gif')
      assert.equal(new TextDecoder().decode(bytes), 'GIF')
      assert.equal(options.onlyIf.get('If-None-Match'), '*')
      return exists ? null : { httpEtag: '"new"' }
    } } } })
    assert.equal(response.status, exists ? 409 : 200)
  }
})

test('unsafe keys, unsupported media and oversized restore requests cannot reach R2', async () => {
  for (const [key, type, size] of [['../a.gif', 'image/gif', '3'], ['+/a.gif', 'image/gif', '3'], ['a.html', 'text/html', '3'], ['a.gif', 'image/gif', '12582913']]) {
    const req = await request(`?key=${encodeURIComponent(key)}`, { method: 'PUT', headers: { 'Content-Type': type, 'Content-Length': size }, body: 'GIF' })
    assert.equal((await media.onRequestPut({ request: req, env: { ...secrets, CHAOS_ASSETS: { put: () => { throw new Error('must not write') } } } })).status, 400)
  }
})

test('pruning refuses referenced files and changed ETags but permits explicitly matched unused files', async () => {
  for (const [referenced, changed, status] of [[true, false, 409], [false, true, 409], [false, false, 200]]) {
    let deleted = 0
    const data = { ...fixture, about: { description: '100% fictional test', image: referenced ? '/content-assets/about/a.gif' : '' } }
    const req = await request('?key=about/a.gif', { method: 'DELETE', headers: { 'If-Match': '"old"' } })
    const response = await media.onRequestDelete({ request: req, env: {
      ...secrets,
      CHAOS_CONTENT_DB: { prepare: () => ({ bind: () => ({ first: async () => ({ content: JSON.stringify(data) }) }) }) },
      CHAOS_ASSETS: { head: async () => ({ httpEtag: changed ? '"changed"' : '"old"' }), delete: async () => { deleted++ } }
    } })
    assert.equal(response.status, status)
    assert.equal(deleted, status === 200 ? 1 : 0)
  }
})

test('content sync uses an atomic version guard without changing ordinary dashboard saves', async () => {
  for (const changes of [0, 1]) {
    const req = await request('', { method: 'PUT', body: JSON.stringify(fixture), headers: { 'If-Match': '"previous-version"' } })
    const response = await content.onRequestPut({ request: req, env: { ...secrets, CHAOS_CONTENT_DB: { prepare: sql => {
      assert.match(sql, /SELECT \?, \?, \? WHERE/)
      return { bind: (...values) => {
        assert.equal(values.at(-1), 'previous-version')
        return { run: async () => ({ meta: { changes } }) }
      } }
    } } } })
    assert.equal(response.status, changes ? 200 : 409)
  }
})

test('pruning resolves public relative media paths from the site root and ignores historical import metadata', async () => {
  for (const [image, historyOnly] of [
    ['content-assets/about/a.gif', false], ['./content-assets/about/a.gif', false],
    ['../content-assets/about/a.gif', false], ['/content-assets/about/new.gif', true]
  ]) {
    let deleted = 0
    const data = { ...fixture, shell: { projects: [{ imagePath: image, repositoryImport: { fields: { imagePath: '/content-assets/about/a.gif' } } }] } }
    const req = await request('?key=about/a.gif', { method: 'DELETE', headers: { 'If-Match': '"old"' } })
    const response = await media.onRequestDelete({ request: req, env: {
      ...secrets,
      CHAOS_CONTENT_DB: { prepare: () => ({ bind: () => ({ first: async () => ({ content: JSON.stringify(data) }) }) }) },
      CHAOS_ASSETS: { head: async () => ({ httpEtag: '"old"' }), delete: async () => { deleted++ } }
    } })
    assert.equal(response.status, historyOnly ? 200 : 409, image)
    assert.equal(deleted, historyOnly ? 1 : 0)
  }
})
