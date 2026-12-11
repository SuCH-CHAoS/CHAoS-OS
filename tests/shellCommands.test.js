import test from 'node:test'
import assert from 'node:assert/strict'
import { getShellCollectionCommand, updateShellCommandHints } from '../src/shared/shellCommands.js'

test('public collection commands preserve the content collection identifiers', () => {
  assert.equal(getShellCollectionCommand(' Cybersecurity '), 'projects')
  assert.equal(getShellCollectionCommand('CYBERSECURITY'), 'projects')
  assert.equal(getShellCollectionCommand('Networking'), 'networking')
  for (const command of ['projects', 'cyber', '1', 'help', '']) {
    assert.equal(getShellCollectionCommand(command), null)
  }
})

test('legacy hosted command hints adapt without changing saved content or prose', () => {
  const source = ['Type PROJECTS to inspect shell work.', '  PROJECTS    - Open the shell lab index', '  NETWORKING  - Open the network build index', 'I build projects and security tools.', '+---- PROJECTS ----+']
  const before = [...source]
  const result = updateShellCommandHints(source)
  assert.deepEqual(source, before)
  assert.equal(result[0], 'Type CYBERSECURITY to inspect shell work.')
  assert.match(result[1], /^ {2}CYBERSECURITY\s+- Open the shell lab index$/)
  assert.equal(result[1].indexOf('-'), result[2].indexOf('-'))
  assert.equal(result[3], source[3])
  assert.equal(result[4], source[4])
  assert.deepEqual(updateShellCommandHints(result), result)
  assert.deepEqual(updateShellCommandHints([]), [])
})
