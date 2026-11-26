import test from 'node:test'
import assert from 'node:assert/strict'
import { advanceSnake, BOARD_COLUMNS, BOARD_ROWS, createFood, createInitialGameState, createSnakePainter, DIRECTIONS, queueDirection } from '../src/modes/arcade/snakeState.js'
import { createSnakeClock } from '../src/modes/arcade/snakeClock.js'

test('Snake retains its initial board, speed-independent moves and immutable state', () => {
  const game = createInitialGameState()
  const before = structuredClone(game)
  const next = advanceSnake(game, DIRECTIONS.ArrowRight)
  assert.deepEqual(next.snake[0], { x: 8, y: 6 })
  assert.equal(next.snake.length, 3)
  assert.equal(next.score, 0)
  assert.deepEqual(game, before)
  assert.notEqual(createInitialGameState().snake, game.snake)
})

test('all four walls wrap without ending the game', () => {
  for (const [head, direction, expected] of [
    [{ x: 21, y: 1 }, DIRECTIONS.ArrowRight, { x: 0, y: 1 }],
    [{ x: 0, y: 1 }, DIRECTIONS.ArrowLeft, { x: 21, y: 1 }],
    [{ x: 1, y: 0 }, DIRECTIONS.ArrowUp, { x: 1, y: 11 }],
    [{ x: 1, y: 11 }, DIRECTIONS.ArrowDown, { x: 1, y: 0 }]
  ]) {
    const next = advanceSnake({ ...createInitialGameState(), snake: [head] }, direction)
    assert.deepEqual(next.snake[0], expected)
    assert.equal(next.gameOver, false)
  }
})

test('food grows Snake and awards exactly 100 with a new unoccupied food cell', () => {
  const next = advanceSnake({ ...createInitialGameState(), food: { x: 8, y: 6 } }, DIRECTIONS.ArrowRight, () => 0)
  assert.equal(next.score, 100)
  assert.equal(next.snake.length, 4)
  assert.equal(next.snake.some(part => part.x === next.food.x && part.y === next.food.y), false)
})

test('self-collision ends once, while entering the departing tail is safe', () => {
  const snake = [{ x: 1, y: 1 }, { x: 1, y: 2 }, { x: 2, y: 2 }, { x: 2, y: 1 }]
  const current = { ...createInitialGameState(), snake }
  const safe = advanceSnake(current, DIRECTIONS.ArrowRight)
  assert.equal(safe.gameOver, false)
  const lost = advanceSnake(current, DIRECTIONS.ArrowDown)
  assert.equal(lost.gameOver, true)
  assert.equal(advanceSnake(lost, DIRECTIONS.ArrowRight), lost)
})

test('a completely filled board finishes without placing food inside the body', () => {
  const snake = Array.from({ length: BOARD_COLUMNS * BOARD_ROWS - 1 }, (_, i) => ({ x: (i + 1) % BOARD_COLUMNS, y: Math.floor((i + 1) / BOARD_COLUMNS) }))
  assert.equal(createFood([...snake, { x: 0, y: 0 }]), null)
  const next = advanceSnake({ ...createInitialGameState(), snake, food: { x: 0, y: 0 } }, DIRECTIONS.ArrowLeft)
  assert.equal(next.won, true)
  assert.equal(next.gameOver, true)
  assert.equal(next.food, null)
  assert.equal(next.score, 100)
})

test('two quick corners survive, while reversals, repeats and invalid input are ignored', () => {
  let queue = queueDirection([], DIRECTIONS.ArrowRight, DIRECTIONS.ArrowUp)
  assert.equal(queueDirection(queue, DIRECTIONS.ArrowRight, DIRECTIONS.ArrowUp), queue)
  assert.equal(queueDirection(queue, DIRECTIONS.ArrowRight, DIRECTIONS.ArrowDown), queue)
  queue = queueDirection(queue, DIRECTIONS.ArrowRight, DIRECTIONS.ArrowLeft)
  assert.deepEqual(queue, [DIRECTIONS.ArrowUp, DIRECTIONS.ArrowLeft])
  assert.equal(queueDirection(queue, DIRECTIONS.ArrowRight, DIRECTIONS.ArrowDown), queue)
  for (const invalid of [null, { x: 0.5, y: 0.5 }, DIRECTIONS.ArrowLeft]) {
    const empty = []
    assert.equal(queueDirection(empty, DIRECTIONS.ArrowRight, invalid), empty)
  }
})

test('the board painter changes only the head, old head and departing tail per ordinary move', () => {
  let writes = 0
  const cells = Array.from({ length: BOARD_COLUMNS * BOARD_ROWS }, () => ({ set className(value) { this.value = value; writes++ } }))
  const paint = createSnakePainter(cells)
  const initial = createInitialGameState()
  paint(initial)
  assert.equal(writes, 4)
  writes = 0
  paint(initial)
  assert.equal(writes, 0)
  const next = advanceSnake(initial, DIRECTIONS.ArrowRight)
  paint(next)
  assert.equal(writes, 3)
  assert.equal(cells[6 * BOARD_COLUMNS + 8].value, 'snake-cell is-snake is-head')
  assert.equal(cells[6 * BOARD_COLUMNS + 5].value, 'snake-cell')
  paint(initial)
  assert.equal(cells[6 * BOARD_COLUMNS + 8].value, 'snake-cell')
})

function fakeTime(step = () => true) {
  let time = 0
  let moves = 0
  const timers = new Map()
  let id = 0
  const clock = createSnakeClock(() => { moves++; return step() }, {
    now: () => time,
    setTimer: (callback, delay) => { timers.set(++id, { callback, at: time + delay }); return id },
    clearTimer: key => timers.delete(key)
  })
  return {
    clock, timers, moves: () => moves,
    wakeAt: (value) => {
      time = value
      const [key, timer] = timers.entries().next().value
      timers.delete(key)
      timer.callback()
    }
  }
}

test('one game timer runs at the original 200ms cadence without early moves', () => {
  const f = fakeTime()
  f.clock.start()
  assert.equal(f.timers.size, 1)
  f.wakeAt(199)
  assert.equal(f.moves(), 0)
  f.wakeAt(200)
  assert.equal(f.moves(), 1)
  f.wakeAt(405)
  assert.equal(f.moves(), 2)
  assert.equal([...f.timers.values()][0].at, 600)
  f.clock.stop()
  assert.equal(f.timers.size, 0)
})

test('long stalls discard catch-up moves; restart and visibility resume cannot duplicate loops', () => {
  const f = fakeTime()
  f.clock.start()
  f.wakeAt(2200)
  assert.equal(f.moves(), 1)
  assert.equal([...f.timers.values()][0].at, 2400)
  f.clock.stop()
  f.clock.start()
  f.clock.start()
  assert.equal(f.timers.size, 1)
  f.wakeAt(2400)
  assert.equal(f.moves(), 2)
  f.clock.stop()
  assert.equal(f.timers.size, 0)
})

test('game over cancels the game timer until an intentional restart', () => {
  const f = fakeTime(() => false)
  f.clock.start()
  f.wakeAt(200)
  assert.equal(f.moves(), 1)
  assert.equal(f.timers.size, 0)
  f.clock.start()
  assert.equal(f.timers.size, 1)
  f.clock.stop()
})
