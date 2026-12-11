import {
  CONTENT_API_PATH,
  ADMIN_CONTENT_API_PATH,
  ADMIN_ASSET_API_PATH,
  ADMIN_SESSION_API_PATH,
  MAX_ASSET_FILE_SIZE,
  hasWebsiteContentShape
} from '../shared/websiteContentContract.js'
import { AdminApiError, requestAdminApi } from './adminApi.js'
import { normalizeTerminalEggContent } from '../shared/terminalEggContent.js'

export { hasWebsiteContentShape } from '../shared/websiteContentContract.js'

export function getRemoteContentStatus() {
  return {
    configured: !import.meta.env.DEV,
    provider: 'Cloudflare D1'
  }
}

export async function loadRemoteWebsiteContent({ signal } = {}) {
  if (import.meta.env.DEV) {
    return {
      ok: false,
      reason: 'Cloudflare content service is only used by hosted builds.'
    }
  }

  let response

  try {
    response = await fetch(CONTENT_API_PATH, {
      signal,
      headers: { Accept: 'application/json' },
      credentials: 'same-origin'
    })
  } catch {
    return {
      ok: false,
      reason: 'Cloudflare content service is unavailable.'
    }
  }

  const payload = await response.json().catch(() => null)

  if (!response.ok) {
    return {
      ok: false,
      reason: payload?.error ?? 'Cloudflare content service is unavailable.'
    }
  }

  if (!payload?.content || !hasWebsiteContentShape(payload.content)) {
    return {
      ok: false,
      reason: 'Remote content is empty or incomplete.'
    }
  }

  return {
    ok: true,
    content: normalizeTerminalEggContent(payload.content),
    updatedAt: payload.updatedAt
  }
}

export async function saveRemoteWebsiteContent(content) {
  if (!hasWebsiteContentShape(content)) {
    throw new Error('Website content is incomplete.')
  }

  const payload = await requestAdminApi(ADMIN_CONTENT_API_PATH, {
    method: 'PUT',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(content)
  })
  if (!hasWebsiteContentShape(payload.content)) {
    throw new AdminApiError('The save response is incomplete. Reload Content to verify the live copy before saving again.')
  }

  return payload.content
}

export async function loadAdminWebsiteContent({ signal } = {}) {
  const payload = await requestAdminApi(ADMIN_CONTENT_API_PATH, {
    signal,
    headers: { Accept: 'application/json' }
  })
  if (payload.content !== null && !hasWebsiteContentShape(payload.content)) {
    throw new AdminApiError('Saved content is incomplete. Repair or restore the D1 record before editing; no fallback content has been published.')
  }
  return { ...payload, content: normalizeTerminalEggContent(payload.content) }
}

export async function uploadWebsiteAsset(file, folder = 'website', { signal, token } = {}) {
  if (!file) {
    throw new Error('Choose a file to upload.')
  }

  if (file.size > MAX_ASSET_FILE_SIZE) {
    throw new Error('Files must be 12 MB or smaller.')
  }

  const formData = new FormData()
  formData.set('file', file)
  formData.set('folder', folder)
  const payload = await requestAdminApi(ADMIN_ASSET_API_PATH, {
    method: 'POST',
    signal,
    ...(token ? { headers: { Authorization: `Bearer ${token}` } } : {}),
    body: formData
  })
  if (!payload.publicUrl) {
    throw new AdminApiError('The upload response is incomplete. The file has not been attached to your draft.')
  }

  return payload.publicUrl
}

export async function getCloudflareSession({ signal } = {}) {
  if (import.meta.env.DEV) {
    return null
  }

  const payload = await requestAdminApi(ADMIN_SESSION_API_PATH, {
    signal,
    headers: { Accept: 'application/json' }
  })

  return payload?.authenticated ? payload : null
}

export async function signInAdmin(email, password) {
  const payload = await requestAdminApi(ADMIN_SESSION_API_PATH, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      email: email.trim(),
      password
    })
  })
  if (!payload.authenticated) {
    throw new AdminApiError('Sign-in failed. Check your credentials and try again.')
  }

  return payload
}

export async function signOutAdmin() {
  if (import.meta.env.DEV) return

  await requestAdminApi(ADMIN_SESSION_API_PATH, {
    method: 'DELETE'
  })
}

export function isAllowedAdminSession(session) {
  return session?.authenticated === true
}
