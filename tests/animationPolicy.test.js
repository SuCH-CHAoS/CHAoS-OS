import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'

test('website motion has no OS-driven disablement, saved preference or FX toggle', () => {
  const inspect = (directory) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const url = new URL(entry.name + (entry.isDirectory() ? '/' : ''), directory)
      if (entry.isDirectory()) inspect(url)
      else if (/\.(css|jsx?)$/.test(entry.name)) {
        assert.doesNotMatch(
          readFileSync(url, 'utf8'),
          /prefers-reduced-motion|data-motion|chaos-motion|MotionToggle|motion-toggle|motionPreference|useReducedMotion|isReducedMotion/,
          url.pathname
        )
      }
    }
  }
  inspect(new URL('../src/', import.meta.url))
})
