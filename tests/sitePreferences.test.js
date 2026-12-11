import test from 'node:test'
import assert from 'node:assert/strict'
import { getSitePreferences, SITE_PREFERENCE_DEFAULTS, sitePreferenceStyles } from '../src/shared/sitePreferences.js'
import { BIOS_STEPS, BOOT_READY_MS, BOOT_HANDOFF_MS, advanceBoot } from '../src/shared/bootSequence.js'
import { getDirtyContentRoots, setValueAtPath } from '../src/windows/admin/editorUtils.js'
import { hasStructuredSectionShape } from '../src/windows/admin/structuredSections.js'

test('preferences are optional, immutable and do not change legacy content', () => {
  const content = { desktop: { icons: [] } }
  assert.deepEqual(getSitePreferences(content), SITE_PREFERENCE_DEFAULTS)
  assert.deepEqual(content, { desktop: { icons: [] } })
})
test('preferences bound unsafe values without dropping valid falsy settings', () => {
  const preferences = getSitePreferences({desktop:{preferences:{desktopTop:'url(https://invalid)',font:'unknown',wallpaper:'javascript:alert(1)',phoneIdleSeconds:-1,phoneChatter:false,showSystemStatus:false,bootSpeed:'quick',motion:'reduced'}}})
  assert.equal(preferences.desktopTop, '#0b5fa5')
  assert.equal(preferences.wallpaper, '')
  assert.equal(preferences.phoneIdleSeconds, 8)
  assert.equal(preferences.phoneChatter, false)
  assert.equal(preferences.showSystemStatus, false)
  assert.equal(preferences.bootSpeed, undefined, 'legacy quick boot cannot bypass the sequence')
  assert.equal(preferences.motion, undefined, 'legacy motion settings cannot disable animation')
  assert.equal(getSitePreferences({desktop:{preferences:{phoneHover:false}}}).phoneHover, undefined)
  assert.equal(getSitePreferences({desktop:{preferences:[]}}).font,'tahoma')
  assert.equal(sitePreferenceStyles(preferences)['--desktop-wallpaper'], 'none')
})
test('boot steps are bounded, ordered and preserve device logs', () => {
  let state={lines:[],progress:0,memory:'0K'}
  for (const step of BIOS_STEPS) {
    const next=advanceBoot(state,step)
    assert.ok(next.progress >= state.progress)
    assert.notEqual(next,state)
    state=next
  }
  assert.equal(state.progress,100)
  assert.equal(state.memory,'32768K OK')
  assert.ok(state.lines.some(line=>line.includes('IDE Secondary Slave')))
  const duration = BIOS_STEPS.reduce((total,step)=>total+step.delay,0) + BOOT_READY_MS + BOOT_HANDOFF_MS
  assert.ok(duration >= 7000 && duration <= 8500, `intentional bounded startup: ${duration}ms`)
  assert.ok(BIOS_STEPS.every(step => step.delay <= 500 && (step.memory || step.lines?.length)), 'each beat advances POST output')
})

test('preferences round-trip with the existing draft and backup contract', () => {
  const source = { desktop: { icons: [] }, about: {name:'Original'} }
  const draft = setValueAtPath(source, ['desktop', 'preferences'], { ...SITE_PREFERENCE_DEFAULTS, phoneChatter: false, bootTitle: 'MY OS' })
  const reloaded = JSON.parse(JSON.stringify(draft))
  assert.equal(getSitePreferences(reloaded).bootTitle,'MY OS')
  assert.equal(getSitePreferences(reloaded).phoneChatter,false)
  assert.strictEqual(draft.about,source.about)
  assert.equal(source.desktop.preferences,undefined)
  assert.equal(hasStructuredSectionShape('preferences', source),true)
})

test('dirty-section detection skips unchanged branches and tracks removals', () => {
  let visits = 0
  const largeUnchangedBranch = { toJSON() { visits++; return {projects:[]} } }
  const saved = { desktop: {title:'original'}, applications:largeUnchangedBranch, about:{} }
  const draft = {...saved, desktop:{title:'edited'}}
  assert.deepEqual(getDirtyContentRoots(draft,saved),['desktop'])
  assert.equal(visits,0)
  assert.deepEqual(getDirtyContentRoots({...saved,desktop:{title:'original'}},saved),[])
  delete draft.about
  assert.deepEqual(getDirtyContentRoots(draft,saved),['desktop','about'])
})

test('new structured groups reject malformed collections without changing their values', () => {
  const desktop = { icons: [], idleLines: [], securityTrayLines: [], billProbeMessages: [], chaosRevealLines: [] }
  assert.equal(hasStructuredSectionShape('desktop', { desktop }), true)
  assert.equal(hasStructuredSectionShape('desktop', { desktop: { ...desktop, systemStatusRows: [null] } }), false)
  for (const [section, key] of [['shell-eggs', 'terminalEasterEggs'], ['shell-aliases', 'easterEggAliases']]) {
    for (const value of [null, [], 'invalid', 1]) {
      assert.equal(hasStructuredSectionShape(section, { shell: { [key]: value } }), false)
    }
    assert.equal(hasStructuredSectionShape(section, { shell: { [key]: {} } }), true)
  }
})
