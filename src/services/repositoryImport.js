import { requestAdminApi, AdminApiError } from './adminApi.js'
import { ADMIN_REPOSITORY_API_PATH, parseRepositoryUrl } from '../shared/repositoryImport.js'
import { PROJECT_VISUAL_TYPES } from '../shared/projectVisual.js'
import { MAX_ASSET_FILE_SIZE } from '../shared/websiteContentContract.js'

export async function loadRepository(url, { signal, token } = {}) {
  const repository = parseRepositoryUrl(url)
  const result = await requestAdminApi(`${ADMIN_REPOSITORY_API_PATH}?${new URLSearchParams({ url: repository.url })}`, {
    signal, headers: { Accept: 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }
  })
  const stringList = value => Array.isArray(value) && value.every(item => typeof item === 'string')
  if (result.url !== repository.url || !/^[a-f0-9]{40}$/i.test(result.commit ?? '')
    || !['title', 'summary', 'details'].every(key => typeof result[key] === 'string')
    || !['technologies', 'features', 'platforms', 'warnings'].every(key => stringList(result[key]))
    || !Array.isArray(result.visuals) || result.visuals.length > 8 || !result.visuals.every(item => item && typeof item.path === 'string' && Object.values(PROJECT_VISUAL_TYPES).includes(item.type))) {
    throw new AdminApiError('The repository response is incomplete. Your project has not changed.')
  }
  return result
}

export async function loadRepositoryVisual(repository, visual, { signal, token } = {}) {
  const query = new URLSearchParams({ url: repository.url, commit: repository.commit, asset: visual.path })
  const blob = await requestAdminApi(`${ADMIN_REPOSITORY_API_PATH}?${query}`, {
    signal, responseType: 'blob', headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) }
  })
  if (!Object.values(PROJECT_VISUAL_TYPES).includes(blob.type) || blob.size > MAX_ASSET_FILE_SIZE || !blob.size) {
    throw new AdminApiError('The repository visual is not a supported image or exceeds 12 MB.')
  }
  return new File([blob], visual.path.split('/').pop(), { type: blob.type })
}
