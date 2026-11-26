export const CONTENT_API_PATH = '/api/content'
export const ADMIN_CONTENT_API_PATH = '/__chaos-admin/content'
export const ADMIN_ASSET_API_PATH = '/__chaos-admin/assets'
export const ADMIN_SESSION_API_PATH = '/__chaos-admin/session'
export const MAX_ASSET_FILE_SIZE = 12 * 1024 * 1024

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
