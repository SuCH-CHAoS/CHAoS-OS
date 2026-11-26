import assert from 'node:assert/strict'
import test from 'node:test'
import {
  clampDuckPosition,
  createDuckroState,
  duckroReducer,
  DUCKLINGS,
  DUCK_QUOTES,
  DUCK_COURSES
} from '../src/experiences/duckro/duckroState.js'
import { advanceDuckHeading, DUCK_SIZE, getDuckTrail, overlaps, placeDucks } from '../src/experiences/duckro/duckPlacement.js'

const reduce = (state, type, details = {}) => duckroReducer(state, { type, ...details })
const activeState = () => reduce(reduce(createDuckroState(), 'arrive'), 'ready')

test('duck heading follows real horizontal travel, retaining direction through tiny reversals', () => {
  let heading = { facing: 'right', anchorX: 100 }
  heading = advanceDuckHeading(heading, 160)
  assert.equal(heading.facing, 'right')
  for (const x of [159, 157, 155, 153]) {
    heading = advanceDuckHeading(heading, x)
    assert.equal(heading.facing, 'right')
  }
  heading = advanceDuckHeading(heading, 152)
  assert.equal(heading.facing, 'left')
  heading = advanceDuckHeading(heading, 80)
  assert.equal(heading.facing, 'left')
  for (const x of [80, 83, 81, 87]) {
    heading = advanceDuckHeading(heading, x)
    assert.equal(heading.facing, 'left')
  }
  assert.equal(advanceDuckHeading(heading, 88).facing, 'right')
})

test('stationary and purely vertical movement cannot change a duck heading', () => {
  for (const facing of ['right', 'left']) {
    const heading = { facing, anchorX: 100 }
    assert.strictEqual(advanceDuckHeading(heading, 100), heading)
  }
})

test('DuckRO arrives in stages and ignores interactions until ready', () => {
  const initial = createDuckroState()
  assert.equal(initial.phase, 'leak')
  assert.strictEqual(reduce(initial, 'tap'), initial)
  assert.strictEqual(reduce(initial, 'feed'), initial)
  assert.equal(reduce(initial, 'arrive').phase, 'arrival')
  assert.equal(activeState().phase, 'active')
})

test('duck clicks rotate dialogue and trigger a bounded parade', () => {
  let state = activeState()
  for (let index = 0; index < DUCK_QUOTES.length; index++) state = reduce(state, 'tap')
  assert.equal(state.taps, DUCK_QUOTES.length)
  assert.equal(state.riot, true)
  assert.equal(reduce(state, 'settle').riot, false)
  assert.equal(reduce(reduce(state, 'settle'), 'tap').message, DUCK_QUOTES[0])
})

test('pea feeding caps the budget and does not mutate the previous state', () => {
  const initial = Object.freeze(activeState())
  let state = initial
  for (let index = 0; index < 30; index++) state = reduce(state, 'feed')
  assert.equal(state.peas, 3)
  assert.equal(initial.peas, 0)
})

test('six deliberate feeds trigger eating only after two clear warnings', () => {
  let state = activeState()
  for (let index = 0; index < 3; index++) state = reduce(state, 'feed')
  assert.equal(state.phase, 'active')
  assert.equal(state.peas, 3)
  state = reduce(state, 'feed')
  assert.match(state.message, /do not feed/)
  assert.equal(state.phase, 'active')
  state = reduce(state, 'feed')
  assert.match(state.message, /Last warning/)
  state = reduce(state, 'feed')
  assert.equal(state.phase, 'eating')
  assert.equal(state.bites, 0)
  assert.equal(state.riot, false)
  for (const type of ['arrive', 'ready', 'tap', 'feed', 'collect', 'drag', 'promote', 'receipt']) {
    assert.strictEqual(reduce(state, type, { id: DUCKLINGS[0].id }), state)
  }
})

test('eating consumes five courses and restoring keeps previous progress', () => {
  let state = reduce(activeState(), 'collect', { id: DUCKLINGS[0].id })
  for (let index = 0; index < 6; index++) state = reduce(state, 'feed')
  for (let index = 0; index < DUCK_COURSES.length; index++) {
    assert.equal(state.phase, 'eating')
    state = reduce(state, 'bite')
    assert.equal(state.bites, index + 1)
    assert.equal(state.message, DUCK_COURSES[index].message)
  }
  assert.equal(state.phase, 'eaten')
  assert.strictEqual(reduce(state, 'bite'), state)
  const restored = reduce(state, 'restore')
  assert.equal(restored.phase, 'active')
  assert.equal(restored.bites, 0)
  assert.equal(restored.peas, 3)
  assert.deepEqual(restored.recruits, [DUCKLINGS[0].id])
  assert.strictEqual(reduce(restored, 'restore'), restored)
})

test('an interrupted meal can be restored or evicted without late bites', () => {
  let state = activeState()
  for (let index = 0; index < 6; index++) state = reduce(state, 'feed')
  state = reduce(state, 'bite')
  const restored = reduce(state, 'restore')
  assert.strictEqual(reduce(restored, 'bite'), restored)
  const leaving = reduce(state, 'leave')
  assert.equal(leaving.bites, 0)
  assert.strictEqual(reduce(leaving, 'bite'), leaving)
  assert.strictEqual(reduce(leaving, 'restore'), leaving)
})

test('five unique recruits unlock one promotion without a mode requirement', () => {
  let state = activeState()
  assert.strictEqual(reduce(state, 'promote'), state)
  assert.strictEqual(reduce(state, 'receipt'), state)
  assert.strictEqual(reduce(state, 'collect', { id: 'unknown' }), state)
  assert.equal(DUCKLINGS.length, 5)
  assert.equal(new Set(DUCKLINGS.map(duck => duck.id)).size, 5)
  for (const { id } of DUCKLINGS) {
    state = reduce(state, 'collect', { id })
    assert.strictEqual(reduce(state, 'collect', { id }), state)
  }
  const promoted = reduce(state, 'promote')
  assert.equal(promoted.promoted, true)
  assert.equal(promoted.receipt, true)
  assert.strictEqual(reduce(promoted, 'promote'), promoted)
  assert.equal(reduce(promoted, 'receipt').receipt, false)
})

test('reopening DuckRO preserves progress but not an old exit or eating phase', () => {
  let state = activeState()
  for (const { id } of DUCKLINGS) state = reduce(state, 'collect', { id })
  state = reduce(state, 'promote')
  for (let index = 0; index < 6; index++) state = reduce(state, 'feed')
  const reopened = createDuckroState(reduce(state, 'leave'))
  assert.equal(reopened.phase, 'leak')
  assert.equal(reopened.bites, 0)
  assert.equal(reopened.riot, false)
  assert.deepEqual(reopened.recruits, state.recruits)
  assert.notStrictEqual(reopened.recruits, state.recruits)
  assert.equal(reopened.promoted, true)
  assert.equal(reopened.peas, 3)
  assert.equal(reopened.feedAttempts, 3)
})

test('all five ducks spread across the available desktop without a reserved row', () => {
  const ids = DUCKLINGS.map(duck => duck.id)
  for (const width of [320, 390, 540, 667, 768, 1024, 1440, 1920]) {
    const height = width < 768 ? 568 : 900
    const positions = placeDucks(ids, width, height, [])
    assert.ok(positions)
    assert.equal(Object.keys(positions).length, 5)
    assert.ok(new Set(Object.values(positions).map(point => point.y)).size >= 3)
    const rectangles = Object.values(positions).map(point => ({ ...point, width: DUCK_SIZE, height: DUCK_SIZE }))
    for (let index = 0; index < rectangles.length; index++) {
      const box = rectangles[index]
      assert.ok(box.x >= 8 && box.x + DUCK_SIZE <= width - 8)
      assert.ok(box.y >= 8 && box.y + DUCK_SIZE <= height - 8)
      assert.ok(rectangles.slice(index + 1).every(other => !overlaps(box, other)))
    }
  }
})

test('five followers trail outside the main duck and remain inside narrow viewports', () => {
  for (const width of [320, 390, 540, 768, 1440]) {
    for (const x of [8, (width - 100) / 2, width - 108]) {
      const { side, step } = getDuckTrail(x, width)
      const start = side === 'right' ? x + 108 : x - 8 - 24 - 4 * step
      const end = start + 24 + 4 * step
      assert.ok(start >= 8 && end <= width - 8)
      assert.ok(end <= x - 8 || start >= x + 108)
      assert.ok(step >= 17.5)
    }
  }
})

test('a crowded desktop uses only genuinely free spots without manufacturing space', () => {
  const ids = DUCKLINGS.map(duck => duck.id)
  const positions = placeDucks(ids, 320, 568, [{ x: 64, y: 0, width: 256, height: 568 }])
  assert.ok(positions)
  for (const point of Object.values(positions)) assert.ok(point.x + DUCK_SIZE <= 56)
})

test('compact placement fits five around phone controls without shifting the desktop', () => {
  const obstacles = [
    ...[[36.5, 10], [193.5, 10], [36.5, 90], [193.5, 90], [36.5, 170]].map(([x, y]) => ({ x, y, width: 90, height: 70 })),
    { x: 0, y: 536, width: 320, height: 32 },
    { x: 8, y: 330, width: 100, height: 114.2 },
    { x: 10, y: 86.125, width: 296, height: 259.875 },
    { x: 274, y: 394.7, width: 40, height: 137.3 },
    { x: 81, y: 387.7, width: 190, height: 44 }
  ]
  const ids = DUCKLINGS.map(duck => duck.id)
  const positions = placeDucks(ids, 320, 568, obstacles)
  assert.equal(Object.keys(positions).length, 5)
  assert.ok(new Set(Object.values(positions).map(point => point.y)).size >= 2)
  for (const point of Object.values(positions)) {
    assert.ok(obstacles.every(box => !overlaps({ ...point, width: DUCK_SIZE, height: DUCK_SIZE }, box)))
  }
  assert.deepEqual(placeDucks(ids, 320, 568, obstacles, positions), positions)
})

test('placement avoids real occupied rectangles and retains safe previous positions', () => {
  const ids = DUCKLINGS.map(duck => duck.id)
  const obstacles = [
    { x: 8, y: 8, width: 520, height: 190 },
    { x: 900, y: 8, width: 240, height: 140 },
    { x: 120, y: 300, width: 720, height: 400 }
  ]
  const positions = placeDucks(ids, 1440, 900, obstacles)
  assert.ok(positions)
  for (const point of Object.values(positions)) {
    assert.ok(obstacles.every(box => !overlaps({ ...point, width: DUCK_SIZE, height: DUCK_SIZE }, box)))
  }
  assert.deepEqual(placeDucks(ids, 1440, 900, obstacles, positions), positions)
  const moved = { ...positions[ids[0]], width: DUCK_SIZE, height: DUCK_SIZE }
  const next = placeDucks(ids, 1440, 900, [...obstacles, moved], positions)
  assert.notDeepEqual(next[ids[0]], positions[ids[0]])
  for (const id of ids.slice(1)) assert.deepEqual(next[id], positions[id])
  assert.equal(placeDucks(ids, 320, 568, [{ x: 0, y: 0, width: 320, height: 568 }]), null)
})

test('relocating management three times reveals the handling achievement', () => {
  let state = activeState()
  for (let index = 0; index < 3; index++) state = reduce(state, 'drag')
  assert.equal(state.drags, 3)
  assert.ok(state.message.includes('MALLARD HANDLING'))
})

test('eviction is irreversible and late actions cannot restart DuckRO', () => {
  const leaving = reduce(reduce(activeState(), 'parade'), 'leave')
  assert.equal(leaving.phase, 'leaving')
  assert.equal(leaving.riot, false)
  for (const type of ['ready', 'arrive', 'tap', 'feed', 'drag', 'collect', 'promote', 'parade', 'leave']) {
    assert.strictEqual(reduce(leaving, type, { id: DUCKLINGS[0].id }), leaving)
  }
})

test('duck movement remains bounded at desktop, phone and short viewport sizes', () => {
  for (const [width, height] of [[1440, 900], [390, 844], [320, 568], [740, 360]]) {
    const low = clampDuckPosition(-1000, -1000, width, height)
    const high = clampDuckPosition(9999, 9999, width, height)
    assert.equal(low.x, 8)
    assert.equal(low.y, 64)
    assert.ok(high.x + 100 <= width)
    assert.ok(high.y + 122 <= height)
  }
})
