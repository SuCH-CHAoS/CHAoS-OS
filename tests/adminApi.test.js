import assert from 'node:assert/strict'
import test from 'node:test'
import { AdminApiError, requestAdminApi } from '../src/services/adminApi.js'
import {
  loadAdminWebsiteContent,
  saveRemoteWebsiteContent,
  signInAdmin,
  uploadWebsiteAsset
} from '../src/services/websiteContentRemote.js'

const content = Object.fromEntries(['desktop', 'about', 'socials', 'applications', 'shell', 'arcade'].map(key => [key, {}]))

test('expired content and upload sessions retain HTTP status and a recoverable message', async t => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ error: 'Admin authentication is required.' }, { status: 401 }))
  for (const [path, method] of [['/__chaos-admin/content', 'PUT'], ['/__chaos-admin/assets', 'POST']]) {
    await assert.rejects(requestAdminApi(path, { method }), error => {
      assert.ok(error instanceof AdminApiError)
      assert.equal(error.status, 401)
      assert.match(error.message, /Sign in again/)
      assert.match(error.message, /pending edits are kept/)
      return true
    })
  }
})

test('invalid sign-in keeps its credential error instead of claiming an expired session', async t => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ error: 'Sign-in failed.' }, { status: 401 }))
  await assert.rejects(signInAdmin('admin@example.test', 'wrong'), { message: 'Sign-in failed.', status: 401 })
})

test('service errors retain safe server messages and error codes', async t => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ error: 'Content service is not configured.', code: 'FIXTURE' }, { status: 503 }))
  await assert.rejects(saveRemoteWebsiteContent(content), { status: 503, code: 'FIXTURE', message: 'Content service is not configured.' })
})

test('HTML failures never expose proxy pages or look like a successful save', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response('<html>private provider details</html>', { status: 502 }))
  await assert.rejects(saveRemoteWebsiteContent(content), error => {
    assert.equal(error.status, 502)
    assert.match(error.message, /HTTP 502/)
    assert.equal(error.message.includes('private provider details'), false)
    return true
  })
})

test('network failures keep drafts recoverable while cancellation stays cancellable', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => { throw new TypeError('Failed to fetch') })
  await assert.rejects(saveRemoteWebsiteContent(content), /Check your connection/)
  fetch.mock.mockImplementation(async () => { throw new DOMException('Aborted', 'AbortError') })
  await assert.rejects(loadAdminWebsiteContent(), { name: 'AbortError' })
})

test('authenticated content reads accept an empty database without posting a fallback', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async (path, options) => {
    assert.equal(path, '/__chaos-admin/content')
    assert.equal(options.method, undefined)
    assert.equal(options.credentials, 'same-origin')
    return Response.json({ content: null, updatedAt: null })
  })
  assert.deepEqual(await loadAdminWebsiteContent(), { content: null, updatedAt: null })
  assert.equal(fetch.mock.callCount(), 1)
})

test('malformed read and save responses cannot be accepted as saved content', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ content: {} }))
  await assert.rejects(loadAdminWebsiteContent(), /Saved content is incomplete/)
  await assert.rejects(saveRemoteWebsiteContent(content), /save response is incomplete/)
  fetch.mock.mockImplementation(async () => new Response('<html>not an API</html>'))
  await assert.rejects(saveRemoteWebsiteContent(content), /invalid response/)
})

test('saves send only the deliberate draft through the cookie-protected content endpoint', async t => {
  t.mock.method(globalThis, 'fetch', async (path, options) => {
    assert.equal(path, '/__chaos-admin/content')
    assert.equal(options.method, 'PUT')
    assert.equal(options.credentials, 'same-origin')
    assert.deepEqual(JSON.parse(options.body), content)
    assert.equal(options.headers.Authorization, undefined)
    return Response.json({ content, updatedAt: 'fixture-time' })
  })
  assert.deepEqual(await saveRemoteWebsiteContent(content), content)
})

test('incomplete content is rejected without making any request', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => { throw new Error('Must not be called') })
  await assert.rejects(saveRemoteWebsiteContent({}), /incomplete/)
  assert.equal(fetch.mock.callCount(), 0)
})

test('GIF and CV uploads pass cancellation and retain the existing upload contract', async t => {
  const controller = new AbortController()
  t.mock.method(globalThis, 'fetch', async (path, options) => {
    assert.equal(path, '/__chaos-admin/assets')
    assert.equal(options.method, 'POST')
    assert.equal(options.signal, controller.signal)
    assert.equal(options.credentials, 'same-origin')
    assert.equal(options.body.get('folder'), 'about')
    assert.ok(options.body.get('file') instanceof File)
    return Response.json({ publicUrl: '/content-assets/about/fixture' })
  })
  for (const [name, type] of [['profile.gif', 'image/gif'], ['cv.pdf', 'application/pdf']]) {
    assert.equal(await uploadWebsiteAsset(new File(['fixture'], name, { type }), 'about', { signal: controller.signal }), '/content-assets/about/fixture')
  }
})
