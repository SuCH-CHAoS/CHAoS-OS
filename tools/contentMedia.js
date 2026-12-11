import { createHash } from 'node:crypto'
import { lstat, readdir, readFile, realpath } from 'node:fs/promises'
import path from 'node:path'
import { isPrivateReferencePath, isSafeContentRelativePath } from '../src/shared/websiteContentContract.js'

export const CONTENT_FILE = 'src/data/websiteContent.json'
export const MEDIA_MANIFEST = 'content-media-manifest.json'
export const SOURCE_MEDIA_PREFIX = '_content-media/'
export const MEDIA_TYPES = {
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.gif': 'image/gif', '.webp': 'image/webp', '.apng': 'image/apng', '.avif': 'image/avif',
  '.ico': 'image/x-icon', '.svg': 'image/svg+xml', '.bmp': 'image/bmp',
  '.pdf': 'application/pdf', '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.txt': 'text/plain',
  '.json': 'application/json', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.zip': 'application/zip'
}

export function safeRelativePath(value) {
  if (!isSafeContentRelativePath(value)) throw new Error('Unsafe media path.')
  return value
}

export function isMediaPath(value) {
  try {
    safeRelativePath(value)
    if (value === 'public/_routes.json' || value === `public/${MEDIA_MANIFEST}` || value.startsWith(`public/${SOURCE_MEDIA_PREFIX}`)) return false
    return (value.startsWith('public/') || value.startsWith('src/assets/'))
      && Object.hasOwn(MEDIA_TYPES, path.posix.extname(value).toLowerCase())
  } catch { return false }
}

export function isContentPath(value) {
  return value === CONTENT_FILE || isMediaPath(value)
}

export function mediaUrlForPath(name) {
  if (!isMediaPath(name) || name.startsWith('public/content-assets/')) throw new Error('Not bundled media.')
  const raw = name.startsWith('public/') ? `/${name.slice(7)}` : `/${SOURCE_MEDIA_PREFIX}${name}`
  return raw.split('/').map(encodeURIComponent).join('/')
}

export function hashBytes(value) {
  return createHash('sha256').update(value).digest('hex')
}

export function canonicalJson(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`
  if (value && typeof value === 'object') return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonicalJson(value[key])}`).join(',')}}`
  return JSON.stringify(value)
}

export function snapshotDigest(snapshot) {
  return hashBytes(canonicalJson({
    content: snapshot.content,
    files: Object.fromEntries(Object.entries(snapshot.files).sort(([a], [b]) => a.localeCompare(b)).map(([name, file]) => [name, file.sha256]))
  }))
}

export function compareSnapshots(left, right) {
  const changes = { json: canonicalJson(left.content) !== canonicalJson(right.content), added: [], removed: [], changed: [] }
  for (const name of new Set([...Object.keys(left.files), ...Object.keys(right.files)])) {
    if (!left.files[name]) changes.added.push(name)
    else if (!right.files[name]) changes.removed.push(name)
    else if (left.files[name].sha256 !== right.files[name].sha256) changes.changed.push(name)
  }
  return { ...changes, equal: !changes.json && !changes.added.length && !changes.removed.length && !changes.changed.length }
}

export async function safeLocalPath(root, relative) {
  safeRelativePath(relative)
  const absoluteRoot = await realpath(root)
  let cursor = absoluteRoot
  for (const part of relative.split('/')) {
    cursor = path.join(cursor, part)
    try {
      if ((await lstat(cursor)).isSymbolicLink()) throw new Error('Symlink/junction media paths are not supported.')
    } catch (error) { if (error.code !== 'ENOENT') throw error }
  }
  if (!cursor.startsWith(`${absoluteRoot}${path.sep}`)) throw new Error('Path escapes the project.')
  return cursor
}

export async function readLocalMedia(root) {
  const files = {}
  const caseNames = new Set()
  async function walk(relative) {
    const directory = await safeLocalPath(root, relative)
    let entries
    try { entries = await readdir(directory, { withFileTypes: true }) }
    catch (error) { if (error.code === 'ENOENT') return; throw error }
    for (const entry of entries) {
      if (entry.name === '+' || entry.name.startsWith('.') || isPrivateReferencePath(entry.name)) continue
      const name = `${relative}/${entry.name}`
      if (entry.isSymbolicLink()) throw new Error('A media directory contains a symlink; resolve it before syncing.')
      if (entry.isDirectory()) await walk(name)
      else if (isMediaPath(name)) {
        if (caseNames.has(name.toLowerCase())) throw new Error('Media names collide on Windows.')
        caseNames.add(name.toLowerCase())
        const bytes = await readFile(await safeLocalPath(root, name))
        files[name] = { bytes, size: bytes.length, sha256: hashBytes(bytes), type: MEDIA_TYPES[path.posix.extname(name).toLowerCase()] }
      }
    }
  }
  await walk('public')
  await walk('src/assets')
  return files
}

export function contentMediaManifest() {
  let root
  return {
    name: 'chaos-content-media-manifest',
    apply: 'build',
    configResolved(config) { root = config.root },
    async generateBundle() {
      const files = await readLocalMedia(root)
      const entries = []
      for (const [name, file] of Object.entries(files)) {
        if (name.startsWith('public/content-assets/')) continue
        const url = mediaUrlForPath(name)
        if (!name.startsWith('public/')) this.emitFile({ type: 'asset', fileName: `${SOURCE_MEDIA_PREFIX}${name}`, source: file.bytes })
        entries.push({ path: name, url, size: file.size, sha256: file.sha256, type: file.type })
      }
      const content = JSON.parse(await readFile(await safeLocalPath(root, CONTENT_FILE), 'utf8'))
      this.emitFile({ type: 'asset', fileName: MEDIA_MANIFEST, source: JSON.stringify({ version: 1, contentSha256: hashBytes(canonicalJson(content)), files: entries }) })
    }
  }
}
