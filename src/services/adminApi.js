import { ADMIN_SESSION_API_PATH } from '../shared/websiteContentContract.js'

export class AdminApiError extends Error {
  constructor(message, status = 0, code = '') {
    super(message)
    this.name = 'AdminApiError'
    this.status = status
    this.code = code
  }
}

export async function requestAdminApi(path, options = {}) {
  const { responseType, ...requestOptions } = options
  let response
  try {
    response = await fetch(path, { ...requestOptions, credentials: 'same-origin' })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new AdminApiError('Cannot reach Control Desk. Check your connection and try again. Your draft has not been discarded.')
  }

  if (response.ok && responseType === 'blob') return response.blob()
  const payload = await response.json().catch(() => null)
  if (!response.ok) {
    const message = response.status === 401 && (path !== ADMIN_SESSION_API_PATH || options.method !== 'POST')
      ? 'Your admin session has expired. Sign in again to continue; your pending edits are kept.'
      : payload?.error || `Control Desk request failed (HTTP ${response.status}). Your draft has not been discarded.`
    throw new AdminApiError(message, response.status, payload?.code)
  }
  if (!payload || typeof payload !== 'object') {
    throw new AdminApiError('Control Desk returned an invalid response. Reload Content before saving again.', response.status)
  }
  return payload
}
