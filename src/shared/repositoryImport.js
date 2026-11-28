import { PROJECT_VISUAL_TYPES, safeProjectUrl } from './projectVisual.js'

export const ADMIN_REPOSITORY_API_PATH = '/__chaos-admin/repository'

export function parseRepositoryUrl(value) {
  let url
  try { url = new URL(String(value).trim()) } catch { throw new Error('Enter a public GitHub repository URL, such as https://github.com/owner/project.') }
  const parts = url.pathname.replace(/\/$/, '').split('/').slice(1)
  if (url.protocol !== 'https:' || url.hostname !== 'github.com' || url.port || url.username || url.password || url.search || url.hash || parts.length !== 2) {
    throw new Error('Use the repository root URL on https://github.com, not a file, branch, or another host.')
  }
  const [owner, rawName] = parts
  const name = rawName.replace(/\.git$/, '')
  if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/.test(owner) || !/^[A-Za-z0-9_.-]{1,100}$/.test(name) || ['.', '..'].includes(name)) throw new Error('The GitHub owner or repository name is invalid.')
  return { owner, name, url: `https://github.com/${owner}/${name}` }
}

export function cleanReadmeText(value) {
  return String(value ?? '').replace(/!\[[^\]]*\]\([^\n]*?\)/g, '')
    .replace(/<[^>]*>/g, '').replace(/\[([^\]]+)\]\([^\n]*?\)/g, '$1')
    .replace(/[`*_~]/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ').trim()
}

function stripReadmeExamples(value) {
  const source = String(value)
  const chunks = []
  let position = 0
  for (;;) {
    const start = source.indexOf('<!--', position)
    if (start < 0) { chunks.push(source.slice(position)); break }
    chunks.push(source.slice(position, start))
    const end = source.indexOf('-->', start + 4)
    if (end < 0) break
    position = end + 3
  }
  let fence = ''
  return chunks.join('').split(/\r?\n/).filter(line => {
    if (!fence) {
      const opening = line.match(/^[ \t]{0,3}(`{3,}|~{3,})/)
      if (!opening) return true
      fence = opening[1]
    } else {
      const closing = line.match(/^[ \t]{0,3}(`+|~+)[ \t]*$/)
      if (closing && closing[1][0] === fence[0] && closing[1].length >= fence.length) fence = ''
    }
    return false
  }).join('\n')
}

export function extractReadmeDetails(readme) {
  const text = stripReadmeExamples(readme)
  const paragraphs = []
  const features = []
  const technologies = []
  const platforms = []
  const addTechnologies = line => {
    let value = cleanReadmeText(line)
    if (value.includes('|')) value = value.split('|').map(cell => cell.trim()).filter(Boolean)[0] ?? ''
    if (!value || value.length > 120 || /[.!?]$/.test(value) || /^(?:this|there|the|we|it)\s/i.test(value) || /^[-: ]+$/.test(value) || /^(?:technology|technologies|technology \/ tool|tool|tech|stack|name)$/i.test(value)) return
    technologies.push(...value.split(/\s*[,;]\s*/).map(item => item.split(/\s+[-:]\s+/)[0]).filter(Boolean))
  }
  let section = ''
  let paragraph = []
  const flush = () => {
    const copy = cleanReadmeText(paragraph.join(' '))
    if (copy.length > 35 && !/^(?:https?:|\[!|[|: -]+$)/.test(copy) && ['', 'overview', 'about', 'description', 'summary', 'introduction', 'how it works', 'architecture', 'objective'].includes(section)) paragraphs.push(copy.slice(0, 2000))
    paragraph = []
  }
  for (const line of text.split(/\r?\n/).slice(0, 5000)) {
    const heading = line.match(/^\s{0,3}(#{1,6})\s+(.+?)\s*#*$/)
    if (heading) { flush(); section = heading[1].length === 1 ? '' : cleanReadmeText(heading[2]).toLowerCase(); continue }
    if (!line.trim()) { flush(); continue }
    const item = line.match(/^\s*(?:[-*+]\s+|\d+[.)]\s+)(.*)/)
    if (item) {
      flush()
      const value = cleanReadmeText(item[1]).slice(0, 300)
      if (!value) continue
      if (/^(?:(?:key|core|project) )?(?:features|highlights|capabilities|operations)$/.test(section)) features.push(value)
      if (/^(?:tech(?:nology)? stack|technologies(?: used)?|built with|stack|dependencies)$/.test(section)) addTechnologies(value)
      if (/^(?:supported )?platforms$/.test(section)) platforms.push(...value.split(/\s*[,|]\s*/))
    } else if (/^(?:tech(?:nology)? stack|technologies(?: used)?|built with|stack)$/.test(section)) {
      addTechnologies(line)
    } else if (!/^\s*(?:[![|>]|<|https?:)/.test(line)) paragraph.push(line)
  }
  flush()
  return { paragraphs: [...new Set(paragraphs)].slice(0, 4), features: [...new Set(features)].slice(0, 12), technologies: [...new Set(technologies)].slice(0, 24), platforms: [...new Set(platforms)].slice(0, 8) }
}

export function repositoryAssetPath(value, repository, commit, branch, readmePath = 'README.md') {
  let path = String(value).trim()
  if (/^https?:\/\//i.test(path)) {
    const url = new URL(path)
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return null
    const prefix = url.hostname === 'github.com' ? `/${repository.owner}/${repository.name}/blob/` : url.hostname === 'raw.githubusercontent.com' ? `/${repository.owner}/${repository.name}/` : ''
    if (!prefix || !url.pathname.toLowerCase().startsWith(prefix.toLowerCase())) return null
    const remainder = decodeURIComponent(url.pathname.slice(prefix.length))
    const reference = [commit, branch].find(ref => remainder.startsWith(`${ref}/`))
    if (!reference) return null
    path = remainder.slice(reference.length + 1)
  } else {
    if (/^(?:\/\/|[a-z][\w+.-]*:)/i.test(path) || /[?#]/.test(path)) return null
    path = decodeURIComponent(path)
    path = path.startsWith('/') ? path.slice(1) : `${readmePath.split('/').slice(0, -1).join('/')}/${path}`
  }
  const parts = []
  for (const part of path.split('/')) {
    if (!part || part === '.') continue
    if (part === '..') { if (!parts.length) return null; parts.pop() } else parts.push(part)
  }
  const normalized = parts.join('/')
  if (!normalized || normalized.length > 800 || /[\\%?#]/.test(normalized) || Array.from(normalized).some(character => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127)) return null
  if (parts.some(p => ['+', '.git'].includes(p.toLowerCase()))) return null
  return normalized
}

export function extractRepositoryVisuals(readme, repository, commit, branch, readmePath) {
  const candidates = []
  const add = (label, value) => {
    let path
    try { path = repositoryAssetPath(value, repository, commit, branch, readmePath) } catch { return }
    const type = PROJECT_VISUAL_TYPES[path?.split('.').pop()?.toLowerCase()]
    if (!path || !type || candidates.some(item => item.path === path)) return
    candidates.push({ path, type, label: cleanReadmeText(label).slice(0, 100) || path, marked: /^chaos[ -](?:preview|visual)$/i.test(label.trim()) })
  }
  const text = stripReadmeExamples(readme)
  for (const match of text.matchAll(/!\[([^\]]*)\]\(\s*<?([^\s)>]+)>?(?:\s+"[^"]*")?\s*\)/g)) add(match[1], match[2])
  for (const match of text.matchAll(/<img\b[^>]*>/gi)) {
    const src = match[0].match(/\ssrc\s*=\s*["']([^"']+)["']/i)?.[1]
    const alt = match[0].match(/\salt\s*=\s*["']([^"']*)["']/i)?.[1] ?? ''
    if (src) add(alt, src)
  }
  return candidates.sort((a, b) => Number(b.marked) - Number(a.marked)).slice(0, 8)
}

export function buildRepositoryFields(data, kind) {
  const common = { githubUrl: data.url, homepageUrl: safeProjectUrl(data.homepageUrl) }
  const hotlineOpen = `${data.title} loaded.`
  let fields
  if (kind === 'applications') fields = {
    ...common, name: data.title, windowTitle: data.title, hotlineOpen,
    description: [data.summary, data.details, ...(data.features ?? []).map(line => `- ${line}`)].filter(Boolean).join('\n\n'), technologies: data.technologies
  }
  else if (kind === 'arcade') fields = {
    ...common, title: data.title, engine: data.engine, platforms: data.platforms,
    objective: data.summary, narrative: data.details, technical: data.features?.length ? data.features : data.technologies,
    hotline: [hotlineOpen], hotlineHover: `${data.title} highlighted.`
  }
  else fields = {
    ...common, title: data.title, windowTitle: data.title, hotlineOpen, stack: data.technologies?.join(' / '),
    intro: data.summary, details: data.details, highlights: data.features
  }
  return Object.fromEntries(Object.entries(fields).filter(([, value]) => typeof value === 'string' ? value.trim() : Array.isArray(value) && value.length))
}

export function shouldSelectImportedField(project, field) {
  const value = project[field]
  return !project.repositoryImport || value == null || value === '' || (Array.isArray(value) && !value.length)
    || JSON.stringify(value) === JSON.stringify(project.repositoryImport.fields?.[field])
}

export function applyRepositoryFields(project, fields, keys, data, imagePath, kind) {
  const patch = Object.fromEntries(keys.filter(key => Object.hasOwn(fields, key)).map(key => [key, fields[key]]))
  if (imagePath) {
    if (kind === 'applications') {
      const old = project.screenshots ?? []
      const preview = { id: 'repository-preview', title: 'Repository visual', caption: 'Project artwork from the repository README.', tone: 'slate', layout: 'utility', imagePath, source: 'repository' }
      patch.screenshots = [...old.filter(item => item.source !== 'repository'), preview]
    } else patch.imagePath = imagePath
  }
  return {
    ...project, ...patch,
    repositoryImport: { url: data.url, commit: data.commit, importedAt: new Date().toISOString(), fields: { ...project.repositoryImport?.fields, ...patch } }
  }
}
