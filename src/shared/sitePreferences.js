import { safeProjectUrl } from './projectVisual.js'

export const SITE_PREFERENCE_DEFAULTS = Object.freeze({
  desktopTop: '#0b5fa5', desktopBottom: '#063970',
  titlebarStart: '#000080', titlebarEnd: '#000060',
  font: 'tahoma', wallpaper: '', wallpaperFit: 'cover', showSystemStatus: true,
  bootTitle: 'CHAoS OS', bootSubtitle: 'POWER-ON SELF TEST / 01',
  bootMessage: 'Starting your desktop. All systems ready.',
  phoneChatter: true, phoneIdleSeconds: 12
})

export const RETRO_FONTS = Object.freeze({
  tahoma: 'Tahoma, Arial, sans-serif',
  ms: '"MS Sans Serif", Tahoma, sans-serif',
  courier: '"Courier New", monospace'
})

// Optional settings: old backups and live records keep the built-in appearance.
export function getSitePreferences(content) {
  const raw = content?.desktop?.preferences
  const source = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  const result = { ...SITE_PREFERENCE_DEFAULTS }
  for (const key of ['desktopTop', 'desktopBottom', 'titlebarStart', 'titlebarEnd']) {
    if (/^#[\da-f]{6}$/i.test(source[key])) result[key] = source[key]
  }
  for (const key of ['showSystemStatus', 'phoneChatter']) {
    if (typeof source[key] === 'boolean') result[key] = source[key]
  }
  for (const key of ['bootTitle', 'bootSubtitle', 'bootMessage']) {
    if (typeof source[key] === 'string' && source[key].trim()) result[key] = source[key].slice(0, 160)
  }
  if (Object.hasOwn(RETRO_FONTS, source.font)) result.font = source.font
  if (['contain', 'cover'].includes(source.wallpaperFit)) result.wallpaperFit = source.wallpaperFit
  if (Number.isFinite(source.phoneIdleSeconds)) result.phoneIdleSeconds = Math.max(8, Math.min(120, source.phoneIdleSeconds))
  result.wallpaper = safeProjectUrl(source.wallpaper, true)
  return result
}

export function sitePreferenceStyles(preferences) {
  return {
    '--desktop-top': preferences.desktopTop,
    '--desktop-bottom': preferences.desktopBottom,
    '--titlebar-start': preferences.titlebarStart,
    '--titlebar-end': preferences.titlebarEnd,
    '--desktop-font': RETRO_FONTS[preferences.font],
    '--desktop-wallpaper': preferences.wallpaper ? `url(${JSON.stringify(preferences.wallpaper)})` : 'none',
    '--desktop-wallpaper-fit': preferences.wallpaperFit
  }
}
