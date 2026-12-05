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

test('Shell project frames inherit shared window motion without overriding its origin', () => {
  const css = readFileSync(new URL('../src/styles/shell-window.css', import.meta.url), 'utf8')
  const projectFrame = css.match(/\.win98-window\.shell-project-window\s*\{([^}]+)\}/)?.[1]

  assert.ok(projectFrame, 'Shell project frame layout is present')
  assert.doesNotMatch(projectFrame, /animation(?:-[\w-]+)?\s*:|transform(?:-origin)?\s*:|will-change\s*:/)
  assert.doesNotMatch(css, /shellProjectFrameOpen/)
  assert.match(css, /animation: shellProjectShellBoot/)
  assert.match(css, /animation: shellProjectVisualBoot/)
})

test('desktop scene effects do not replace window entry, minimize or close animations', () => {
  const css = readFileSync(new URL('../src/experiences/experience.css', import.meta.url), 'utf8')
  const windowRules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(([,, declarations]) => /animation(?:-delay)?:/.test(declarations))
    .flatMap(([, selectors]) => selectors.split(/,(?![^()]*\))/))
    .filter((selector) => /\.desktop\.is-(?:pantheon-reset|wakeup-leaving)\s+\.win98-window/.test(selector))

  assert.equal(windowRules.length, 3, 'scene animation and deletion delay rules are covered')
  for (const selector of windowRules) {
    assert.match(selector, /\.has-played-open/, 'window entry finishes before scene effects')
    const exclusions = selector.match(/:not\(([^)]+)\)/)?.[1]
    assert.ok(exclusions, selector)
    for (const phase of ['closing', 'minimizing', 'closed']) {
      assert.ok(exclusions.split(',').some((value) => value.trim() === `.is-${phase}`), selector)
    }
  }
  assert.match(css, /animation: pantheonWorldRestart/)
  assert.match(css, /animation: wakeupDelete/)
  assert.match(css, /animation-delay: var\(--wakeup-delete-delay, 0ms\)/)
})

test('Wakeup choices stay mounted for coordinated exit and ignore repeated decisions', () => {
  const source = readFileSync(new URL('../src/experiences/ExperienceLayer.jsx', import.meta.url), 'utf8')
  const wakeup = source.split('function WakeupExperience(')[1]?.split('function SamuraiExperience(')[0]

  assert.ok(wakeup)
  assert.match(wakeup, /phase !== 'handshake' && \(\s*<DesktopTerminalWindow id="wakeup-choice"/)
  assert.match(wakeup, /onClick=\{stayInside\} disabled=\{phase !== 'choice'\}/)
  assert.match(wakeup, /onClick=\{leaveSystem\} disabled=\{phase !== 'choice'\}/)
  assert.match(wakeup, /schedule\(requestExit, 850\)/)
  assert.ok(wakeup.includes('.win98-window:not([hidden]):not(.experience-native-window)'), 'minimized windows do not delay visible deletion')
})
