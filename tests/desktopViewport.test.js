import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { getViewportBounds } from '../src/shared/useDesktopViewport.js'

const visual = (height, offsetTop = 0, scale = 1) => ({ height, offsetTop, scale })

test('mobile browser bars can shrink innerHeight without shrinking the layout viewport', () => {
  assert.deepEqual(getViewportBounds({ visualViewport: visual(660), innerHeight: 660, layoutHeight: 800 }), { height: 660, top: 0, bottom: 140 })
})

test('visual-only keyboard resize and pan keep controls above the obscured area', () => {
  assert.deepEqual(getViewportBounds({ visualViewport: visual(380, 70), innerHeight: 800, layoutHeight: 800 }), { height: 380, top: 70, bottom: 350 })
})

test('layout-resizing keyboards do not apply a second bottom offset', () => {
  assert.deepEqual(getViewportBounds({ visualViewport: visual(380), innerHeight: 380, layoutHeight: 380 }), { height: 380, top: 0, bottom: 0 })
})

test('toolbar dismissal, rotation and desktop viewports use the full available height', () => {
  for (const height of [320, 393, 800, 900]) {
    assert.deepEqual(getViewportBounds({ visualViewport: visual(height), innerHeight: height, layoutHeight: height }), { height, top: 0, bottom: 0 })
  }
})

test('transient and unavailable visual viewport measurements have a safe fallback', () => {
  for (const viewport of [undefined, visual(0), visual(800)]) {
    assert.deepEqual(getViewportBounds({ visualViewport: viewport, innerHeight: 660, layoutHeight: 800 }), { height: 660, top: 0, bottom: 140 })
  }
  assert.deepEqual(getViewportBounds({ innerHeight: 660, layoutHeight: 0 }), { height: 660, top: 0, bottom: 0 })
  assert.equal(getViewportBounds({ innerHeight: 0, layoutHeight: 0 }), null)
})

test('pinch zoom retains the existing layout rather than resizing the entire desktop', () => {
  assert.equal(getViewportBounds({ visualViewport: visual(330, 0, 2), innerHeight: 660, layoutHeight: 800 }), null)
})

test('fractional viewport sizes do not round controls below the visible edge', () => {
  assert.deepEqual(getViewportBounds({ visualViewport: visual(659.625, 0.25), innerHeight: 660, layoutHeight: 800 }), { height: 659.625, top: 0.25, bottom: 140.125 })
})

test('viewport ownership survives mode changes and separates absolute from fixed offsets', () => {
  const read = path => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8')
  assert.match(read('core/AppShell.jsx'), /useDesktopViewport\(\)/)
  assert.doesNotMatch(read('core/Desktop.jsx'), /useDesktopViewport\(\)/)
  const desktop = read('styles/desktop.css')
  const base = desktop.match(/\.desktop\s*\{([^}]+)\}/)[1]
  assert.match(base, /height: calc\(var\(--desktop-viewport-height/)
  assert.doesNotMatch(base, /min-height:/)
  for (const [, taskbar] of desktop.matchAll(/\.taskbar\s*\{([^}]+)\}/g)) {
    assert.doesNotMatch(taskbar, /--desktop-viewport-bottom/, 'absolute taskbar must not double-apply the fixed viewport offset')
  }
  assert.match(read('styles/hotline.css'), /bottom: calc\(var\(--desktop-viewport-bottom/)
  for (const path of ['core/BiosBoot.css', 'modes/arcade/arcade.css']) {
    assert.match(read(path), /height: var\(--desktop-viewport-height/)
  }
  const hook = read('shared/useDesktopViewport.js')
  for (const event of ['resize', 'pageshow', 'visibilitychange', 'scroll', 'focusin', 'focusout']) {
    assert.ok(hook.includes(`addEventListener('${event}', schedule)`))
    assert.ok(hook.includes(`removeEventListener('${event}', schedule)`))
  }
  assert.match(hook, /cancelAnimationFrame\(frame\)/)
})
