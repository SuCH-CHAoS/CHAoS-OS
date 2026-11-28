import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { createServer } from 'vite'
import { chaosAdminContentApi } from '../vite.config.js'

test('local repository reads and media uploads require a loopback session and write only inside the temporary project', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'chaos-import-test-'))
  const server = await createServer({ configFile: false, root, envFile: false, server: { host: '127.0.0.1', port: 0 }, plugins: [chaosAdminContentApi('test-local-passphrase')] })
  const networkFetch = globalThis.fetch
  let githubCalls = 0
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (String(url).startsWith('https://api.github.com/')) {
      githubCalls++
      return Response.json({ private: true, name: 'fixture' })
    }
    return networkFetch(url, options)
  })
  try {
    await server.listen()
    const origin = `http://127.0.0.1:${server.httpServer.address().port}`
    const repository = '/__chaos-admin/repository?url=https%3A%2F%2Fgithub.com%2Ffixture%2Fproject'
    assert.equal((await fetch(origin + repository)).status, 401)
    assert.equal(githubCalls, 0)
    assert.equal((await fetch(origin + '/__chaos-admin/session')).status, 401)
    const signIn = passphrase => fetch(origin + '/__chaos-admin/session', { method: 'POST', body: JSON.stringify({ passphrase }) })
    assert.equal((await signIn('wrong-passphrase')).status, 401)
    assert.equal((await signIn({ invalid: true })).status, 401)
    const session = await fetch(origin + '/__chaos-admin/session', { method: 'POST', body: JSON.stringify({ passphrase: 'test-local-passphrase' }) })
    const { token } = await session.json()
    assert.ok(token)
    const headers = { Authorization: `Bearer ${token}` }
    assert.deepEqual(await (await fetch(origin + '/__chaos-admin/session', { headers })).json(), { authenticated: true })
    assert.equal((await fetch(origin + repository, { headers })).status, 400)
    assert.equal(githubCalls, 1)
    const form = new FormData()
    form.set('file', new File(['GIF89a'], 'preview.gif', { type: 'image/gif' }))
    form.set('folder', 'shell/repository')
    assert.equal((await fetch(origin + '/__chaos-admin/assets', { method: 'POST', body: form })).status, 401)
    const upload = await fetch(origin + '/__chaos-admin/assets', { method: 'POST', headers, body: form })
    assert.equal(upload.status, 200)
    const { publicUrl } = await upload.json()
    assert.match(publicUrl, /^\/content-assets\/shell\/repository\/[a-f0-9-]+-preview\.gif$/)
    assert.equal(await readFile(path.join(root, 'public', publicUrl), 'utf8'), 'GIF89a')
    for (const [name, bytes] of [
      ['unknown-type.gif', 'GIF89a'], ['unknown-type.webp', 'RIFF0000WEBP'],
      ['unknown-type.apng', new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])]
    ]) {
      const unknownType = new FormData()
      unknownType.set('file', new File([bytes], name))
      assert.equal((await fetch(origin + '/__chaos-admin/assets', { method: 'POST', headers, body: unknownType })).status, 200)
    }
    const unsafe = new FormData()
    unsafe.set('file', new File(['<svg onload="alert(1)"/>'], 'bad.svg', { type: 'image/svg+xml' }))
    assert.equal((await fetch(origin + '/__chaos-admin/assets', { method: 'POST', headers, body: unsafe })).status, 400)

    const content = Object.fromEntries(['desktop', 'about', 'socials', 'applications', 'shell', 'arcade'].map(key => [key, {}]))
    const contentPath = path.join(root, 'src', 'data', 'websiteContent.json')
    await mkdir(path.dirname(contentPath), { recursive: true })
    await writeFile(contentPath, JSON.stringify(content))
    const changed = { ...content, about: { test: 'An intentional temporary test edit' } }
    assert.equal((await fetch(origin + '/__chaos-admin/content', { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(changed) })).status, 200)
    assert.deepEqual(JSON.parse(await readFile(contentPath, 'utf8')), changed)
    for (const body of ['not JSON', '{}', '[]', JSON.stringify({ ...content, about: null })]) {
      assert.equal((await fetch(origin + '/__chaos-admin/content', { method: 'POST', headers, body })).status, 400)
      assert.deepEqual(JSON.parse(await readFile(contentPath, 'utf8')), changed, 'invalid content cannot replace the saved file')
    }

    assert.equal((await fetch(origin + '/__chaos-admin/session', { method: 'DELETE', headers })).status, 200)
    assert.equal((await fetch(origin + repository, { headers })).status, 401)
    assert.equal((await fetch(origin + '/__chaos-admin/content', { method: 'POST', headers, body: JSON.stringify(content) })).status, 401)
    assert.deepEqual(JSON.parse(await readFile(contentPath, 'utf8')), changed, 'revoked sessions cannot save')

    const fresh = await (await signIn('test-local-passphrase')).json()
    const date = Date.now()
    const clock = t.mock.method(Date, 'now', () => date + 31 * 60 * 1000)
    try {
      assert.equal((await fetch(origin + '/__chaos-admin/session', { headers: { Authorization: `Bearer ${fresh.token}` } })).status, 401)
    } finally { clock.mock.restore() }
  } finally {
    await server.close()
    assert.equal(path.dirname(path.resolve(root)), path.resolve(tmpdir()))
    assert.ok(path.basename(root).startsWith('chaos-import-test-'))
    await rm(root, { recursive: true, force: true })
  }
})

test('missing local configuration returns setup guidance, never a fake session', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'chaos-import-test-'))
  const server = await createServer({ configFile: false, root, envFile: false, server: { host: '127.0.0.1', port: 0 }, plugins: [chaosAdminContentApi()] })
  try {
    await server.listen()
    const origin = `http://127.0.0.1:${server.httpServer.address().port}`
    const response = await fetch(origin + '/__chaos-admin/session', { method: 'POST', body: JSON.stringify({ passphrase: 'anything' }) })
    assert.equal(response.status, 503)
    const payload = await response.json()
    assert.equal(payload.code, 'LOCAL_ADMIN_NOT_CONFIGURED')
    assert.match(payload.error, /CHAOS_ADMIN_PASSPHRASE/)
    assert.equal(payload.token, undefined)
  } finally {
    await server.close()
    assert.equal(path.dirname(path.resolve(root)), path.resolve(tmpdir()))
    assert.ok(path.basename(root).startsWith('chaos-import-test-'))
    await rm(root, { recursive: true, force: true })
  }
})
