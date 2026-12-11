import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import { mkdtemp, mkdir, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { canonicalJson, compareSnapshots, contentMediaManifest, hashBytes, isContentPath, isMediaPath, mediaUrlForPath, readLocalMedia, safeLocalPath, safeRelativePath } from '../tools/contentMedia.js'

test('content/media scope never includes source code, platform routing, secrets, backups, or the protected location', () => {
  for (const name of ['src/data/websiteContent.json', 'public/cv/resume.pdf', 'public/scene.gif', 'src/assets/icons/folder.png', 'public/fonts/retro.woff2', 'public/data/labels.json']) assert.equal(isContentPath(name), true, name)
  for (const name of ['+', '+/photo.png', 'public/+/photo.png', '.env.local', 'src/core/Desktop.jsx', 'public/_routes.json', 'public/script.js', 'public/styles.css', 'scripts/private/tool.mjs', '.chaos-backups/copy.json', 'public/content-media-manifest.json']) assert.equal(isContentPath(name), false, name)
  assert.equal(isMediaPath('src/data/websiteContent.json'), false)
})

test('media paths reject traversal, Windows special names, alternate streams, control bytes and absolute paths', () => {
  for (const name of ['CODEX Rules', 'public/CODEX Rules.txt', 'src/assets/codex rules.png', 'public/CODEX Rules/file.gif']) {
    assert.equal(isContentPath(name), false, name)
    assert.throws(() => safeRelativePath(name), /Unsafe/)
  }
  for (const name of ['../file.png', '/file.png', 'public/../file.png', 'public\\file.png', 'public/CV.pdf:secret', 'public/CON.png', 'public/file. ', 'public//file.png', 'public/\nfile.png', 'public/.git/file.png']) assert.throws(() => safeRelativePath(name), /Unsafe/)
  assert.equal(safeRelativePath('public/cv/My CV.pdf'), 'public/cv/My CV.pdf')
})

test('comparison includes every nested field and media byte but ignores object-key formatting', () => {
  const file = bytes => ({ sha256: hashBytes(bytes), bytes: Buffer.from(bytes) })
  const left = { content: { section: { lines: ['first', 'second'], extra: { value: 5 } }, unknownSection: true }, files: { 'public/a.gif': file('one') } }
  const right = { content: { unknownSection: true, section: { extra: { value: 5 }, lines: ['first', 'second'] } }, files: { 'public/a.gif': file('one') } }
  assert.equal(compareSnapshots(left, right).equal, true)
  right.content.section.lines.reverse()
  assert.equal(compareSnapshots(left, right).json, true)
  right.files['public/a.gif'] = file('two')
  assert.deepEqual(compareSnapshots(left, right).changed, ['public/a.gif'])
  delete right.content.unknownSection
  assert.notEqual(canonicalJson(left.content), canonicalJson(right.content))
})

test('bundled media URLs encode spaces, hash marks and percent signs without changing filenames', () => {
  assert.equal(mediaUrlForPath('public/cv/My CV #1%.pdf'), '/cv/My%20CV%20%231%25.pdf')
  assert.equal(mediaUrlForPath('src/assets/phone.png'), '/_content-media/src/assets/phone.png')
  assert.throws(() => mediaUrlForPath('public/content-assets/about/file.gif'), /Not bundled/)
})

test('build inventory hashes all current media and excludes uploaded shadow copies', async t => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'chaos-media-test-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  for (const directory of ['src/data', 'src/assets', 'public/content-assets/about']) await mkdir(path.join(root, directory), { recursive: true })
  await writeFile(path.join(root, 'src/data/websiteContent.json'), '{"sample":true}')
  await writeFile(path.join(root, 'src/assets/phone.png'), 'source-image')
  await writeFile(path.join(root, 'public/content-assets/about/a.gif'), 'uploaded-image')
  await writeFile(path.join(root, 'public/wallpaper.webp'), 'wallpaper')
  await writeFile(path.join(root, 'public/_routes.json'), '{}')
  await writeFile(path.join(root, 'public/CODEX Rules.txt'), 'private fixture')
  await mkdir(path.join(root, 'src/assets/CODEX Rules'))
  await writeFile(path.join(root, 'src/assets/CODEX Rules/reference.png'), 'private fixture')
  const media = await readLocalMedia(root)
  assert.equal(Object.keys(media).length, 3)
  assert.equal(await safeLocalPath(root, 'public/new.png'), path.join(await realpath(root), 'public/new.png'))
  const emitted = []
  const plugin = contentMediaManifest()
  plugin.configResolved({ root })
  await plugin.generateBundle.call({ emitFile: file => emitted.push(file) })
  const manifest = JSON.parse(emitted.find(file => file.fileName === 'content-media-manifest.json').source)
  assert.deepEqual(manifest.files.map(file => file.path).sort(), ['public/wallpaper.webp', 'src/assets/phone.png'])
  assert.equal(manifest.contentSha256, hashBytes('{"sample":true}'))
  assert.equal(emitted.find(file => file.fileName === '_content-media/src/assets/phone.png').source.toString(), 'source-image')
  assert.equal(await readFile(path.join(root, 'public/wallpaper.webp'), 'utf8'), 'wallpaper')
})

test('media inventories cannot follow directory junctions into private files', async t => {
  const container = await mkdtemp(path.join(os.tmpdir(), 'chaos-media-junction-test-'))
  t.after(() => rm(container, { recursive: true, force: true }))
  const root = path.join(container, 'website'), outside = path.join(container, 'outside')
  await mkdir(path.join(root, 'public'), { recursive: true })
  await mkdir(outside)
  await writeFile(path.join(outside, 'private.png'), 'not-public')
  await symlink(await realpath(outside), path.join(root, 'public', 'linked'), 'junction')
  await assert.rejects(readLocalMedia(root), /symlink/)
  await assert.rejects(safeLocalPath(root, 'public/linked/private.png'), /Symlink/)
})
