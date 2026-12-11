import { Buffer } from 'node:buffer'
import { randomUUID, timingSafeEqual } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import process from 'node:process'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { contentMediaManifest, safeLocalPath } from './tools/contentMedia.js'
import { PRIVATE_REFERENCE_GLOBS, privateReferenceGuard } from './tools/privateReference.js'
import { ADMIN_ASSET_API_PATH, ADMIN_CONTENT_API_PATH, ADMIN_SESSION_API_PATH, MAX_ASSET_FILE_SIZE, hasWebsiteContentShape } from './src/shared/websiteContentContract.js'
import { ADMIN_REPOSITORY_API_PATH } from './src/shared/repositoryImport.js'
import { importRepository, RepositoryImportError } from './cloudflare/repository.js'
import { getUploadContentType, isSafeAnimatedSvg } from './src/shared/projectVisual.js'
import { safeAssetFolder, safeAssetName } from './cloudflare/admin.js'

const ADMIN_SESSION_TTL_MS = 30 * 60 * 1000

async function readRequestBody(request, limit = Infinity, binary = false) {
  const chunks = []
  let size = 0

  for await (const chunk of request) {
    size += chunk.length
    if (size > limit) throw new Error('Request exceeds the upload limit.')
    chunks.push(chunk)
  }

  const bytes = Buffer.concat(chunks)
  return binary ? bytes : bytes.toString('utf8')
}

function sendJson(response, statusCode, payload) {
  response.statusCode = statusCode
  response.setHeader('Cache-Control', 'no-store')
  response.setHeader('Content-Type', 'application/json; charset=utf-8')
  response.end(JSON.stringify(payload))
}

function safeCompareText(input, expected) {
  if (typeof input !== 'string' || !input || !expected) return false

  const inputBuffer = Buffer.from(input)
  const expectedBuffer = Buffer.from(expected)

  if (inputBuffer.length !== expectedBuffer.length) {
    return false
  }

  return timingSafeEqual(inputBuffer, expectedBuffer)
}

function getAdminToken(request) {
  const authorization = request.headers.authorization

  if (authorization?.startsWith('Bearer ')) {
    return authorization.slice('Bearer '.length)
  }

  const headerToken = request.headers['x-chaos-admin-token']
  return Array.isArray(headerToken) ? headerToken[0] : headerToken
}

function isLocalRequest(request) {
  const address = request.socket.remoteAddress

  return (
    address === '127.0.0.1' ||
    address === '::1' ||
    address === '::ffff:127.0.0.1'
  )
}

export function chaosAdminContentApi(adminPassphrase, githubToken) {
  const adminSessions = new Map()

  const createAdminSession = () => {
    const token = randomUUID()
    adminSessions.set(token, Date.now() + ADMIN_SESSION_TTL_MS)
    return token
  }

  const hasActiveAdminSession = (token) => {
    const expiresAt = adminSessions.get(token)

    if (!expiresAt) {
      return false
    }

    if (expiresAt < Date.now()) {
      adminSessions.delete(token)
      return false
    }

    return true
  }

  return {
    name: 'chaos-admin-content-api',
    apply: 'serve',
    configureServer(server) {
      const websiteContentPath = join(server.config.root, 'src', 'data', 'websiteContent.json')
      server.middlewares.use(ADMIN_REPOSITORY_API_PATH, async (request, response) => {
        if (!isLocalRequest(request) || !hasActiveAdminSession(getAdminToken(request))) return sendJson(response, 401, { error: 'Admin session required.' })
        if (request.method !== 'GET') return sendJson(response, 405, { error: 'Method not allowed.' })
        const controller = new AbortController()
        const cancel = () => { if (!response.writableEnded) controller.abort() }
        response.once('close', cancel)
        try {
          const url = new URL(request.originalUrl || `${ADMIN_REPOSITORY_API_PATH}${request.url}`, 'http://localhost')
          const result = await importRepository(new Request(url, { signal: controller.signal }), { CHAOS_GITHUB_TOKEN: githubToken })
          if (controller.signal.aborted) return
          if (result instanceof Response) {
            response.statusCode = result.status
            result.headers.forEach((value, name) => response.setHeader(name, value))
            response.end(Buffer.from(await result.arrayBuffer()))
          } else sendJson(response, 200, result)
        } catch (error) {
          if (!controller.signal.aborted) sendJson(response, error instanceof RepositoryImportError ? error.status : 502, { error: error instanceof RepositoryImportError ? error.message : 'Repository import failed. Your project has not changed.' })
        } finally { response.removeListener('close', cancel) }
      })

      server.middlewares.use(ADMIN_ASSET_API_PATH, async (request, response) => {
        if (!isLocalRequest(request) || !hasActiveAdminSession(getAdminToken(request))) return sendJson(response, 401, { error: 'Admin session required.' })
        if (request.method !== 'POST') return sendJson(response, 405, { error: 'Method not allowed.' })
        try {
          const bytes = await readRequestBody(request, MAX_ASSET_FILE_SIZE + 65536, true)
          const form = await new Request('http://localhost/upload', { method: 'POST', headers: { 'Content-Type': request.headers['content-type'] || '' }, body: bytes }).formData()
          const file = form.get('file')
          if (!(file instanceof File) || file.size > MAX_ASSET_FILE_SIZE) return sendJson(response, 400, { error: 'Choose a supported file, 12 MB or smaller.' })
          const contentType = await getUploadContentType(file)
          if (!contentType) return sendJson(response, 400, { error: 'This file type is not supported.' })
          if (contentType === 'image/svg+xml' && !isSafeAnimatedSvg(await file.text())) return sendJson(response, 400, { error: 'SVG contains unsupported or active content.' })
          const folder = safeAssetFolder(form.get('folder'))
          const name = `${randomUUID()}-${safeAssetName(file.name)}`
          const relative = `public/content-assets/${folder}`
          await mkdir(await safeLocalPath(server.config.root, relative), { recursive: true })
          await writeFile(await safeLocalPath(server.config.root, `${relative}/${name}`), Buffer.from(await file.arrayBuffer()))
          sendJson(response, 200, { publicUrl: `/content-assets/${folder}/${name}` })
        } catch { sendJson(response, 400, { error: 'File upload failed. Check its type and size.' }) }
      })

      server.middlewares.use(ADMIN_SESSION_API_PATH, async (request, response) => {
        try {
          if (!isLocalRequest(request)) {
            sendJson(response, 403, { ok: false })
            return
          }

          if (request.method === 'GET') {
            if (!hasActiveAdminSession(getAdminToken(request))) {
              return sendJson(response, 401, { error: 'Local admin sign-in required.' })
            }
            return sendJson(response, 200, { authenticated: true })
          }

          if (request.method === 'DELETE') {
            adminSessions.delete(getAdminToken(request))
            return sendJson(response, 200, { ok: true })
          }

          if (request.method !== 'POST') return sendJson(response, 405, { error: 'Method not allowed.' })

          if (!adminPassphrase) {
            sendJson(response, 503, { error: 'Local editing is not configured. Set CHAOS_ADMIN_PASSPHRASE in .env.local, restart npm run dev, then sign in here. Hosted credentials are not used locally.', code: 'LOCAL_ADMIN_NOT_CONFIGURED' })
            return
          }

          const requestBody = await readRequestBody(request, 4096)
          const parsedBody = JSON.parse(requestBody)

          if (!safeCompareText(parsedBody?.passphrase, adminPassphrase)) {
            sendJson(response, 401, { error: 'Local sign-in failed. Check your local passphrase.' })
            return
          }

          const token = createAdminSession()
          sendJson(response, 200, { ok: true, token })
        } catch {
          sendJson(response, 400, { error: 'Local sign-in request is invalid.' })
        }
      })

      server.middlewares.use(ADMIN_CONTENT_API_PATH, async (request, response, next) => {
        if (request.method !== 'GET' && request.method !== 'POST') {
          next()
          return
        }

        try {
          if (!isLocalRequest(request) || !hasActiveAdminSession(getAdminToken(request))) {
            sendJson(response, 401, {
              ok: false,
              error: 'Admin session required.'
            })
            return
          }

          if (request.method === 'GET') {
            const fileContent = await readFile(websiteContentPath, 'utf8')
            response.setHeader('Cache-Control', 'no-store')
            response.setHeader('Content-Type', 'application/json; charset=utf-8')
            response.end(fileContent)
            return
          }

          const requestBody = await readRequestBody(request)
          let parsedContent
          try { parsedContent = JSON.parse(requestBody) }
          catch { return sendJson(response, 400, { error: 'Content must be valid JSON. Your draft has not been saved.' }) }
          if (!hasWebsiteContentShape(parsedContent)) {
            return sendJson(response, 400, { error: 'Website content is incomplete. Keep all six top-level sections; your draft has not been saved.' })
          }
          const nextFileContent = `${JSON.stringify(parsedContent, null, 2)}\n`

          await writeFile(websiteContentPath, nextFileContent, 'utf8')
          server.watcher.emit('change', websiteContentPath)

          sendJson(response, 200, { ok: true })
        } catch {
          sendJson(response, 500, {
            ok: false,
            error: 'Local content could not be read or saved. Check file access; your draft is kept.'
          })
        }
      })
    }
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    server: {
      fs: {
        deny: [
          // Retain Vite's default protections when adding private project paths.
          '.env', '.env.*', '*.{crt,pem}', '**/.git/**',
          ...PRIVATE_REFERENCE_GLOBS,
          '**/.chaos-backups/**', '**/scripts/private/**', '**/Content Sync.cmd',
          '**/+', '**/+/**'
        ]
      }
    },
    plugins: [
      privateReferenceGuard(),
      react(),
      contentMediaManifest(),
      chaosAdminContentApi(env.CHAOS_ADMIN_PASSPHRASE, env.CHAOS_GITHUB_TOKEN)
    ]
  }
})
