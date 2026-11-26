import assert from 'node:assert/strict'
import test from 'node:test'
import { KONAMI_SEQUENCE, isTouchDevice, shouldOpenWithSingleClick } from '../src/shared/desktopInput.js'

test('Konami retains the exact keyboard sequence in both modes', () => {
  assert.deepEqual(KONAMI_SEQUENCE, [
    'ARROWUP', 'ARROWUP', 'ARROWDOWN', 'ARROWDOWN',
    'ARROWLEFT', 'ARROWRIGHT', 'ARROWLEFT', 'ARROWRIGHT', 'B', 'A'
  ])
})

test('input detection preserves desktop, narrow-screen and touch behavior', () => {
  const oldWindow = Object.getOwnPropertyDescriptor(globalThis, 'window')
  const oldNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  try {
    delete globalThis.window
    assert.equal(isTouchDevice(), false)
    assert.equal(shouldOpenWithSingleClick(), false)

    for (const { narrow, points, touchEvent, touch, single } of [
      { narrow: false, points: 0, touchEvent: false, touch: false, single: false },
      { narrow: true, points: 0, touchEvent: false, touch: false, single: true },
      { narrow: false, points: 2, touchEvent: false, touch: true, single: true },
      { narrow: false, points: 0, touchEvent: true, touch: true, single: true }
    ]) {
      const windowStub = { matchMedia: (query) => { assert.equal(query, '(max-width: 768px)'); return { matches: narrow } } }
      if (touchEvent) windowStub.ontouchstart = null
      Object.defineProperty(globalThis, 'window', { configurable: true, value: windowStub })
      Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { maxTouchPoints: points } })
      assert.equal(isTouchDevice(), touch)
      assert.equal(shouldOpenWithSingleClick(), single)
    }
  } finally {
    if (oldWindow) Object.defineProperty(globalThis, 'window', oldWindow)
    else delete globalThis.window
    if (oldNavigator) Object.defineProperty(globalThis, 'navigator', oldNavigator)
    else delete globalThis.navigator
  }
})
