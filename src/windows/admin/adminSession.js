import { ADMIN_SESSION_API_PATH } from '../../shared/websiteContentContract.js'
import { AdminApiError, requestAdminApi } from '../../services/adminApi.js'

export { ADMIN_CONTENT_API_PATH, ADMIN_SESSION_API_PATH } from '../../shared/websiteContentContract.js'

const CLIENT_UNLOCK_PHRASE = import.meta.env?.VITE_CHAOS_ADMIN_UNLOCK_PHRASE

export function createAdminRequestHeaders(adminToken, headers = {}) {
  if (!adminToken) {
    return headers
  }

  return {
    ...headers,
    Authorization: `Bearer ${adminToken}`
  }
}

export async function requestLocalAdminSession(passphrase, { signal } = {}) {
  if (!passphrase || signal?.aborted) {
    return { ok: false, ignored: true }
  }

  if (passphrase === CLIENT_UNLOCK_PHRASE) {
    return {
      ok: true,
      // The visible phrase opens the door; it never creates a local session.
      token: import.meta.env.DEV ? '' : 'cloudflare-control-desk'
    }
  }

  if (import.meta.env?.DEV) {
    try {
      return { ok: true, token: await signInLocalAdmin(passphrase, { signal }) }
    } catch (error) {
      if (signal?.aborted) return { ok: false, ignored: true }
      // Shell probes ordinary commands too. Authentication rejection is not a command error.
      if (![401, 403, 404, 503].includes(error.status)) {
        return { ok: false, terminalHandled: true, error: error.message }
      }
    }
  }

  return { ok: false, ignored: true }
}

export async function signInLocalAdmin(passphrase, { signal } = {}) {
  const payload = await requestAdminApi(ADMIN_SESSION_API_PATH, {
    method: 'POST',
    signal,
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ passphrase })
  })
  if (typeof payload.token !== 'string' || !payload.token) {
    throw new AdminApiError('Local sign-in did not return a session. Use npm run dev, not npm run preview.')
  }
  return payload.token
}

export async function getLocalAdminSession(token, { signal } = {}) {
  if (!token || token === 'cloudflare-control-desk') return null
  const payload = await requestAdminApi(ADMIN_SESSION_API_PATH, {
    signal,
    headers: createAdminRequestHeaders(token, { Accept: 'application/json' })
  })
  return payload.authenticated === true ? payload : null
}

export async function signOutLocalAdmin(token) {
  if (!token) return
  await requestAdminApi(ADMIN_SESSION_API_PATH, {
    method: 'DELETE', headers: createAdminRequestHeaders(token)
  })
}
