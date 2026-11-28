import { getAssetBucket, getContentDatabase, hasValidAdminSession, jsonResponse, readWebsiteContentRecord } from '../../cloudflare/admin.js'
import { ASSET_CONTENT_TYPES, MAX_ASSET_FILE_SIZE, isSafeContentRelativePath } from '../../src/shared/websiteContentContract.js'
import { assetSecurityHeaders, isSafeAnimatedSvg } from '../../src/shared/projectVisual.js'

const TYPES = new Set(ASSET_CONTENT_TYPES)

function validKey(key) {
  return isSafeContentRelativePath(key) && key.length <= 800
}

async function authorize(context) {
  if (!(await hasValidAdminSession(context.request, context.env))) return jsonResponse({ error: 'Admin authentication is required.' }, 401)
  if (!getAssetBucket(context.env)) return jsonResponse({ error: 'Asset service is not configured.' }, 503)
  return null
}

export async function onRequestGet(context) {
  const failure = await authorize(context)
  if (failure) return failure
  const url = new URL(context.request.url)
  const bucket = getAssetBucket(context.env)
  const key = url.searchParams.get('key')
  try {
    if (key !== null) {
      if (!validKey(key)) return jsonResponse({ error: 'Invalid media key.' }, 400)
      const object = await bucket.get(key)
      if (!object) return jsonResponse({ error: 'Media was not found.' }, 404)
      return new Response(object.body, { headers: {
        'Cache-Control': 'no-store', 'Content-Type': object.httpMetadata?.contentType || 'application/octet-stream',
        ...assetSecurityHeaders(object.httpMetadata?.contentType), ETag: object.httpEtag
      } })
    }
    const list = await bucket.list({ limit: 200, cursor: url.searchParams.get('cursor') || undefined, include: ['httpMetadata'] })
    return jsonResponse({ version: 1, objects: list.objects.map(object => ({ key: object.key, size: object.size, etag: object.httpEtag, type: object.httpMetadata?.contentType || 'application/octet-stream' })), cursor: list.truncated ? list.cursor : null })
  } catch { return jsonResponse({ error: 'Media could not be read.' }, 503) }
}

export async function onRequestPut(context) {
  const failure = await authorize(context)
  if (failure) return failure
  const key = new URL(context.request.url).searchParams.get('key')
  if (!validKey(key)) return jsonResponse({ error: 'Invalid media key.' }, 400)
  const type = context.request.headers.get('Content-Type')
  if (!TYPES.has(type)) return jsonResponse({ error: 'This file type is not supported for uploads.' }, 400)
  const length = Number(context.request.headers.get('Content-Length'))
  if (!Number.isInteger(length) || length <= 0 || length > MAX_ASSET_FILE_SIZE) return jsonResponse({ error: 'Restore files must be between 1 byte and 12 MB.' }, 400)
  try {
    const bytes = await context.request.arrayBuffer()
    if (bytes.byteLength !== length) return jsonResponse({ error: 'File size does not match the request.' }, 400)
    if (type === 'image/svg+xml' && !isSafeAnimatedSvg(new TextDecoder().decode(bytes))) return jsonResponse({ error: 'This SVG contains unsupported or active content.' }, 400)
    const object = await getAssetBucket(context.env).put(key, bytes, {
      httpMetadata: { contentType: type }, onlyIf: new Headers({ 'If-None-Match': '*' })
    })
    if (!object) return jsonResponse({ error: 'This immutable media key already exists. Compare or use a new key.', code: 'ASSET_EXISTS' }, 409)
    return jsonResponse({ key, etag: object.httpEtag })
  } catch { return jsonResponse({ error: 'Media could not be restored.' }, 503) }
}

export async function onRequestDelete(context) {
  const failure = await authorize(context)
  if (failure) return failure
  const key = new URL(context.request.url).searchParams.get('key')
  const expectedEtag = context.request.headers.get('If-Match')
  if (!validKey(key) || !expectedEtag) return jsonResponse({ error: 'A valid media key and its compared ETag are required.' }, 400)
  const database = getContentDatabase(context.env)
  if (!database) return jsonResponse({ error: 'Content service is not configured.' }, 503)
  try {
    const record = await readWebsiteContentRecord(database)
    const content = record ? JSON.parse(record.content) : null
    const references = value => {
      if (Array.isArray(value)) return value.some(references)
      if (value && typeof value === 'object') return Object.entries(value).some(([field, item]) => field !== 'repositoryImport' && references(item))
      if (typeof value !== 'string') return false
      if (!/^(?:https?:\/\/|(?:\.{1,2}\/)*\/?content-assets\/)/i.test(value)) return false
      try { return decodeURIComponent(new URL(value, new URL('/', context.request.url)).pathname) === `/content-assets/${key}` }
      catch { return true }
    }
    if (references(content)) return jsonResponse({ error: 'This file is still referenced by live content.' }, 409)
    const bucket = getAssetBucket(context.env)
    const object = await bucket.head(key)
    if (!object) return jsonResponse({ deleted: false })
    if (object.httpEtag !== expectedEtag) return jsonResponse({ error: 'This file changed after comparison.' }, 409)
    await bucket.delete(key)
    return jsonResponse({ deleted: true })
  } catch { return jsonResponse({ error: 'Media could not be removed.' }, 503) }
}
