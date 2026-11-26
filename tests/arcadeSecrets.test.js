import assert from 'node:assert/strict'
import test from 'node:test'
import { ARCADE_SECRETS, MOBILE_SNAKE_CODE, advanceSnakeCode, arcadeSecretsReducer, createArcadeSecrets } from '../src/modes/arcade/arcadeSecretState.js'

test('mobile Snake code needs all four deliberate deck inputs', () => {
  let progress = 0
  for (const [index, button] of MOBILE_SNAKE_CODE.entries()) {
    progress = advanceSnakeCode(progress, button)
    assert.equal(progress, index + 1)
  }
  assert.equal(progress, 4)
})

test('other deck actions interrupt the mobile Snake code without unlocking', () => {
  assert.equal(advanceSnakeCode(2, ''), 0)
  assert.equal(advanceSnakeCode(0, 'B'), 0)
  assert.equal(advanceSnakeCode(1, 'B'), 0)
  assert.equal(advanceSnakeCode(3, 'A'), 1)
})

test('arcade discoveries unlock once and cannot overwrite a later announcement', () => {
  const empty = createArcadeSecrets()
  const found = arcadeSecretsReducer(empty, { type: 'coin-return' })
  assert.deepEqual(empty.unlocked, [])
  assert.deepEqual(found.unlocked, ['coin-return'])
  assert.strictEqual(arcadeSecretsReducer(found, { type: 'coin-return' }), found)
  const code = arcadeSecretsReducer(found, { type: 'konami' })
  assert.equal(code.latest, 'konami')
  assert.strictEqual(arcadeSecretsReducer(code, { type: 'clear', id: 'coin-return' }), code)
  assert.equal(arcadeSecretsReducer(code, { type: 'clear', id: 'konami' }).latest, null)
})

test('catalogue stamp requires every current project without counting repeated selections', () => {
  const catalog = ['arcade-one', 'arcade-two', 'xr-one']
  let state = createArcadeSecrets()
  for (const id of ['arcade-one', 'arcade-one', 'arcade-two']) state = arcadeSecretsReducer(state, { type: 'visit', id, catalog })
  assert.equal(state.unlocked.includes('tour'), false)
  assert.equal(state.visited.length, 2)
  assert.strictEqual(arcadeSecretsReducer(state, { type: 'visit', id: 'missing', catalog }), state)
  state = arcadeSecretsReducer(state, { type: 'visit', id: 'xr-one', catalog })
  assert.deepEqual(state.unlocked, ['tour'])
  assert.equal(state.latest, 'tour')
})

test('empty catalogues cannot award a stamp and mode re-entry keeps discoveries without replaying effects', () => {
  const empty = createArcadeSecrets()
  assert.strictEqual(arcadeSecretsReducer(empty, { type: 'visit', id: '', catalog: [] }), empty)
  let state = arcadeSecretsReducer(empty, { type: 'coin-return' })
  state = arcadeSecretsReducer(state, { type: 'konami' })
  const resumed = createArcadeSecrets(state)
  assert.deepEqual(resumed.unlocked, ['coin-return', 'konami'])
  assert.equal(resumed.latest, null)
  assert.strictEqual(arcadeSecretsReducer(resumed, { type: 'konami' }), resumed)
  assert.equal(Object.keys(ARCADE_SECRETS).length, 3)
})
