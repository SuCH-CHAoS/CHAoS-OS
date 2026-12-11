import { useCallback, useEffect, useRef, useState } from 'react'
import Desktop from './Desktop'
import ModeRouter from './ModeRouter'
import HotlineDevice from './HotlineDevice'
import BootScreen from './BootScreen'
import BillCipherTakeover from '../experiences/BillCipherTakeover'
import websiteContent, { updateWebsiteContent } from '../data/websiteContent'
import useWebsiteContentRevision from '../shared/useWebsiteContentRevision'
import { getSitePreferences, sitePreferenceStyles } from '../shared/sitePreferences'
import usePresentationPolicy from '../shared/usePresentationPolicy'
import useDesktopViewport from '../shared/useDesktopViewport'
import { loadRemoteWebsiteContent } from '../services/websiteContentRemote'

const HOTLINE_ACTION_LOCK_MS = 4500
const EXPERIENCE_THEME_BY_SCENE = {
  glitching: 'glitching',
  wakeup: 'wakeup',
  'wakeup-leaving': 'wakeup',
  samurai: 'samurai',
  runner: 'runner',
  'pantheon-aware': 'pantheon-aware'
}

function AppShell() {
  useWebsiteContentRevision()
  const preferences = getSitePreferences(websiteContent)
  usePresentationPolicy()
  useDesktopViewport()
  const [activeMode, setActiveMode] = useState(null)
  const [modeOptions, setModeOptions] = useState(null)
  const [booted, setBooted] = useState(false)
  const [hotlineMsg, setHotlineMsg] = useState('SYSTEM READY.')
  const [activeExperience, setActiveExperience] = useState(null)
  const [experienceScene, setExperienceScene] = useState('')
  const [desktopTheme, setDesktopTheme] = useState('')
  const [phoneVisible, setPhoneVisible] = useState(true)
  const [systemIndicator, setSystemIndicator] = useState(null)
  const [billTakeover, setBillTakeover] = useState(false)
  const [billDockHost, setBillDockHost] = useState(null)
  const [duckroComponent, setDuckroComponent] = useState(null)
  const [duckroActive, setDuckroActive] = useState(false)
  const [duckroVisit, setDuckroVisit] = useState(0)
  const duckroLaunchRef = useRef({ request: 0, loading: false })
  const duckroProgressRef = useRef(null)
  const hotlineLockRef = useRef({ lockedUntil: 0 })

  const publishHotlineMessage = useCallback((message, {
    idle = false,
    lockMs = HOTLINE_ACTION_LOCK_MS
  } = {}) => {
    if (!message) return false

    const now = Date.now()
    if (idle && now < hotlineLockRef.current.lockedUntil) {
      return false
    }

    setHotlineMsg(message)

    if (!idle) {
      hotlineLockRef.current.lockedUntil = now + lockMs
    }

    return true
  }, [])

  const publishIdleHotlineMessage = useCallback((message) => (
    preferences.phoneChatter && publishHotlineMessage(message, { idle: true, lockMs: 0 })
  ), [preferences.phoneChatter, publishHotlineMessage])

  useEffect(() => () => {
    duckroLaunchRef.current.request += 1
  }, [])

  useEffect(() => {
    let cancelled = false
    const controller = new AbortController()

    async function loadContent() {
      const result = await loadRemoteWebsiteContent({ signal: controller.signal })

      if (!cancelled && result.ok) {
        updateWebsiteContent(result.content)
      }
    }

    loadContent()

    return () => {
      cancelled = true
      controller.abort()
    }
  }, [])

  /* =========================
     HOTLINE CLICK COUNTER
  ========================= */

  const phoneClickRef = useRef({
    count: 0,
    lastClick: 0
  })

  const handlePhoneClick = () => {
    const now = Date.now()

    // Reset if clicks too slow
    if (now - phoneClickRef.current.lastClick > 2000) {
      phoneClickRef.current.count = 0
    }

    phoneClickRef.current.count++
    phoneClickRef.current.lastClick = now

    if (phoneClickRef.current.count === 3) {
      publishHotlineMessage('You like pressing buttons.')
    }

    if (phoneClickRef.current.count === 5) {
      publishHotlineMessage('Do you like hurting other processes?')
      phoneClickRef.current.count = 0
    }
  }

  const launchMode = useCallback((mode, options = {}) => {
    setModeOptions(options)
    setActiveMode(mode)
  }, [])

  const stopDuckro = useCallback((reopen = false) => {
    duckroLaunchRef.current.request += 1
    duckroLaunchRef.current.loading = false
    if (reopen === true) setDuckroVisit((visit) => visit + 1)
    else setDuckroActive(false)
  }, [])

  const launchDuckro = useCallback(async () => {
    const gate = duckroLaunchRef.current
    if (duckroActive) {
      window.dispatchEvent(new Event('chaos-duckro-open'))
      return
    }
    if (gate.loading || activeMode) return
    if (activeExperience || billTakeover) {
      publishHotlineMessage('Finish the current anomaly first. The duck is prepared to wait. Badly.')
      return
    }
    gate.loading = true
    const request = ++gate.request
    publishHotlineMessage('pond.tmp is requesting pond privileges. That cannot be right.')
    try {
      const module = await import('../experiences/duckro/DuckroTakeover')
      if (request !== gate.request) return
      gate.loading = false
      setDuckroComponent(() => module.default)
      setDuckroActive(true)
    } catch {
      if (request !== gate.request) return
      gate.loading = false
      publishHotlineMessage('pond.tmp could not open. No ducks harmed. Try again.')
    }
  }, [activeExperience, activeMode, billTakeover, duckroActive, publishHotlineMessage])

  const handleBillTakeoverChange = useCallback((active) => {
    if (active) stopDuckro()
    setBillTakeover(active)
  }, [stopDuckro])

  const launchExperience = useCallback((key, options = {}) => {
    stopDuckro()
    setActiveExperience({ key, options, startedAt: Date.now() })
  }, [stopDuckro])

  const finishExperience = useCallback(() => {
    setExperienceScene('')
    setPhoneVisible(true)
    setActiveExperience(null)
  }, [])

  const handleExperienceSceneChange = useCallback((scene) => {
    setExperienceScene(scene)

    // An experience changes the existing desktop environment until the next reload.
    const nextTheme = EXPERIENCE_THEME_BY_SCENE[scene]
    if (nextTheme) {
      setDesktopTheme(nextTheme)
    }
  }, [])

  const exitMode = useCallback(() => {
    setModeOptions(null)
    setActiveMode(null)
  }, [])

  const restoreReality = useCallback(() => {
    setBillTakeover(false)
    publishHotlineMessage('Reality reassembled. The triangle is no longer watching.', { lockMs: 5200 })
  }, [publishHotlineMessage])

  /* =========================
     BOOT SCREEN
  ========================= */

  if (!booted) {
    return <BootScreen preferences={preferences} onFinish={() => setBooted(true)} />
  }

  const DuckroComponent = duckroComponent

  return (
    <div style={sitePreferenceStyles(preferences)} className={`app-shell ${activeExperience ? 'has-active-experience' : ''} ${billTakeover ? 'is-bill-takeover' : ''} ${duckroActive ? 'is-duckro' : ''}`.trim()}>
      {!activeMode && (
        <Desktop
          experience={activeExperience}
          experienceScene={experienceScene}
          desktopTheme={desktopTheme}
          onLaunchMode={launchMode}
          onExperienceRequest={launchExperience}
          onExperienceComplete={finishExperience}
          onExperienceSceneChange={handleExperienceSceneChange}
          billTakeover={billTakeover}
          billDockRef={setBillDockHost}
          onBillTakeoverChange={handleBillTakeoverChange}
          onBeforeAdminOpen={stopDuckro}
          onDuckroRequest={launchDuckro}
          onSystemIndicatorChange={setSystemIndicator}
          systemIndicator={systemIndicator}
          setHotlineMsg={publishHotlineMessage}
          setIdleHotlineMsg={publishIdleHotlineMessage}
          setPhoneVisible={setPhoneVisible}
        />
      )}

      {activeMode && (
        <ModeRouter
          billTakeover={billTakeover}
          billDockRef={setBillDockHost}
          activeModeId={activeMode}
          modeOptions={modeOptions}
          onExit={exitMode}
          setHotlineMsg={publishHotlineMessage}
          setIdleHotlineMsg={publishIdleHotlineMessage}
        />
      )}

      {billTakeover && (
        <BillCipherTakeover
          dockHost={billDockHost}
          onRestore={restoreReality}
          setHotlineMsg={publishHotlineMessage}
        />
      )}

      {duckroActive && DuckroComponent && (
        <DuckroComponent key={duckroVisit} activeMode={activeMode} onComplete={stopDuckro} setHotlineMsg={publishHotlineMessage} savedProgress={duckroProgressRef.current} onProgress={(progress) => { duckroProgressRef.current = progress }} />
      )}

      {/* GLOBAL PHONE - SINGLE INSTANCE */}
      {phoneVisible && (
        <HotlineDevice
          message={hotlineMsg}
          desktop={!activeMode}
          onClick={handlePhoneClick}
        />
      )}
    </div>
  )
}

export default AppShell
