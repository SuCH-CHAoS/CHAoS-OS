import assert from 'node:assert/strict'
import test from 'node:test'
import { assetSecurityHeaders, getUploadContentType, isSafeAnimatedSvg, safeProjectUrl } from '../src/shared/projectVisual.js'
import { createAdminSession } from '../cloudflare/admin.js'
import { onRequestPost } from '../functions/__chaos-admin/assets.js'
import { onRequestPut } from '../functions/__chaos-admin/media.js'
import { onRequestGet as readPublicAsset } from '../functions/content-assets/[[path]].js'
import { hasStructuredSectionShape } from '../src/windows/admin/structuredSections.js'

const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect x="1" y="1" width="8" height="8" fill="#fff"><animate attributeName="x" values="1;50;1" dur="3s" repeatCount="indefinite"/></rect><text x="2" y="40">PIXEL &amp; PACKET</text></svg>'

test('image uploads with a missing Windows MIME type use validated signatures, not extensions alone', async () => {
  for (const [name, bytes, type] of [
    ['art.GIF', 'GIF89a', 'image/gif'],
    ['art.webp', 'RIFF0000WEBP', 'image/webp'],
    ['art.apng', new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), 'image/apng'],
    ['art.svg', svg, 'image/svg+xml']
  ]) {
    for (const declaredType of ['', 'application/octet-stream']) {
      assert.equal(await getUploadContentType(new File([bytes], name, { type: declaredType })), type)
    }
    assert.equal(await getUploadContentType(new File(['<html>not an image</html>'], name)), '')
  }
  assert.equal(await getUploadContentType(new File(['<svg onload="alert(1)"/>'], 'bad.svg')), '')
  assert.equal(await getUploadContentType(new File(['GIF89a'], 'art.gif', { type: 'text/html' })), '')
})

test('script-free animated SVG shapes and text are accepted without permitting executable or external content', () => {
  assert.equal(isSafeAnimatedSvg(svg), true)
  assert.equal(isSafeAnimatedSvg('<?xml version="1.0"?>' + svg), true)
  const unsafe = [
    '<svg onload="alert(1)"/>', '<svg><script>alert(1)</script></svg>',
    '<svg><foreignObject><iframe src="https://evil.test"/></foreignObject></svg>',
    '<svg><image href="https://evil.test/track"/></svg>', '<svg><style>@import "https://evil.test";</style></svg>',
    '<svg><rect style="fill:red"/></svg>', '<svg><use href="#cycle"/></svg>',
    '<!DOCTYPE svg [<!ENTITY remote SYSTEM "file:///private">]><svg/>',
    '<svg><animate attributeName="href" to="javascript:alert(1)"/></svg>',
    '<svg><animate attributeName="onload" to="alert(1)"/></svg>',
    '<svg><rect fill="url(https://evil.test/track)"/></svg>', '<svg><rect fill="u\\72l(https://evil.test)"/></svg>',
    '<svg><rect fill="&#117;rl(https://evil.test)"/></svg>', '<svg xmlns="https://evil.test"/>',
    '<svg><animate attributeName="opacity" begin="click"/></svg>', '<svg id="a" id="b"/>',
    '<svg><rect></svg>', '<svg/><svg/>', '<svg/><?xml-stylesheet href="https://evil.test"?>'
  ]
  for (const source of unsafe) assert.equal(isSafeAnimatedSvg(source), false, source)
  assert.equal(isSafeAnimatedSvg('<svg>' + '<rect/>'.repeat(2048) + '</svg>'), false)
  assert.equal(isSafeAnimatedSvg('<svg>' + 'a'.repeat(256 * 1024) + '</svg>'), false)
})

test('project links and artwork reject active schemes and protocol-relative hosts', () => {
  assert.equal(safeProjectUrl('/content-assets/project/a.svg', true), '/content-assets/project/a.svg')
  assert.equal(safeProjectUrl('https://example.test/demo'), 'https://example.test/demo')
  for (const value of ['javascript:alert(1)', 'data:image/svg+xml,abc', '//evil.test', '/\\evil.test', 'https://user:password@example.test', 'https://example.test/\nprivate']) assert.equal(safeProjectUrl(value, true), '')
  assert.match(assetSecurityHeaders('image/svg+xml')['Content-Security-Policy'], /sandbox; default-src 'none'/)
  assert.equal(assetSecurityHeaders('image/gif')['X-Content-Type-Options'], 'nosniff')
})

test('malformed SVG tags are rejected promptly without repeated scans', () => {
  const started = performance.now()
  assert.equal(isSafeAnimatedSvg('<svg>' + '<'.repeat(64 * 1024) + '</svg>'), false)
  assert.ok(performance.now() - started < 1000, 'Malformed SVG must not tie up the request worker')
  assert.equal(isSafeAnimatedSvg('<svg><text>valid text</text><'), false)
})

test('public SVG reads keep immutable caching while forbidding document scripts and external resources', async () => {
  const response = await readPublicAsset({ params: { path: ['projects', 'visual.svg'] }, env: { CHAOS_ASSETS: { get: async () => ({ body: svg, httpMetadata: { contentType: 'image/svg+xml' }, httpEtag: '"fixture"' }) } } })
  assert.equal(response.headers.get('Content-Type'), 'image/svg+xml')
  assert.equal(response.headers.get('Content-Security-Policy'), "sandbox; default-src 'none'; style-src 'none'")
  assert.equal(response.headers.get('X-Content-Type-Options'), 'nosniff')
  assert.match(response.headers.get('Cache-Control'), /immutable/)
  assert.equal(await response.text(), svg)
})

test('Shell project editors no longer require the retired pixel map collection', () => {
  const content = { shell: { projects: [{ highlights: [] }], networkingProjects: [] } }
  assert.equal(hasStructuredSectionShape('shell-projects', content), true)
  assert.equal(hasStructuredSectionShape('shell-networking', content), true)
})

test('SVG uploads and backup restores use the same validation; GIF/WebP/APNG are supported by the upload contract', async () => {
  const env = { CHAOS_ADMIN_SESSION_SECRET: 'test-only-svg-secret' }
  const cookie = `chaos_admin=${await createAdminSession(env)}`
  const writes = []
  env.CHAOS_ASSETS = { put: async (...args) => { writes.push(args); return { httpEtag: '"fixture"' } } }
  for (const [source, expected] of [[svg, 200], ['<svg onload="alert(1)"/>', 400]]) {
    const form = new FormData()
    form.set('file', new File([source], 'visual.svg', { type: 'image/svg+xml' }))
    const upload = await onRequestPost({ env, request: new Request('https://example.test/__chaos-admin/assets', { method: 'POST', headers: { Cookie: cookie }, body: form }) })
    assert.equal(upload.status, expected)
    const restore = await onRequestPut({ env, request: new Request('https://example.test/__chaos-admin/media?key=visual.svg', { method: 'PUT', headers: { Cookie: cookie, 'Content-Type': 'image/svg+xml', 'Content-Length': String(new TextEncoder().encode(source).byteLength) }, body: source }) })
    assert.equal(restore.status, expected)
  }
  assert.equal(writes.length, 2)
  for (const type of ['image/gif', 'image/webp', 'image/apng']) {
    const form = new FormData()
    form.set('file', new File(['fixture'], 'visual', { type }))
    assert.equal((await onRequestPost({ env, request: new Request('https://example.test/__chaos-admin/assets', { method: 'POST', headers: { Cookie: cookie }, body: form }) })).status, 200)
    assert.equal(writes.at(-1)[2].httpMetadata.contentType, type)
  }
  const bytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])
  const form = new FormData()
  form.set('file', new File([bytes], 'visual.apng'))
  assert.equal((await onRequestPost({ env, request: new Request('https://example.test/__chaos-admin/assets', { method: 'POST', headers: { Cookie: cookie }, body: form }) })).status, 200)
  assert.equal(writes.at(-1)[2].httpMetadata.contentType, 'image/apng')
})
