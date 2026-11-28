import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtemp, mkdir, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import websiteConfig from '../vite.config.js'

test('Git excludes manual backups, credentials and private sync tools without hiding website assets', async t => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'chaos-ignore-test-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  await writeFile(path.join(root, '.gitignore'), await readFile(new URL('../.gitignore', import.meta.url)))
  execFileSync('git', ['init', '--quiet', root], { windowsHide: true })
  const privatePaths = [
    '.chaos-backups/content-sync/website.json.gz',
    '.chaos-backups/website-content/backup-001.json',
    'scripts/private/website-sync.mjs', 'Content Sync.cmd', '.env.local', '.dev.vars',
    '+', '+/reference.png'
  ]
  const ignored = execFileSync('git', ['check-ignore', '--no-index', '-z', '--stdin'], {
    cwd: root, encoding: 'utf8', windowsHide: true, input: privatePaths.join('\0') + '\0'
  }).split('\0').filter(Boolean)
  assert.deepEqual(ignored, privatePaths)
  for (const name of ['.env.example', 'public/website-assets/about/avatar.gif', 'src/assets/icons/github.png']) {
    const result = spawnSync('git', ['check-ignore', '--no-index', '--', name], {
      cwd: root, encoding: 'utf8', windowsHide: true
    })
    assert.equal(result.status, 1, name)
    assert.equal(result.stdout, '', name)
  }
})

test('Vite refuses private files through direct and filesystem URLs while serving public media', async t => {
  // Vite's Windows /@fs handler serves from the current drive's root.
  const parent = fileURLToPath(new URL('../../', import.meta.url))
  const root = await realpath(await mkdtemp(path.join(parent, '.chaos-private-serving-test-')))
  let server
  t.after(async () => {
    await server?.close()
    await rm(root, { recursive: true, force: true })
  })
  const privatePaths = ['.chaos-backups/content-sync/copy.json', 'scripts/private/tool.mjs', 'Content Sync.cmd', '.env.fixture', '.git/config', 'test.pem']
  for (const name of [...privatePaths, 'public/visible.txt']) {
    await mkdir(path.dirname(path.join(root, name)), { recursive: true })
    await writeFile(path.join(root, name), name === 'public/visible.txt' ? 'public fixture' : 'private fixture bytes')
  }
  const config = websiteConfig({ mode: 'test' })
  server = await createServer({
    ...config, root, configFile: false, logLevel: 'silent',
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { ...config.server, host: '127.0.0.1', port: 0, watch: { ignored: ['**/*'] } }
  })
  await server.listen()
  const origin = `http://127.0.0.1:${server.httpServer.address().port}`
  for (const name of privatePaths) {
    for (const route of ['/' + name, '/@fs/' + path.join(root, name).replaceAll('\\', '/')]) {
      const response = await fetch(origin + encodeURI(route))
      assert.equal(response.status, 403, route)
      assert.ok(!(await response.text()).includes('private fixture bytes'), route)
    }
  }
  const publicFile = await fetch(origin + '/visible.txt')
  assert.equal(publicFile.status, 200)
  assert.equal(await publicFile.text(), 'public fixture')
})
