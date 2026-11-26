import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import test from 'node:test'
import {
  createAdminCookie,
  createAdminSession,
  hasValidAdminCredentials,
  hasValidAdminSession,
  hasWebsiteContentShape
} from '../cloudflare/admin.js'
import * as publicContent from '../functions/api/content.js'
import * as adminContent from '../functions/__chaos-admin/content.js'
import * as session from '../functions/__chaos-admin/session.js'
import * as assets from '../functions/__chaos-admin/assets.js'
import * as contentAsset from '../functions/content-assets/[[path]].js'

const env = {
  CHAOS_ADMIN_EMAIL: 'admin@example.test',
  CHAOS_ADMIN_PASSWORD: 'test-only-password',
  CHAOS_ADMIN_SESSION_SECRET: 'test-only-session-signing-secret'
}
const content = Object.fromEntries(['desktop', 'about', 'socials', 'applications', 'shell', 'arcade'].map(key => [key, {}]))

async function authorizedRequest(path, options = {}) {
  const token = await createAdminSession(env)
  return new Request(`https://example.test${path}`, {
    ...options,
    headers: { ...options.headers, Cookie: `chaos_admin=${token}` }
  })
}

function databaseStub(record = null) {
  const calls = []
  return {
    calls,
    prepare(sql) {
      calls.push({ sql })
      return {
        bind(...values) {
          calls.at(-1).values = values
          return {
            first: async () => record,
            run: async () => { calls.at(-1).write = true }
          }
        }
      }
    }
  }
}

test('content shape validation preserves required sections and accepts empty section objects', () => {
  assert.equal(hasWebsiteContentShape(content), true)
  for (const invalid of [null, [], false, {}, { ...content, desktop: [] }, { ...content, about: null }]) {
    assert.equal(hasWebsiteContentShape(invalid), false)
  }
})

test('shared content reads retain the public validation and authenticated repair view', async () => {
  const incomplete = { repairable: true }
  const record = { content: JSON.stringify(incomplete), updated_at: '2026-11-26T00:00:00.000Z' }
  const database = databaseStub(record)
  const publicResponse = await publicContent.onRequestGet({ env: { CHAOS_CONTENT_DB: database } })
  assert.equal(publicResponse.status, 500)
  const request = await authorizedRequest('/__chaos-admin/content')
  const adminResponse = await adminContent.onRequestGet({ request, env: { ...env, CHAOS_CONTENT_DB: database } })
  assert.equal(adminResponse.status, 200)
  assert.deepEqual(await adminResponse.json(), { content: incomplete, updatedAt: record.updated_at })
  assert.equal(database.calls.length, 2)
  for (const call of database.calls) {
    assert.equal(call.sql, 'SELECT content, updated_at FROM website_content WHERE id = ? LIMIT 1')
    assert.deepEqual(call.values, ['main'])
    assert.equal(call.write, undefined)
  }
})

test('an authenticated read of an empty database never seeds content', async () => {
  const database = databaseStub()
  const request = await authorizedRequest('/__chaos-admin/content')
  const response = await adminContent.onRequestGet({ request, env: { ...env, CHAOS_CONTENT_DB: database } })
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { content: null, updatedAt: null })
  assert.equal(database.calls.length, 1)
  assert.equal(database.calls[0].write, undefined)
})

test('admin credentials require configured server values and keep email normalization', async () => {
  assert.equal(await hasValidAdminCredentials(' ADMIN@example.test ', env.CHAOS_ADMIN_PASSWORD, env), true)
  assert.equal(await hasValidAdminCredentials(env.CHAOS_ADMIN_EMAIL, 'incorrect', env), false)
  assert.equal(await hasValidAdminCredentials(env.CHAOS_ADMIN_EMAIL, env.CHAOS_ADMIN_PASSWORD, {}), false)
})

test('signed sessions reject missing, malformed, tampered, and expired cookies', async () => {
  const valid = await authorizedRequest('/__chaos-admin/content')
  assert.equal(await hasValidAdminSession(valid, env), true)
  assert.equal(await hasValidAdminSession(valid, {}), false)
  for (const token of ['', 'invalid', 'a.b.c', 'a.!']) {
    assert.equal(await hasValidAdminSession(new Request(valid.url, { headers: { Cookie: `chaos_admin=${token}` } }), env), false)
  }
  const original = valid.headers.get('Cookie').split('=')[1]
  const [payload, signature] = original.split('.')
  const tampered = Buffer.from(JSON.stringify({ sub: 'chaos-admin', exp: 9999999999 })).toString('base64url')
  assert.equal(await hasValidAdminSession(new Request(valid.url, { headers: { Cookie: `chaos_admin=${tampered}.${signature}` } }), env), false)
  const expired = Buffer.from(JSON.stringify({ sub: 'chaos-admin', exp: 1 })).toString('base64url')
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.CHAOS_ADMIN_SESSION_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const expiredSignature = Buffer.from(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(expired))).toString('base64url')
  assert.equal(await hasValidAdminSession(new Request(valid.url, { headers: { Cookie: `chaos_admin=${expired}.${expiredSignature}` } }), env), false)
  assert.ok(payload)
})

test('sign-in responses preserve HttpOnly cookies and never expose server credentials', async () => {
  const request = new Request('https://example.test/__chaos-admin/session', { method: 'POST', body: JSON.stringify({ email: env.CHAOS_ADMIN_EMAIL, password: env.CHAOS_ADMIN_PASSWORD }) })
  const response = await session.onRequestPost({ request, env })
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { authenticated: true })
  const cookie = response.headers.get('Set-Cookie')
  for (const flag of ['HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/__chaos-admin', 'Max-Age=1800']) assert.ok(cookie.includes(flag))
  assert.equal(createAdminCookie('fixture').includes(env.CHAOS_ADMIN_PASSWORD), false)
  assert.ok(session.onRequestDelete().headers.get('Set-Cookie').includes('Max-Age=0'))
})

test('unauthenticated writes cannot reach D1 or R2', async () => {
  const database = databaseStub()
  let uploads = 0
  const request = new Request('https://example.test/__chaos-admin/content', { method: 'PUT', body: JSON.stringify(content) })
  const context = { request, env: { ...env, CHAOS_CONTENT_DB: database, CHAOS_ASSETS: { put: async () => { uploads++ } } } }
  assert.equal((await adminContent.onRequestPut(context)).status, 401)
  assert.equal((await adminContent.onRequestGet(context)).status, 401)
  assert.equal((await assets.onRequestPost(context)).status, 401)
  assert.deepEqual(database.calls, [])
  assert.equal(uploads, 0)
})

test('an empty database is read-only and never publishes fallback content', async () => {
  const database = databaseStub()
  const response = await publicContent.onRequestGet({ env: { CHAOS_CONTENT_DB: database } })
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { content: null, updatedAt: null })
  assert.equal(database.calls.length, 1)
  assert.equal(database.calls[0].write, undefined)
  assert.equal(response.headers.get('Cache-Control'), 'no-store')
})

test('public content reads preserve the content response and configured ID', async () => {
  const database = databaseStub({ content: JSON.stringify(content), updated_at: 'fixture-time' })
  const response = await publicContent.onRequestGet({ env: { CHAOS_CONTENT_DB: database } })
  assert.deepEqual(await response.json(), { content, updatedAt: 'fixture-time' })
  assert.deepEqual(database.calls[0].values, ['main'])
  assert.equal((await publicContent.onRequestGet({ env: {} })).status, 503)
})

test('authenticated saves upsert the same row and reject incomplete content', async () => {
  const database = databaseStub()
  const request = await authorizedRequest('/__chaos-admin/content', { method: 'PUT', body: JSON.stringify(content) })
  const response = await adminContent.onRequestPut({ request, env: { ...env, CHAOS_CONTENT_DB: database } })
  assert.equal(response.status, 200)
  assert.deepEqual((await response.json()).content, content)
  assert.equal(database.calls[0].values[0], 'main')
  assert.equal(database.calls[0].values[1], JSON.stringify(content))
  assert.equal(database.calls[0].write, true)
  const invalid = await authorizedRequest('/__chaos-admin/content', { method: 'PUT', body: '{}' })
  assert.equal((await adminContent.onRequestPut({ request: invalid, env: { ...env, CHAOS_CONTENT_DB: database } })).status, 400)
  assert.equal(database.calls.length, 1)
})

test('GIF and CV uploads keep public paths and MIME types', async () => {
  for (const [name, type] of [['profile.gif', 'image/gif'], ['cv.pdf', 'application/pdf']]) {
    const form = new FormData()
    form.set('file', new File(['fixture'], name, { type }))
    form.set('folder', 'about')
    let stored
    const request = await authorizedRequest('/__chaos-admin/assets', { method: 'POST', body: form })
    const response = await assets.onRequestPost({ request, env: { ...env, CHAOS_ASSETS: { put: async (path, stream, metadata) => { stored = { path, stream, metadata } } } } })
    assert.equal(response.status, 200)
    assert.ok(stored.path.startsWith('about/'))
    assert.equal(stored.metadata.httpMetadata.contentType, type)
    assert.equal((await response.json()).publicUrl, `https://example.test/content-assets/${stored.path}`)
  }
})

test('uploads reject unsupported types and files over the existing 12 MB limit', async () => {
  for (const file of [new File(['script'], 'script.html', { type: 'text/html' }), new File([new Uint8Array(12 * 1024 * 1024 + 1)], 'large.png', { type: 'image/png' })]) {
    const form = new FormData()
    form.set('file', file)
    let writes = 0
    const request = await authorizedRequest('/__chaos-admin/assets', { method: 'POST', body: form })
    assert.equal((await assets.onRequestPost({ request, env: { ...env, CHAOS_ASSETS: { put: async () => { writes++ } } } })).status, 400)
    assert.equal(writes, 0)
  }
})

test('asset reads retain their immutable caching, ETag and content type', async () => {
  const response = await contentAsset.onRequestGet({ params: { path: ['about', 'profile.gif'] }, env: { CHAOS_ASSETS: { get: async path => {
    assert.equal(path, 'about/profile.gif')
    return { body: 'fixture', httpMetadata: { contentType: 'image/gif' }, httpEtag: 'fixture-etag' }
  } } } })
  assert.equal(response.headers.get('Content-Type'), 'image/gif')
  assert.equal(response.headers.get('ETag'), 'fixture-etag')
  assert.equal(response.headers.get('Cache-Control'), 'public, max-age=31536000, immutable')
  assert.equal(response.headers.get('X-Content-Type-Options'), 'nosniff')
})

test('invalid sign-ins never create a session cookie', async () => {
  for (const [body, status] of [['not json', 400], ['{}', 401], [JSON.stringify({ email: env.CHAOS_ADMIN_EMAIL, password: 'wrong' }), 401]]) {
    const request = new Request('https://example.test/__chaos-admin/session', { method: 'POST', body })
    const response = await session.onRequestPost({ request, env })
    assert.equal(response.status, status)
    assert.equal(response.headers.get('Set-Cookie'), null)
  }
})

test('malformed content and unavailable bindings preserve their failure responses', async () => {
  const database = databaseStub()
  const invalid = await authorizedRequest('/__chaos-admin/content', { method: 'PUT', body: 'not json' })
  assert.equal((await adminContent.onRequestPut({ request: invalid, env: { ...env, CHAOS_CONTENT_DB: database } })).status, 400)
  assert.deepEqual(database.calls, [])
  const request = await authorizedRequest('/__chaos-admin/content')
  assert.equal((await adminContent.onRequestGet({ request, env })).status, 503)
  assert.equal((await assets.onRequestPost({ request, env })).status, 503)
})

test('database failures return service errors without exposing exception details', async () => {
  const database = { prepare: () => { throw new Error('private binding failure') } }
  const request = await authorizedRequest('/__chaos-admin/content', { method: 'PUT', body: JSON.stringify(content) })
  for (const response of [
    await publicContent.onRequestGet({ env: { CHAOS_CONTENT_DB: database } }),
    await adminContent.onRequestGet({ request, env: { ...env, CHAOS_CONTENT_DB: database } }),
    await adminContent.onRequestPut({ request, env: { ...env, CHAOS_CONTENT_DB: database } })
  ]) {
    assert.equal(response.status, 503)
    assert.equal((await response.text()).includes('private binding failure'), false)
  }
})
