import test from 'node:test'
import assert from 'node:assert/strict'
import { createTextPlayback } from '../src/shared/textPlayback.js'

function fixture(lines, options = {}) {
  const timers = new Map()
  const updates = []
  let serial = 0
  let completed = 0
  const playback = createTextPlayback({
    lines,
    ...options,
    onUpdate: (state) => updates.push(state),
    onComplete: () => {
      completed += 1
    },
    setTimer(callback, delay) {
      const id = ++serial
      timers.set(id, { callback, delay })
      return id
    },
    clearTimer(id) {
      timers.delete(id)
    }
  })
  return {
    playback,
    updates,
    timers,
    get completed() {
      return completed
    },
    tick() {
      assert.equal(timers.size, 1, 'at most one scheduled update')
      const [id, timer] = timers.entries().next().value
      timers.delete(id)
      timer.callback()
    },
    drain() {
      let limit = 10000
      while (timers.size && limit-- > 0) this.tick()
      assert.ok(limit > 0, 'animation terminates')
    }
  }
}

test('typing keeps blank lines, line order, final text and one completion', () => {
  const f = fixture(['alpha', '', 'beta'])
  f.playback.start()
  f.tick()
  assert.deepEqual(f.updates[0], {
    visibleLines: ['al', '', ''],
    activeLineIndex: 0
  })
  f.drain()
  assert.deepEqual(f.updates.at(-1), {
    visibleLines: ['alpha', '', 'beta'],
    activeLineIndex: -1
  })
  assert.equal(f.completed, 1)
  f.playback.start()
  f.playback.resume()
  f.playback.finish()
  assert.equal(f.timers.size, 0)
  assert.equal(f.completed, 1)
})

test('hidden playback pauses and resumes at its existing position without duplicate timers', () => {
  const f = fixture(['abcdefghij'])
  f.playback.start()
  f.playback.start()
  f.tick()
  f.playback.pause()
  assert.equal(f.timers.size, 0)
  assert.equal(f.updates.length, 1)
  f.playback.resume()
  f.playback.resume()
  f.tick()
  assert.equal(f.updates.at(-1).visibleLines[0], 'abcd')
  f.drain()
  assert.equal(f.completed, 1)
})

test('starting in a hidden tab performs no work until visible', () => {
  const f = fixture(['hello'])
  f.playback.pause()
  f.playback.start()
  assert.equal(f.timers.size, 0)
  f.playback.resume()
  f.drain()
  assert.equal(f.completed, 1)
})

test('show all publishes complete text once and cancels pending typing', () => {
  const f = fixture(['a long description', 'a second line'])
  f.playback.start()
  const staleCallback = [...f.timers.values()][0].callback
  f.playback.finish()
  staleCallback()
  f.playback.finish()
  assert.equal(f.timers.size, 0)
  assert.equal(f.updates.length, 1)
  assert.deepEqual(f.updates[0].visibleLines, [
    'a long description',
    'a second line'
  ])
  assert.equal(f.completed, 1)
})

test('closing or replacing content cancels work and cannot launch a late completion', () => {
  const f = fixture(['do not launch'])
  f.playback.start()
  const staleCallback = [...f.timers.values()][0].callback
  f.playback.dispose()
  staleCallback()
  f.playback.resume()
  f.playback.finish()
  assert.equal(f.timers.size, 0)
  assert.equal(f.updates.length, 0)
  assert.equal(f.completed, 0)
})

test('empty output completes safely without leaving a timer', () => {
  const f = fixture([])
  f.playback.start()
  f.drain()
  assert.deepEqual(f.updates, [{ visibleLines: [], activeLineIndex: -1 }])
  assert.equal(f.completed, 1)
})

test('project typing batches long text into one update per four characters', () => {
  const f = fixture(['x'.repeat(1000)], { charactersPerTick: 4 })
  f.playback.start()
  f.drain()
  assert.equal(f.updates.length, 250)
  assert.equal(f.completed, 1)
})
