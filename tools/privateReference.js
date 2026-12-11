import { readdir } from 'node:fs/promises'
import path from 'node:path'
import { isPrivateReferencePath } from '../src/shared/websiteContentContract.js'

export const PRIVATE_REFERENCE_GLOBS = [
  '**/[Cc][Oo][Dd][Ee][Xx] [Rr][Uu][Ll][Ee][Ss]',
  '**/[Cc][Oo][Dd][Ee][Xx] [Rr][Uu][Ll][Ee][Ss].*',
  '**/[Cc][Oo][Dd][Ee][Xx] [Rr][Uu][Ll][Ee][Ss]/**'
]

function blockPrivateRequest(request, response, next) {
  let pathname
  try { pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname) }
  catch { response.statusCode = 400; response.end(); return }
  if (!isPrivateReferencePath(pathname)) { next(); return }
  response.statusCode = 403
  response.end('Private local reference.')
}

// Vite copies public/ without consulting .gitignore. Check names before that
// copy; also block imports and CSS assets before any bundle is written.
export function privateReferenceGuard() {
  let publicDir
  let building = false
  return {
    name: 'chaos-private-reference',
    enforce: 'pre',
    configResolved(config) { publicDir = config.publicDir; building = config.command === 'build' },
    configureServer(server) { server.middlewares.use(blockPrivateRequest) },
    configurePreviewServer(server) { server.middlewares.use(blockPrivateRequest) },
    resolveId(id) {
      if (isPrivateReferencePath(id.split('?')[0])) this.error('Private local references cannot be bundled.')
    },
    load(id) {
      if (isPrivateReferencePath(id.split('?')[0])) this.error('Private local references cannot be bundled.')
    },
    generateBundle() {
      if (this.getWatchFiles().some(isPrivateReferencePath)) this.error('Private local references cannot be bundled.')
    },
    async buildStart() {
      if (!building || !publicDir) return
      const inspect = async directory => {
        let entries
        try { entries = await readdir(directory, { withFileTypes: true }) }
        catch (error) { if (error.code === 'ENOENT') return; throw error }
        for (const entry of entries) {
          if (isPrivateReferencePath(entry.name)) this.error('Private local reference found in public/. Build stopped without reading it.')
          if (entry.name !== '+' && entry.isDirectory()) await inspect(path.join(directory, entry.name))
        }
      }
      await inspect(publicDir)
    }
  }
}
