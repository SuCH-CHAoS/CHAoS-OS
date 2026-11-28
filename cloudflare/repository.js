import { cleanReadmeText, extractReadmeDetails, extractRepositoryVisuals, parseRepositoryUrl, repositoryAssetPath } from '../src/shared/repositoryImport.js'
import { PROJECT_VISUAL_TYPES, assetSecurityHeaders, isProjectImageFile, safeProjectUrl } from '../src/shared/projectVisual.js'
import { MAX_ASSET_FILE_SIZE } from '../src/shared/websiteContentContract.js'

export class RepositoryImportError extends Error {
  constructor(message, status = 400) { super(message); this.status = status }
}

async function limitedBytes(response, limit) {
  if (Number(response.headers.get('Content-Length')) > limit) {
    await response.body?.cancel()
    throw new RepositoryImportError('The repository file is too large to import.')
  }
  const reader = response.body?.getReader()
  if (!reader) return new Uint8Array()
  const chunks = []
  let size = 0
  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > limit) throw new RepositoryImportError('The repository file exceeds the import size limit.')
      chunks.push(value)
    }
  } finally { await reader.cancel().catch(() => {}) }
  const bytes = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length }
  return bytes
}

function decodeFile(file) {
  if (file?.encoding !== 'base64' || typeof file.content !== 'string' || file.size > 200 * 1024) throw new RepositoryImportError('The README or manifest is too large or unavailable.')
  return new TextDecoder().decode(Uint8Array.from(atob(file.content.replace(/\s/g, '')), character => character.charCodeAt(0)))
}

function manifestTechnologies(files, topics) {
  const found = []
  const packages = {
    react: 'React', 'react-dom': 'React', next: 'Next.js', vue: 'Vue', nuxt: 'Nuxt', svelte: 'Svelte',
    '@angular/core': 'Angular', vite: 'Vite', express: 'Express', fastify: 'Fastify',
    electron: 'Electron', 'react-native': 'React Native', expo: 'Expo', three: 'Three.js',
    tailwindcss: 'Tailwind CSS', prisma: 'Prisma', '@prisma/client': 'Prisma',
    '@supabase/supabase-js': 'Supabase', mongodb: 'MongoDB', mongoose: 'MongoDB',
    'better-sqlite3': 'SQLite', pg: 'PostgreSQL', phaser: 'Phaser', socketio: 'Socket.IO',
    'socket.io': 'Socket.IO', django: 'Django', flask: 'Flask', fastapi: 'FastAPI',
    pytest: 'pytest', scapy: 'Scapy', requests: 'Requests', numpy: 'NumPy', pandas: 'pandas',
    torch: 'PyTorch', tensorflow: 'TensorFlow', pygame: 'Pygame', tokio: 'Tokio',
    axum: 'Axum', bevy: 'Bevy'
  }
  for (const [path, text] of Object.entries(files)) {
    if (path === 'package.json') {
      try {
        const manifest = JSON.parse(text)
        const dependencies = Object.keys({ ...manifest.dependencies, ...manifest.devDependencies })
        found.push(...dependencies.flatMap(key => packages[key] ? [packages[key]] : []))
        if (dependencies.includes('typescript')) found.push('TypeScript')
      } catch { /* An invalid manifest is not evidence of a technology. */ }
    } else {
      for (const [key, label] of Object.entries(packages)) {
        if (new RegExp(`^\\s*["']?${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["']?\\s*(?:[=<>~!\\[]|$)`, 'im').test(text)) found.push(label)
      }
      if (path === 'go.mod') found.push('Go')
      if (path === 'project.godot') found.push('Godot')
      if (path === 'Packages/manifest.json' && /"com\.unity\./.test(text)) found.push('Unity')
    }
  }
  for (const topic of topics ?? []) if (packages[topic]) found.push(packages[topic])
  return found
}

export async function importRepository(request, env = {}, fetcher = fetch) {
  const query = new URL(request.url).searchParams
  let repository
  try { repository = parseRepositoryUrl(query.get('url') ?? '') }
  catch (error) { throw new RepositoryImportError(error.message) }
  const base = `/repos/${encodeURIComponent(repository.owner)}/${encodeURIComponent(repository.name)}`
  const api = async path => {
    request.signal.throwIfAborted()
    const response = await fetcher(`https://api.github.com${path}`, {
      redirect: 'error', signal: AbortSignal.any([request.signal, AbortSignal.timeout(15000)]),
      headers: {
        Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2026-03-10', 'User-Agent': 'CHAoS-OS-Project-Import',
        ...(env.CHAOS_GITHUB_TOKEN ? { Authorization: `Bearer ${env.CHAOS_GITHUB_TOKEN}` } : {})
      }
    })
    if (!response.ok) await response.body?.cancel().catch(() => {})
    if (response.status === 401) throw new RepositoryImportError('GitHub rejected the optional server token. Check or remove CHAOS_GITHUB_TOKEN in the server configuration.', 502)
    if (response.status === 403 || response.status === 429) throw new RepositoryImportError('GitHub refused the request or its API limit was reached. Try later, or configure the optional server-side CHAOS_GITHUB_TOKEN.', 429)
    if (response.status === 404) throw new RepositoryImportError('This public repository or file could not be found.', 404)
    if (!response.ok) throw new RepositoryImportError('GitHub is unavailable. Your project has not been changed.', 502)
    try { return JSON.parse(new TextDecoder().decode(await limitedBytes(response, 1024 * 1024))) }
    catch (error) { if (error instanceof RepositoryImportError) throw error; throw new RepositoryImportError('GitHub returned an unreadable response.', 502) }
  }
  const metadata = await api(base)
  if (metadata.private !== false) throw new RepositoryImportError('Only public GitHub repositories can be imported.', 400)
  if (query.has('asset')) {
    const commit = query.get('commit') ?? ''
    const path = repositoryAssetPath(`/${query.get('asset') ?? ''}`, repository, commit, metadata.default_branch)
    const type = PROJECT_VISUAL_TYPES[path?.split('.').pop()?.toLowerCase()]
    if (!/^[a-f0-9]{40}$/i.test(commit) || !path || !type) throw new RepositoryImportError('Choose a supported visual from the imported repository.')
    // Never follow README URLs or send the GitHub token to a media host.
    const raw = `https://raw.githubusercontent.com/${repository.owner}/${repository.name}/${commit}/${path.split('/').map(encodeURIComponent).join('/')}`
    const response = await fetcher(raw, { redirect: 'error', signal: AbortSignal.any([request.signal, AbortSignal.timeout(20000)]) })
    if (!response.ok) {
      await response.body?.cancel().catch(() => {})
      throw new RepositoryImportError('The selected repository visual could not be downloaded.', 502)
    }
    const bytes = await limitedBytes(response, MAX_ASSET_FILE_SIZE)
    if (!isProjectImageFile(bytes, type)) throw new RepositoryImportError('This file is not a supported image. SVGs must use script-free shapes, text, and SMIL animation.')
    return new Response(bytes, { headers: { 'Cache-Control': 'no-store', 'Content-Type': type, ...assetSecurityHeaders(type) } })
  }
  const branch = metadata.default_branch
  if (typeof branch !== 'string' || !branch) throw new RepositoryImportError('This repository has no default branch.')
  const head = await api(`${base}/commits/${encodeURIComponent(branch)}`)
  if (!/^[a-f0-9]{40}$/i.test(head.sha ?? '')) throw new RepositoryImportError('The repository commit could not be resolved.', 502)
  const commit = head.sha
  const warnings = []
  const optional = async path => {
    try { return await api(path) }
    catch (error) {
      if (request.signal.aborted || error.status === 429) throw error
      warnings.push('Some repository documentation or dependency data could not be read. Existing fields will not be cleared.')
      return null
    }
  }
  const [readme, languages, root] = await Promise.all([
    optional(`${base}/readme?ref=${commit}`), optional(`${base}/languages`), optional(`${base}/contents?ref=${commit}`)
  ])
  let markdown = ''
  try { if (readme) markdown = decodeFile(readme) } catch { warnings.push('The README exceeds the supported size. Repository metadata is still available.') }
  const fileNames = new Set(Array.isArray(root) ? root.filter(file => file.type === 'file').map(file => file.name) : [])
  const manifests = ['package.json', 'pyproject.toml', 'requirements.txt', 'Cargo.toml', 'go.mod', 'project.godot'].filter(name => fileNames.has(name)).slice(0, 3)
  if (Array.isArray(root) && root.some(file => file.name === 'Packages' && file.type === 'dir')) manifests.push('Packages/manifest.json')
  const files = {}
  for (const path of manifests) {
    const file = await optional(`${base}/contents/${path}?ref=${commit}`)
    if (file) { try { files[path] = decodeFile(file) } catch { warnings.push(`Could not read ${path}; no technologies were inferred from it.`) } }
  }
  const details = extractReadmeDetails(markdown)
  const summary = cleanReadmeText(metadata.description || details.paragraphs[0]).slice(0, 600)
  const title = cleanReadmeText(markdown.match(/^#\s+(.+)$/m)?.[1] ?? metadata.name).slice(0, 120) || metadata.name
  const technologyKeys = new Set()
  const technologies = [...details.technologies, ...manifestTechnologies(files, metadata.topics), ...Object.keys(languages ?? {})].filter(value => {
    const key = value.toLowerCase().replace(/\s+v?\d+(?:\.\d+)*(?:\+|\.x)?$/, '')
    if (technologyKeys.has(key)) return false
    technologyKeys.add(key)
    return true
  }).slice(0, 24)
  const visuals = extractRepositoryVisuals(markdown, repository, commit, branch, readme?.path ?? 'README.md')
  if (!summary) warnings.push('No description was found. Add one in GitHub or edit it in Control Desk.')
  if (!technologies.length) warnings.push('No technology stack could be identified. Existing stack fields will be kept.')
  if (!details.features.length) warnings.push('No feature list was extracted from the README. Existing highlights will be kept.')
  if (!visuals.length) warnings.push('No supported repository image was found. Add ![CHAoS preview](docs/project-preview.gif) to the README, using GIF, WebP, APNG, PNG, JPEG, AVIF, or a script-free animated SVG.')
  return {
    url: repository.url, commit, title, summary,
    details: details.paragraphs.filter(paragraph => paragraph !== summary).join('\n\n').slice(0, 6000),
    features: details.features, platforms: details.platforms, technologies,
    engine: technologies.find(item => ['Unity', 'Godot', 'Phaser', 'Pygame', 'Bevy'].includes(item)) ?? '',
    homepageUrl: safeProjectUrl(metadata.homepage), visuals, warnings: [...new Set(warnings)]
  }
}
