import { ASSET_CONTENT_TYPES } from './websiteContentContract.js'

export const PROJECT_VISUAL_ACCEPT = 'image/gif,image/webp,image/apng,image/png,image/jpeg,image/avif,image/svg+xml,.gif,.webp,.apng,.png,.jpg,.jpeg,.avif,.svg'
export const PROJECT_VISUAL_TYPES = Object.freeze({
  gif: 'image/gif', webp: 'image/webp', apng: 'image/apng', png: 'image/png',
  jpg: 'image/jpeg', jpeg: 'image/jpeg', avif: 'image/avif', svg: 'image/svg+xml'
})

export function isProjectImageFile(bytes, type) {
  const ascii = (start, end) => new TextDecoder().decode(bytes.slice(start, end))
  if (type === 'image/svg+xml') return isSafeAnimatedSvg(new TextDecoder().decode(bytes))
  if (type === 'image/gif') return /^(GIF87a|GIF89a)$/.test(ascii(0, 6))
  if (type === 'image/png' || type === 'image/apng') return [137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => bytes[index] === byte)
  if (type === 'image/webp') return ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP'
  if (type === 'image/jpeg') return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
  if (type === 'image/avif') return ascii(4, 8) === 'ftyp' && /avif|avis/.test(ascii(8, 32))
  return false
}

export async function getUploadContentType(file) {
  if (ASSET_CONTENT_TYPES.includes(file.type)) return file.type
  if (file.type && file.type !== 'application/octet-stream') return ''
  // Windows can omit an image MIME type. Never trust the filename alone.
  const type = PROJECT_VISUAL_TYPES[file.name?.split('.').pop()?.toLowerCase()]
  if (!type || (type === 'image/svg+xml' && file.size > 256 * 1024)) return ''
  const bytes = new Uint8Array(await file.slice(0, type === 'image/svg+xml' ? file.size : 32).arrayBuffer())
  return isProjectImageFile(bytes, type) ? type : ''
}

const hasControlCharacters = value => Array.from(value).some(character => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127)

export function safeProjectUrl(value, allowRelative = false) {
  if (typeof value !== 'string' || hasControlCharacters(value) || value.includes('\\')) return ''
  if (allowRelative && /^\/(?!\/)/.test(value)) return value
  try {
    const url = new URL(value)
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : ''
  } catch { return '' }
}

// A deliberately small, script-free SVG subset: shapes, text, and parent-targeted SMIL.
const SVG_TAGS = new Set('svg g defs title desc rect circle ellipse line polyline polygon path text tspan clipPath linearGradient radialGradient stop animate animateTransform animateMotion'.split(' '))
const SVG_ATTRIBUTES = new Set('xmlns id class role aria-label viewBox width height x y x1 x2 y1 y2 cx cy r rx ry d points dx dy fill fill-opacity fill-rule stroke stroke-width stroke-opacity stroke-linecap stroke-linejoin stroke-dasharray stroke-dashoffset opacity transform font-family font-size font-weight text-anchor dominant-baseline letter-spacing shape-rendering preserveAspectRatio clip-path offset stop-color stop-opacity gradientUnits gradientTransform spreadMethod attributeName attributeType from to by values dur begin end repeatCount repeatDur keyTimes keySplines calcMode additive accumulate type path rotate'.split(' '))
const ANIMATED_ATTRIBUTES = new Set('x y x1 x2 y1 y2 cx cy r rx ry d points dx dy fill fill-opacity stroke stroke-width stroke-opacity stroke-dasharray stroke-dashoffset opacity transform font-size letter-spacing offset stop-color stop-opacity'.split(' '))

export function isSafeAnimatedSvg(source) {
  if (typeof source !== 'string' || source.length > 256 * 1024) return false
  const svg = source.replace(/^\uFEFF/, '').replace(/^\s*<\?xml\s[^?]*\?>/, '').trim()
  const stack = []
  let rootSeen = false
  let nodes = 0
  let animations = 0
  const tokens = /<[^<>]*>|[^<]+/y
  let position = 0
  while (position < svg.length) {
    tokens.lastIndex = position
    const token = tokens.exec(svg)?.[0]
    if (!token) return false
    position += token.length
    if (!token.startsWith('<')) {
      if (!stack.length && token.trim()) return false
      continue
    }
    const closing = token.match(/^<\/([A-Za-z]+)\s*>$/)
    if (closing) {
      if (stack.pop() !== closing[1]) return false
      continue
    }
    const opening = token.match(/^<([A-Za-z]+)([\s\S]*?)(\/?)>$/)
    if (!opening || !SVG_TAGS.has(opening[1]) || ++nodes > 2048) return false
    const [, tag, attributes, selfClosing] = opening
    if (!stack.length) {
      if (rootSeen || tag !== 'svg') return false
      rootSeen = true
    }
    if (tag.startsWith('animate') && ++animations > 128) return false
    const pattern = /\s+([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/y
    const used = new Set()
    let offset = 0
    while (attributes.slice(offset).trim()) {
      pattern.lastIndex = offset
      const match = pattern.exec(attributes)
      if (!match) return false
      const name = match[1]
      const value = match[2] ?? match[3]
      if (!SVG_ATTRIBUTES.has(name) || used.has(name) || /[<&\\]/.test(value) || hasControlCharacters(value)) return false
      if (name === 'xmlns' && value !== 'http://www.w3.org/2000/svg') return false
      if (name === 'attributeName' && !ANIMATED_ATTRIBUTES.has(value)) return false
      if (/url\s*\(/i.test(value) && !/^url\(#[A-Za-z][\w-]*\)$/.test(value)) return false
      if (name === 'begin' || name === 'end') {
        if (!value.split(';').every(time => /^(?:\d+(?:\.\d+)?(?:ms|s)|indefinite)$/.test(time.trim()))) return false
      }
      used.add(name)
      offset = pattern.lastIndex
    }
    if (!selfClosing) stack.push(tag)
  }
  return rootSeen && !stack.length && svg.endsWith('>')
}

export function assetSecurityHeaders(type) {
  return {
    'X-Content-Type-Options': 'nosniff',
    ...(type === 'image/svg+xml' ? { 'Content-Security-Policy': "sandbox; default-src 'none'; style-src 'none'" } : {})
  }
}
