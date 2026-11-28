import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import {
  appendArrayItemAtPath,
  applyRawDrafts,
  cloneJsonValue,
  ensureUniqueStringId,
  getNextNumericId,
  getValueAtPath,
  removeArrayItemAtPath,
  setValueAtPath
} from '../src/windows/admin/editorUtils.js'
import { hasStructuredSectionShape } from '../src/windows/admin/structuredSections.js'

const seed = JSON.parse(await readFile(new URL('../src/data/websiteContent.json', import.meta.url), 'utf8'))

function originalSetValueAtPath(source, path, value) {
  if (!path.length) return cloneJsonValue(value)
  const copy = cloneJsonValue(source)
  let cursor = copy
  for (const key of path.slice(0, -1)) cursor = cursor[key]
  cursor[path.at(-1)] = cloneJsonValue(value)
  return copy
}

function freezeDeep(value) {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(freezeDeep)
    Object.freeze(value)
  }
  return value
}

test('editor field updates match the original implementation for every website section', () => {
  const source = freezeDeep(cloneJsonValue(seed))
  const changes = [
    [['desktop', 'icons', 0, 'label'], 'Updated icon'],
    [['about', 'name'], 'Updated name'],
    [['about', 'profileImage'], undefined],
    [['socials', 'links', 0, 'label'], 'Updated social'],
    [['applications', 'categories', 0, 'label'], 'Updated category'],
    [['shell', 'projects', 0, 'title'], 'Updated project'],
    [['arcade', 'projects', 0, 'platforms'], ['Desktop', 'Mobile']],
    [[], { replacement: true }]
  ]

  for (const [path, value] of changes) {
    assert.deepEqual(setValueAtPath(source, path, value), originalSetValueAtPath(source, path, value))
  }
  assert.deepEqual(source, seed)
})

test('inserting values and resetting sections does not mutate saved data or caller values', () => {
  const replacement = { name: 'Draft', focus: ['Systems'] }
  const draft = setValueAtPath(seed, ['about'], replacement)
  replacement.focus.push('Changed outside the editor')
  assert.deepEqual(draft.about.focus, ['Systems'])
  const restored = setValueAtPath(draft, ['about'], seed.about)
  assert.deepEqual(restored, seed)
  assert.notStrictEqual(restored.about, seed.about)
})

test('category and project CRUD retains JSON values and leaves source arrays intact', () => {
  const source = freezeDeep(cloneJsonValue(seed))
  const path = ['applications', 'categories']
  const category = { id: 'new-category', label: 'New Category', summary: '', projects: [] }
  const added = appendArrayItemAtPath(source, path, category)
  assert.equal(getValueAtPath(added, path).length, source.applications.categories.length + 1)
  category.projects.push({ id: 'external' })
  assert.deepEqual(getValueAtPath(added, path).at(-1).projects, [])
  assert.deepEqual(removeArrayItemAtPath(added, path, added.applications.categories.length - 1), source)
})

test('optional assets and unsaved edits retain identical backup JSON semantics', () => {
  const cleared = setValueAtPath(seed, ['about', 'profileImage'], undefined)
  const next = setValueAtPath(cleared, ['about', 'name'], 'Unsaved edit')
  const expected = originalSetValueAtPath(cleared, ['about', 'name'], 'Unsaved edit')
  assert.equal(JSON.stringify(next), JSON.stringify(expected))
  assert.equal(JSON.parse(JSON.stringify(next)).about.name, 'Unsaved edit')
  const saved = cloneJsonValue(next)
  assert.equal(Object.hasOwn(saved.about, 'profileImage'), false)
  assert.equal(saved.about.name, 'Unsaved edit')
})

test('generated identifiers remain unique after additions and removals', () => {
  assert.equal(ensureUniqueStringId(['new-category', 'new-category-2'], 'New Category'), 'new-category-3')
  assert.equal(getNextNumericId([{ id: 2 }, { id: 7 }, { id: 'invalid' }]), 8)
  assert.equal(getNextNumericId([]), 1)
})

test('field updates copy their ancestors and preserve untouched section identity', () => {
  const source = freezeDeep(cloneJsonValue(seed))
  const draft = setValueAtPath(source, ['desktop', 'icons', 0, 'label'], 'New label')
  assert.notStrictEqual(draft, source)
  assert.notStrictEqual(draft.desktop, source.desktop)
  assert.notStrictEqual(draft.desktop.icons, source.desktop.icons)
  assert.notStrictEqual(draft.desktop.icons[0], source.desktop.icons[0])
  assert.strictEqual(draft.desktop.icons[1], source.desktop.icons[1])
  assert.strictEqual(draft.about, source.about)
  assert.strictEqual(draft.applications, source.applications)
  assert.equal(source.desktop.icons[0].label, seed.desktop.icons[0].label)
})

test('root arrays and nested arrays retain their types during field updates', () => {
  const source = freezeDeep([{ rows: [['first', 'second']] }, { untouched: true }])
  const path = [0, 'rows', 0, 1]
  const draft = setValueAtPath(source, path, 'Changed')
  assert.deepEqual(draft, originalSetValueAtPath(source, path, 'Changed'))
  assert.ok(Array.isArray(draft))
  assert.ok(Array.isArray(draft[0].rows))
  assert.ok(Array.isArray(draft[0].rows[0]))
  assert.strictEqual(draft[1], source[1])
})

test('invalid paths still throw instead of silently creating missing containers', () => {
  for (const source of [undefined, null, 1, {}, { missing: null }, { missing: 'text' }]) {
    assert.throws(() => originalSetValueAtPath(source, ['missing', 'field'], 'value'), TypeError)
    assert.throws(() => setValueAtPath(source, ['missing', 'field'], 'value'), TypeError)
  }
})

test('raw drafts are applied before subsequent structured edits instead of overriding them later', () => {
  const original = cloneJsonValue(seed)
  const sections = [{ id: 'all', label: 'All Content', path: [] }, { id: 'about', label: 'About', path: ['about'] }]
  const rawContent = setValueAtPath(seed, ['about', 'name'], 'Raw name')
  const committed = applyRawDrafts(seed, { all: JSON.stringify(rawContent) }, sections)
  const edited = setValueAtPath(committed, ['about', 'role'], 'Later structured edit')
  assert.equal(edited.about.name, 'Raw name')
  assert.equal(edited.about.role, 'Later structured edit')
  assert.deepEqual(seed, original)
})

test('invalid raw drafts identify the section without changing existing content', () => {
  const original = cloneJsonValue(seed)
  assert.throws(() => applyRawDrafts(seed, { about: '{' }, [{ id: 'about', label: 'About', path: ['about'] }]), /Invalid JSON in About/)
  assert.deepEqual(seed, original)
})

test('structured editors accept the current content and empty project/category lists', () => {
  const sections = ['desktop', 'about', 'socials', 'applications-root', 'applications-projects', 'shell-projects', 'shell-networking', 'arcade-projects']
  for (const section of sections) assert.equal(hasStructuredSectionShape(section, seed), true, section)
  const empty = cloneJsonValue(seed)
  empty.applications.categories = []
  empty.shell.projects = []
  empty.shell.networkingProjects = []
  empty.arcade.projects = []
  for (const section of sections) assert.equal(hasStructuredSectionShape(section, empty), true, section)
})

test('malformed raw collections use JSON instead of crashing a structured editor', () => {
  assert.equal(hasStructuredSectionShape('about', { about: {} }), false)
  assert.equal(hasStructuredSectionShape('applications-projects', { applications: { categories: [null] } }), false)
  const malformed = setValueAtPath(seed, ['shell', 'projects'], [{ highlights: null }])
  assert.equal(hasStructuredSectionShape('shell-projects', malformed), false)
})
