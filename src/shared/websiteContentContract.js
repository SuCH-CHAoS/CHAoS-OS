export const CONTENT_API_PATH = '/api/content'
export const ADMIN_CONTENT_API_PATH = '/__chaos-admin/content'
export const ADMIN_ASSET_API_PATH = '/__chaos-admin/assets'
export const ADMIN_SESSION_API_PATH = '/__chaos-admin/session'
export const MAX_ASSET_FILE_SIZE = 12 * 1024 * 1024
export const ASSET_CONTENT_TYPES = Object.freeze([
  'application/msword', 'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/apng', 'image/avif', 'image/gif', 'image/jpeg', 'image/png', 'image/svg+xml', 'image/webp', 'image/x-icon'
])

export function isPrivateReferencePath(value) {
  return /(^|[\\/])CODEX Rules(?:\.|[\\/]|$)/i.test(value)
}

export function isSafeContentRelativePath(value) {
  if (typeof value !== 'string' || !value || value.length > 900 || /[\\:]/.test(value)) return false
  if (isPrivateReferencePath(value)) return false
  if (Array.from(value).some(character => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127)) return false
  return value.split('/').every(part => part && !['.', '..', '+', '.git'].includes(part.toLowerCase())
    && !/[. ]$|[<>"|?*]/.test(part) && !/^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\.|$)/i.test(part))
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

export function hasWebsiteContentShape(content) {
  return (
    isPlainObject(content) &&
    isPlainObject(content.desktop) &&
    isPlainObject(content.about) &&
    isPlainObject(content.socials) &&
    isPlainObject(content.applications) &&
    isPlainObject(content.shell) &&
    isPlainObject(content.arcade)
  )
}
