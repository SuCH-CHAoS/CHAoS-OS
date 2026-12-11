import { normalizeTerminalEggContent } from '../../shared/terminalEggContent.js'

export const PUBLIC_ASSET_HINT = 'Use a public path, e.g. /images/website/file.png. Leave blank to use the built-in fallback.'

export function cloneJsonValue(value) {
  if (value === undefined) {
    return undefined
  }

  return JSON.parse(JSON.stringify(value))
}

export function formatJson(value) {
  return JSON.stringify(value, null, 2)
}

export function deepJsonEqual(left, right) {
  if (left === right) return true
  return JSON.stringify(left) === JSON.stringify(right)
}

export function getDirtyContentRoots(draft, saved) {
  return [...new Set([...Object.keys(draft), ...Object.keys(saved)])]
    .filter(key => !deepJsonEqual(draft[key], saved[key]))
}

export function getValueAtPath(source, path) {
  return path.reduce((value, key) => value?.[key], source)
}

export function applyRawDrafts(content, rawDrafts, sections) {
  let nextContent = content
  for (const [sectionId, rawDraft] of Object.entries(rawDrafts)) {
    const section = sections.find(item => item.id === sectionId)
    if (!section) continue
    let parsed
    try {
      parsed = JSON.parse(rawDraft)
    } catch {
      throw new Error(`Invalid JSON in ${section.label}. Fix that section before continuing; your draft is kept.`)
    }
    nextContent = setValueAtPath(nextContent, section.path, parsed)
  }
  return normalizeTerminalEggContent(nextContent)
}

function copyPathContainer(value) {
  if (Array.isArray(value)) return [...value]
  return value && typeof value === 'object' ? { ...value } : value
}

export function setValueAtPath(source, path, nextValue) {
  if (!path.length) {
    return cloneJsonValue(nextValue)
  }

  // Copy only the edited branch; untouched JSON sections can retain their identity.
  const nextSource = copyPathContainer(source)
  let cursor = nextSource

  for (let index = 0; index < path.length - 1; index += 1) {
    const key = path[index]
    cursor[key] = copyPathContainer(cursor[key])
    cursor = cursor[key]
  }

  cursor[path[path.length - 1]] = cloneJsonValue(nextValue)
  return nextSource
}

export function appendArrayItemAtPath(source, path, nextItem) {
  const items = [...(getValueAtPath(source, path) ?? [])]
  items.push(cloneJsonValue(nextItem))
  return setValueAtPath(source, path, items)
}

export function removeArrayItemAtPath(source, path, index) {
  const items = [...(getValueAtPath(source, path) ?? [])]
  items.splice(index, 1)
  return setValueAtPath(source, path, items)
}

export function slugify(value, fallback = 'item') {
  const normalized = String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

  return normalized || fallback
}

export function ensureUniqueStringId(existingIds, value, fallback = 'item') {
  const baseId = slugify(value, fallback)
  const usedIds = new Set(existingIds)

  if (!usedIds.has(baseId)) {
    return baseId
  }

  let suffix = 2
  while (usedIds.has(`${baseId}-${suffix}`)) {
    suffix += 1
  }

  return `${baseId}-${suffix}`
}

export function getNextNumericId(items) {
  return items.reduce((maxId, item) => {
    const numericId = Number(item?.id)
    return Number.isFinite(numericId) ? Math.max(maxId, numericId) : maxId
  }, 0) + 1
}
