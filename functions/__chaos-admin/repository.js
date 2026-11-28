import { hasValidAdminSession, jsonResponse } from '../../cloudflare/admin.js'
import { importRepository, RepositoryImportError } from '../../cloudflare/repository.js'

export async function onRequestGet(context) {
  if (!(await hasValidAdminSession(context.request, context.env))) return jsonResponse({ error: 'Admin authentication is required.' }, 401)
  try {
    const result = await importRepository(context.request, context.env)
    return result instanceof Response ? result : jsonResponse(result)
  } catch (error) {
    return jsonResponse({ error: error instanceof RepositoryImportError ? error.message : 'Repository import failed. Check the connection and try again; your project has not changed.' }, error instanceof RepositoryImportError ? error.status : 502)
  }
}
