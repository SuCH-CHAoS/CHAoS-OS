import assert from 'node:assert/strict'
import test from 'node:test'
import { getLocalAdminSession, signInLocalAdmin, signOutLocalAdmin } from '../src/windows/admin/adminSession.js'

test('local sign-in exchanges only a passphrase for a real server token', async t => {
  const controller = new AbortController()
  t.mock.method(globalThis, 'fetch', async (path, options) => {
    assert.equal(path, '/__chaos-admin/session')
    assert.equal(options.method, 'POST')
    assert.equal(options.signal, controller.signal)
    assert.deepEqual(JSON.parse(options.body), { passphrase: 'test-only-passphrase' })
    return Response.json({ ok: true, token: 'test-only-server-token' })
  })
  assert.equal(await signInLocalAdmin('test-only-passphrase', { signal: controller.signal }), 'test-only-server-token')
})

test('local configuration failures and invalid credentials cannot create a client session', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ error: 'Configure CHAOS_ADMIN_PASSPHRASE', code: 'LOCAL_ADMIN_NOT_CONFIGURED' }, { status: 503 }))
  await assert.rejects(signInLocalAdmin('test-only-passphrase'), { status: 503, code: 'LOCAL_ADMIN_NOT_CONFIGURED' })
  fetch.mock.mockImplementation(async () => Response.json({ error: 'Local passphrase rejected' }, { status: 401 }))
  await assert.rejects(signInLocalAdmin('wrong'), { status: 401, message: 'Local passphrase rejected' })
  fetch.mock.mockImplementation(async () => Response.json({ ok: true }))
  await assert.rejects(signInLocalAdmin('wrong'), /did not return a session/)
})

test('local validation and sign-out carry the bearer token, and entry placeholders are not sessions', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async (path, options) => {
    assert.equal(path, '/__chaos-admin/session')
    assert.equal(options.headers.Authorization, 'Bearer test-only-server-token')
    return Response.json(options.method === 'DELETE' ? { ok: true } : { authenticated: true })
  })
  assert.equal(await getLocalAdminSession(''), null)
  assert.equal(await getLocalAdminSession('cloudflare-control-desk'), null)
  assert.equal(fetch.mock.callCount(), 0)
  assert.deepEqual(await getLocalAdminSession('test-only-server-token'), { authenticated: true })
  await signOutLocalAdmin('test-only-server-token')
  assert.equal(fetch.mock.calls.at(-1).arguments[1].method, 'DELETE')
  fetch.mock.mockImplementation(async () => Response.json({ error: 'Expired' }, { status: 401 }))
  await assert.rejects(getLocalAdminSession('test-only-server-token'), { status: 401 })
})
