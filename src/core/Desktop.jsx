import { lazy, memo, Suspense, useCallback, useEffect, useState, useRef } from 'react'
import '../styles/desktop.css'
import Window, { WINDOW_CLOSE_REQUEST_EVENT, WINDOW_RESTORE_REQUEST_EVENT } from './Window'
import FallbackImage from '../components/FallbackImage'
import { BillCipherWallpaper } from '../experiences/BillCipherTakeover'
import DuckroDiscovery from '../experiences/duckro/DuckroDiscovery'
import { KONAMI_SEQUENCE, isTouchDevice } from '../shared/desktopInput'
import { useCompactDesktop } from '../shared/useDesktopViewport'


// WINDOWS
import AboutWindow from '../windows/AboutWindow'
import SocialsWindow from '../windows/SocialsWindow'
import ShellTerminalWindow from '../windows/ShellTerminalWindow'
import ShellProjectWindow from '../windows/ShellProjectWindow'
import ApplicationsExplorerWindow from '../windows/ApplicationsExplorerWindow'
import ApplicationsProjectWindow from '../windows/ApplicationsProjectWindow'
import { getProjectWindowId } from '../windows/shellData'
import { getApplicationsProjectWindowId } from '../windows/applicationsData'

// ICONS
import applicationsIcon from '../assets/icons/retro/applications.png'
import arcadeIcon from '../assets/icons/retro/arcade.png'
import shellIcon from '../assets/icons/retro/shell.png'
import aboutIcon from '../assets/icons/retro/about.png'
import socialsIcon from '../assets/icons/retro/socials.png'
import billCipherImg from '../assets/images/bill-cipher.png'

// TRAY ICONS
import netIcon from '../assets/tray/network.png'
import volumeIcon from '../assets/tray/volume.png'
import securityIcon from '../assets/tray/security.png'
import diskIcon from '../assets/tray/disk.png'
import websiteContent, { WEBSITE_CONTENT_UPDATED_EVENT } from '../data/websiteContent'
import { getSitePreferences } from '../shared/sitePreferences'

const ExperienceLayer = lazy(() => import('../experiences/ExperienceLayer'))

const desktopIconAssetMap = {
  applications: applicationsIcon,
  arcade: arcadeIcon,
  shell: shellIcon,
  about: aboutIcon,
  socials: socialsIcon
}

const DEFAULT_HOTLINE_LOCK = 4000
const ACTION_HOTLINE_LOCK = 6500
const DEFAULT_TASKBAR_HEIGHT = 36
const ADMIN_DASHBOARD_EXIT_ANIMATION_MS = 220
const MODE_DISPLAY_NAMES = {
  arcade: 'ARCADE'
}
const WINDOW_ESTIMATES = {
  about: { width: 620, height: 440 },
  socials: { width: 620, height: 360 },
  'shell-terminal': { width: 760, height: 540 },
  'shell-project': { width: 720, height: 520 },
  'applications-explorer': { width: 980, height: 660 },
  'applications-project': { width: 780, height: 620 },
  default: { width: 620, height: 440 }
}

const MATRIX_STREAMS = [
  '010101\\n101001\\n011010\\n001101\\n110010\\n010110',
  'K A N\\nA 9 7\\n0 1 1\\nC H A\\n0 S _',
  '110010\\n010111\\n100101\\n011001\\n001110\\n101010',
  'M A T\\nR I X\\n0 1 0\\n1 0 1\\n0 1 1',
  '001101\\n110010\\n010101\\n101100\\n011010\\n100101',
  'S I G\\nN A L\\n0 1 1\\n0 0 1\\n1 0 1',
  '101110\\n001011\\n110100\\n010011\\n101001\\n011100',
  'N E O\\n0 1 0\\n1 1 0\\n0 0 1\\n1 0 0',
  '011001\\n100110\\n001011\\n110100\\n010110\\n101001',
  'E X I\\nT _ 0\\n1 0 1\\n0 1 1\\n1 0 0',
  '100101\\n011010\\n110001\\n001110\\n101011\\n010100',
  'R E D\\nB L U\\nE 0 1\\n1 0 0\\n0 1 1',
  '010011\\n101100\\n001101\\n110010\\n011001\\n100110',
  'T H E\\nD O O\\nR 0 1\\n1 0 0\\n0 1 1',
  '110100\\n001011\\n101101\\n010010\\n100101\\n011010',
  'W A K\\nE U P\\n0 1 0\\n1 1 0\\n0 0 1',
  '001110\\n110001\\n010101\\n101010\\n011100\\n100011',
  'S E E\\nY O U\\n0 1 1\\n1 0 0\\n0 1 0',
  '101001\\n010110\\n110010\\n001101\\n100110\\n011001',
  'S Y S\\nT E M\\n0 1 0\\n1 0 1\\n0 1 1',
  '010100\\n101011\\n001110\\n110001\\n011010\\n100101',
  'C O D\\nE _ 0\\n1 1 0\\n0 0 1\\n1 0 1',
  '110011\\n001100\\n101010\\n010101\\n100110\\n011001',
  'F R E\\nE _ 0\\n1 0 1\\n0 1 0\\n1 1 0'
]

function MatrixRain() {
  return (
    <div className="desktop-matrix-rain" aria-hidden="true">
      {Array.from({ length: 46 }, (_, index) => {
        const stream = MATRIX_STREAMS[index % MATRIX_STREAMS.length]

        return (
          <span
            key={`${index}-${stream}`}
            className={index % 5 === 0 ? 'is-bright' : ''}
            style={{
              '--matrix-left': `${(index / 45) * 100}%`,
              '--matrix-delay': `${-((index * 0.47) % 7)}s`,
              '--matrix-duration': `${4.8 + (index % 7) * 0.55}s`
            }}
          >
            {stream.replaceAll('\\n', '\n')}
          </span>
        )
      })}
    </div>
  )
}

function PantheonRealityEffect({ scene }) {
  if (!scene.startsWith('pantheon')) return null

  const isContact = scene === 'pantheon-contact'
  const isResetting = scene === 'pantheon-reset'
  const isAware = scene === 'pantheon-aware'
  const status = isResetting
    ? 'ITERATION RESET REQUESTED'
    : isAware
      ? 'LEVEL UNKNOWN // OBSERVER RETAINED'
      : scene === 'pantheon-reveal' || scene === 'pantheon-observe'
        ? 'SAFESURF // OBSERVING'
        : scene === 'pantheon-sync'
          ? 'SYNCHRONIZING WORLD STATE'
          : 'INBOUND U.I. SIGNAL'

  return (
    <div className={`pantheon-reality-effect is-${scene}`.trim()} aria-hidden="true">
      {!isContact && <div className="pantheon-reality-scan" />}
      {!isContact && !isResetting && (
        <>
          <div className="pantheon-recursion-frame frame-one">
            <span>CHAoS OS // INSTANCE 01</span>
            <i />
            <b>SIMULATION LAYER</b>
          </div>
          <div className="pantheon-recursion-frame frame-two">
            <span>CHAoS OS // INSTANCE 02</span>
            <i />
            <b>SIMULATION LAYER</b>
          </div>
          <div className="pantheon-recursion-frame frame-three">
            <span>CHAoS OS // INSTANCE 03</span>
            <i />
            <b>SIMULATION LAYER</b>
          </div>
        </>
      )}
      <div className="pantheon-reality-status">
        <span>{status}</span>
        <b>{isResetting ? '117649' : isAware ? 'L?' : 'UI-LIVE'}</b>
      </div>
    </div>
  )
}

function getDefaultWindowPosition(index, type = 'default') {
  const estimate = WINDOW_ESTIMATES[type] ?? WINDOW_ESTIMATES.default
  const taskbarHeight = document.querySelector('.taskbar')?.getBoundingClientRect().height ?? DEFAULT_TASKBAR_HEIGHT
  const availableWidth = window.innerWidth
  const availableHeight = window.innerHeight - taskbarHeight
  const estimatedWidth = Math.min(estimate.width, Math.max(320, availableWidth - 32))
  const estimatedHeight = Math.min(estimate.height, Math.max(260, availableHeight - 24))
  const cascade = 28 * (index % 4)
  const centeredLeft = Math.round((availableWidth - estimatedWidth) / 2)
  const centeredTop = Math.round((availableHeight - estimatedHeight) / 2)
  const maxLeft = Math.max(availableWidth - estimatedWidth - 12, 0)
  const maxTop = Math.max(availableHeight - estimatedHeight - 12, 0)

  return {
    top: Math.min(Math.max(centeredTop + cascade, 12), maxTop),
    left: Math.min(Math.max(centeredLeft + cascade, 12), maxLeft)
  }
}

function isSystemPanelViewport() {
  return !window.matchMedia('(max-width: 1024px)').matches
}

function getTaskbarTime() {
  const now = new Date()
  return {
    full: now.toLocaleString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      month: '2-digit',
      day: '2-digit',
      year: 'numeric'
    }),
    iso: now.toISOString()
  }
}

function TaskbarClock() {
  const [time, setTime] = useState(getTaskbarTime)

  useEffect(() => {
    let timer
    const schedule = () => {
      if (!document.hidden) timer = window.setTimeout(tick, 60000 - Date.now() % 60000)
    }
    const tick = () => {
      setTime(getTaskbarTime())
      schedule()
    }
    const onVisibility = () => {
      window.clearTimeout(timer)
      if (!document.hidden) tick()
    }
    schedule()
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  return (
    <time className="taskbar-clock" dateTime={time.iso} title={time.full} aria-label={time.full}>
      {time.full}
    </time>
  )
}

function SystemPanel({ desktopContent, systemIndicator }) {
  const [visible, setVisible] = useState(() => isSystemPanelViewport())
  const [stats, setStats] = useState({ cpu: 14, mem: 28 })

  useEffect(() => {
    const query = window.matchMedia('(max-width: 1024px)')
    const updateVisibility = () => setVisible(!query.matches)

    updateVisibility()
    query.addEventListener('change', updateVisibility)

    return () => query.removeEventListener('change', updateVisibility)
  }, [])

  useEffect(() => {
    if (!visible) return

    let timer
    const tick = () => {
      setStats(prev => ({
        cpu: Math.max(5, Math.min(95, prev.cpu + (Math.random() * 6 - 3))),
        mem: Math.max(20, Math.min(64, prev.mem + (Math.random() * 4 - 2)))
      }))
    }
    const onVisibility = () => {
      window.clearInterval(timer)
      if (!document.hidden) timer = window.setInterval(tick, 2500)
    }
    onVisibility()
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [visible])

  if (!visible) return null

  return (
    <div className="system-panel">
      <div className="system-panel-title">{desktopContent.systemStatusTitle}</div>
      {desktopContent.systemStatusRows.map((row) => {
        let value = row.value ?? ''

        if (row.kind === 'cpu') {
          value = `${stats.cpu.toFixed(0)}${row.suffix ?? ''}`
        }

        if (row.kind === 'mem') {
          value = `${stats.mem.toFixed(0)}${row.suffix ?? ''}`
        }

        return (
          <div key={row.label} className="system-line">
            <span>{row.label}</span>
            <span>{value}</span>
          </div>
        )
      })}
      {systemIndicator && (
        <div className="system-signal">
          <span><i aria-hidden="true" />{systemIndicator.label}</span>
          <b>{systemIndicator.value}</b>
        </div>
      )}
    </div>
  )
}

function Desktop({
  billTakeover,
  billDockRef,
  experience,
  experienceScene,
  desktopTheme,
  onExperienceComplete,
  onExperienceSceneChange,
  onLaunchMode,
  onExperienceRequest,
  onBillTakeoverChange,
  onBeforeAdminOpen,
  onDuckroRequest,
  onSystemIndicatorChange,
  setHotlineMsg,
  setIdleHotlineMsg,
  setPhoneVisible,
  systemIndicator
}) {
  /* =========================
     STATE
  ========================= */

  const [selected, setSelected] = useState(null)
  const [mode, setMode] = useState('DESKTOP')

  const [windows, setWindows] = useState([])
  const [activeWindow, setActiveWindow] = useState(null)
  const [switcherOpen, setSwitcherOpen] = useState(false)
  const [desktopRevealed, setDesktopRevealed] = useState(false)
  const compact = useCompactDesktop()
  const [billState, setBillState] = useState('hidden')
  const [billAnchor, setBillAnchor] = useState({ left: 0, bottom: DEFAULT_TASKBAR_HEIGHT })
  const [adminWindowComponent, setAdminWindowComponent] = useState(null)
  const [adminDashboardOpen, setAdminDashboardOpen] = useState(false)
  const [adminDashboardPhase, setAdminDashboardPhase] = useState('idle')
  const [adminSessionToken, setAdminSessionToken] = useState('')

  const [, setContentVersion] = useState(0)

  const desktopContent = websiteContent.desktop
  const preferences = getSitePreferences(websiteContent)
  const desktopIcons = desktopContent.icons.map((icon) => ({
    ...icon,
    icon: icon.iconPath || desktopIconAssetMap[icon.iconKey],
    fallbackIcon: desktopIconAssetMap[icon.iconKey]
  }))

  /* =========================
     REFS (LOGIC + EASTER EGGS)
  ========================= */

  const chaosClickRef = useRef({ count: 0, last: 0 })
  const taskbarLabelRef = useRef(null)
  const taskbarTabsRef = useRef(null)
  const taskbarRef = useRef(null)
  const switcherRef = useRef(null)
  const billClickRef = useRef({ count: 0, last: 0 })
  const billClickResetRef = useRef(null)
  const billTimerRef = useRef(null)
  const billHideTimerRef = useRef(null)
  const adminDashboardCloseTimerRef = useRef(null)
  const konamiLaunchTimerRef = useRef(null)
  const securityClickRef = useRef(0)
  const konamiRef = useRef([])
  const lateNightTriggered = useRef(false)

  const chaosLock = useRef(false)
  const chaosLockTimer = useRef(null)
  const pendingActionTimers = useRef(new Set())

  useEffect(() => {
    if (window.matchMedia('(max-width: 1024px)').matches) {
      taskbarTabsRef.current?.querySelector('.taskbar-tab.active')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }
  }, [activeWindow])

  useEffect(() => {
    if (!switcherOpen) return
    const dismiss = (event) => {
      if (!taskbarRef.current?.contains(event.target)) setSwitcherOpen(false)
    }
    const onKey = (event) => {
      if (event.key === 'Escape') {
        setSwitcherOpen(false)
        switcherRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('keydown', onKey)
    }
  }, [switcherOpen])

  const scheduleAction = (callback, delay) => {
    const timer = setTimeout(() => {
      pendingActionTimers.current.delete(timer)
      callback()
    }, delay)
    pendingActionTimers.current.add(timer)
  }

  /* =========================
     SPEAK SYSTEM (CORE)
  ========================= */

  const speak = useCallback((msg, lock = DEFAULT_HOTLINE_LOCK) => {
    if (!msg) return

    setHotlineMsg(msg, { lockMs: lock })
    chaosLock.current = true
    clearTimeout(chaosLockTimer.current)

    chaosLockTimer.current = setTimeout(() => {
      chaosLock.current = false
    }, lock)
  }, [setHotlineMsg])

  const speakAction = useCallback((msg) => {
    speak(msg, ACTION_HOTLINE_LOCK)
  }, [speak])

  /* =========================
     IDLE CHATTER
  ========================= */

  useEffect(() => {
    if (!preferences.phoneChatter || adminDashboardOpen) return
    let idleTimer
    const tick = () => {
      if (chaosLock.current) return
      const idleLine = desktopContent.idleLines[
        Math.floor(Math.random() * desktopContent.idleLines.length)
      ]
      const publishIdle = setIdleHotlineMsg ?? ((message) => setHotlineMsg(message, { idle: true }))
      publishIdle(idleLine)
    }
    const schedule = () => {
      clearInterval(idleTimer)
      if (!document.hidden) idleTimer = setInterval(tick, preferences.phoneIdleSeconds * 1000)
    }
    schedule()
    document.addEventListener('visibilitychange', schedule)
    return () => { clearInterval(idleTimer); document.removeEventListener('visibilitychange', schedule) }
  }, [adminDashboardOpen, desktopContent, preferences.phoneChatter, preferences.phoneIdleSeconds, setHotlineMsg, setIdleHotlineMsg])

  /* =========================
     KONAMI CODE
  ========================= */

  useEffect(() => {
    const onKey = (e) => {
      if (e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable="true"]')) {
        return
      }

      konamiRef.current.push(e.key.toUpperCase())
      konamiRef.current.splice(0, konamiRef.current.length - KONAMI_SEQUENCE.length)

      if (KONAMI_SEQUENCE.every((k, i) => konamiRef.current[i] === k)) {
        speak('Classic.')
        konamiRef.current = []
        clearTimeout(konamiLaunchTimerRef.current)
        konamiLaunchTimerRef.current = window.setTimeout(() => {
          speak('Konami sequence accepted. Snake protocol loading.')
          onLaunchMode('arcade', { experience: 'konami' })
        }, 480)
      }
    }

    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      clearTimeout(konamiLaunchTimerRef.current)
    }
  }, [onLaunchMode, speak])

  /* =========================
     LATE NIGHT
  ========================= */

  useEffect(() => {
    const h = new Date().getHours()
    if (h >= 2 && h <= 4 && !lateNightTriggered.current) {
      speak(desktopContent.lateNightMessage)
      lateNightTriggered.current = true
    }
  }, [desktopContent, speak])

  /* =========================
     CV DOWNLOAD EVENT
  ========================= */

  useEffect(() => {
    const onCV = () => speak(desktopContent.cvDownloadMessage)
    window.addEventListener('cv-download', onCV)
    return () => window.removeEventListener('cv-download', onCV)
  }, [desktopContent, speak])

  useEffect(() => {
    const actionTimers = pendingActionTimers.current

    return () => {
      clearTimeout(billClickResetRef.current)
      clearTimeout(billTimerRef.current)
      clearTimeout(billHideTimerRef.current)
      clearTimeout(adminDashboardCloseTimerRef.current)
      clearTimeout(konamiLaunchTimerRef.current)
      clearTimeout(chaosLockTimer.current)
      chaosLock.current = false
      actionTimers.forEach(clearTimeout)
      actionTimers.clear()
    }
  }, [])

  useEffect(() => {
    const handleContentUpdate = () => {
      setContentVersion((prev) => prev + 1)
    }

    window.addEventListener(WEBSITE_CONTENT_UPDATED_EVENT, handleContentUpdate)
    return () => window.removeEventListener(WEBSITE_CONTENT_UPDATED_EVENT, handleContentUpdate)
  }, [])

  useEffect(() => {
    document.body.classList.toggle('admin-dashboard-active', adminDashboardOpen)

    return () => {
      document.body.classList.remove('admin-dashboard-active')
    }
  }, [adminDashboardOpen])

  const syncBillAnchor = useCallback(() => {
    const label = taskbarLabelRef.current
    if (!label) return

    const rect = label.getBoundingClientRect()
    setBillAnchor({
      left: Math.round(rect.left + rect.width / 2),
      bottom: Math.max(Math.round(document.documentElement.clientHeight - rect.top - 2), DEFAULT_TASKBAR_HEIGHT)
    })
  }, [])

  const hideBillCipher = () => {
    setBillState('hiding')
    billClickRef.current = { count: 0, last: 0 }
    clearTimeout(billClickResetRef.current)
    clearTimeout(billHideTimerRef.current)
    billHideTimerRef.current = setTimeout(() => {
      setBillState('hidden')
    }, 420)
  }

  const showBillCipher = () => {
    clearTimeout(billTimerRef.current)
    clearTimeout(billHideTimerRef.current)
    billClickRef.current = { count: 0, last: 0 }
    clearTimeout(billClickResetRef.current)
    syncBillAnchor()
    setBillState('peeking')
    billTimerRef.current = setTimeout(() => {
      hideBillCipher()
    }, 5000)
  }

  const handleBillProbeClick = (e) => {
    e?.stopPropagation?.()
    if (billTakeover || billState !== 'hidden') return false

    const now = Date.now()
    if (now - billClickRef.current.last < 2000) {
      billClickRef.current.count++
    } else {
      billClickRef.current.count = 1
    }
    billClickRef.current.last = now
    clearTimeout(billClickResetRef.current)
    billClickResetRef.current = setTimeout(() => {
      billClickRef.current = { count: 0, last: 0 }
    }, 2000)

    if (billClickRef.current.count === 1) {
      speak(desktopContent.billProbeMessages[0])
      return false
    }

    if (billClickRef.current.count === 2) {
      speak(desktopContent.billProbeMessages[1])
      return false
    }

    if (billClickRef.current.count === 3) {
      speak(desktopContent.billProbeMessages[2])
      showBillCipher()
      billClickRef.current = { count: 0, last: 0 }
      clearTimeout(billClickResetRef.current)
      return true
    }

    return false
  }

  useEffect(() => {
    if (billState === 'hidden') return undefined

    const handleViewportChange = () => syncBillAnchor()

    handleViewportChange()
    const desktop = taskbarLabelRef.current?.closest('.desktop')
    const observer = new ResizeObserver(handleViewportChange)
    if (desktop) observer.observe(desktop)
    window.addEventListener('resize', handleViewportChange)
    window.addEventListener('orientationchange', handleViewportChange)

    return () => {
      observer.disconnect()
      window.removeEventListener('resize', handleViewportChange)
      window.removeEventListener('orientationchange', handleViewportChange)
    }
  }, [billState, syncBillAnchor])

  const handleChaosLabelClick = () => {
    const now = Date.now()
    if (now - chaosClickRef.current.last < 2000) {
      chaosClickRef.current.count++
    } else {
      chaosClickRef.current.count = 1
    }
    chaosClickRef.current.last = now

    if (chaosClickRef.current.count === 3) {
      speak(desktopContent.chaosRevealLines[0])
      scheduleAction(() => speak(desktopContent.chaosRevealLines[1]), 800)
      scheduleAction(() => speak(desktopContent.chaosRevealLines[2]), 1600)
      chaosClickRef.current.count = 0
    }
  }

  const handleTaskbarLabelClick = (e) => {
    e.stopPropagation()
    handleChaosLabelClick()
  }

  /* =========================
     WINDOW HELPERS
  ========================= */

  const openWindow = (windowConfig, openMessage) => {
    setDesktopRevealed(false)
    const existingWindow = windows.find((window) => window.id === windowConfig.id)

    if (existingWindow) {
      window.dispatchEvent(new CustomEvent(WINDOW_RESTORE_REQUEST_EVENT, { detail: { windowId: windowConfig.id } }))
      setWindows((prev) => prev.map((window) => (
        window.id === windowConfig.id
          ? { ...window, minimized: false }
          : window
      )))
      setActiveWindow(windowConfig.id)

      if (existingWindow.minimized) {
        speak('Restoring window.')
      }
      return
    }

    speak(openMessage ?? `Opening ${windowConfig.title}.`)
    setWindows((prev) => [
      ...prev,
      {
        ...windowConfig,
        minimized: false,
        defaultPosition: windowConfig.defaultPosition ?? getDefaultWindowPosition(prev.length, windowConfig.type)
      }
    ])
    setActiveWindow(windowConfig.id)
  }

  const closeWindow = (id, title) => {
    speak(`Closing ${title}.`)
    setWindows((prev) => prev.filter((window) => window.id !== id))
    setActiveWindow((current) => current === id
      ? [...windows].reverse().find((window) => window.id !== id && !window.minimized)?.id ?? null
      : current)
  }

  const minimizeWindow = (id) => {
    speak('Window minimized.')
    setWindows(prev =>
      prev.map(w => w.id === id ? { ...w, minimized: true } : w)
    )
    setActiveWindow((current) => current === id
      ? [...windows].reverse().find((window) => window.id !== id && !window.minimized)?.id ?? null
      : current)
  }

  const restoreWindow = (id) => {
    setDesktopRevealed(false)
    window.dispatchEvent(new CustomEvent(WINDOW_RESTORE_REQUEST_EVENT, { detail: { windowId: id } }))
    speak('Restoring window.')
    setWindows(prev =>
      prev.map(w => w.id === id ? { ...w, minimized: false } : w)
    )
    setActiveWindow(id)
  }

  const launchMode = (m) => {
    const displayName = MODE_DISPLAY_NAMES[m] ?? m.toUpperCase()

    speak(`Entering ${displayName} mode.`)
    setMode(displayName)
    scheduleAction(() => onLaunchMode(m), 500)
  }

  const openSystemWindow = (windowId) => {
    if (windowId === 'about') {
      openWindow({
        id: 'about',
        title: 'About Me',
        type: 'about'
      })
      return
    }

    if (windowId === 'socials') {
      openWindow({
        id: 'socials',
        title: 'My Socials',
        type: 'socials'
      })
      return
    }

    if (windowId === 'applications-explorer') {
      openWindow({
        id: 'applications-explorer',
        title: 'Applications Explorer',
        type: 'applications-explorer',
        windowClassName: 'applications-explorer-window',
        contentClassName: 'applications-window-content'
      }, 'Opening Applications Explorer.')
      return
    }

    if (windowId === 'shell-terminal') {
      openWindow({
        id: 'shell-terminal',
        title: 'Shell Terminal',
        type: 'shell-terminal',
        windowClassName: 'shell-terminal-window',
        contentClassName: 'shell-window-content'
      }, 'Opening Shell Terminal.')
    }
  }

  const openShellProjectWindow = (collectionKey, project) => {
    const projectWindowId = getProjectWindowId(collectionKey, project.id)

    openWindow({
      id: projectWindowId,
      title: project.windowTitle,
      type: 'shell-project',
      windowClassName: 'shell-project-window',
      contentClassName: 'shell-window-content',
      payload: {
        collectionKey,
        project
      }
    }, `Opening ${project.title}.`)
  }

  const openApplicationsProjectWindow = (category, project) => {
    const projectWindowId = getApplicationsProjectWindowId(project.id)

    openWindow({
      id: projectWindowId,
      title: project.windowTitle,
      type: 'applications-project',
      windowClassName: 'applications-project-window',
      contentClassName: 'applications-window-content',
      payload: {
        category,
        project
      }
    }, project.hotlineOpen ?? `Opening ${project.name}.`)
  }

  const openAdminDashboard = async (passphrase, { signal } = {}) => {
    const { requestLocalAdminSession } = await import('../windows/admin/adminSession')
    const sessionResult = await requestLocalAdminSession(passphrase, { signal })
    if (signal?.aborted) return { ok: false, ignored: true }

    if (!sessionResult.ok) {
      if (sessionResult.ignored) {
        return sessionResult
      }

      return {
        ok: false,
        terminalHandled: true,
        lines: [
          'CONTROL DESK AUTH FAILURE.',
          sessionResult.error ?? 'Admin session rejected.'
        ],
        phoneMsg: 'Admin access rejected.'
      }
    }

    let AdminDashboardWindow = adminWindowComponent

    if (!AdminDashboardWindow) {
      try {
        const module = await import('../windows/AdminDashboardWindow')
        AdminDashboardWindow = module.default
        setAdminWindowComponent(() => AdminDashboardWindow)
      } catch {
        return {
          ok: false,
          lines: [
            'CONTROL DESK LOAD FAILURE.',
            'Check the local admin window module.'
          ],
          phoneMsg: 'Admin dashboard failed to load.'
        }
      }
    }

    if (signal?.aborted) return { ok: false, ignored: true }
    onBeforeAdminOpen?.()
    setAdminSessionToken(sessionResult.token)
    setAdminDashboardPhase('opening')
    setAdminDashboardOpen(true)
    setActiveWindow(null)

    return {
      ok: true,
      lines: [
        'CHAOS CONTROL DESK ONLINE.',
        'Cloud-backed content editor opened.'
      ],
      phoneMsg: 'CHAoS Control Desk unlocked.'
    }
  }

  const closeAdminDashboard = () => {
    setAdminDashboardPhase('closing')
    clearTimeout(adminDashboardCloseTimerRef.current)
    adminDashboardCloseTimerRef.current = setTimeout(() => {
      setAdminDashboardOpen(false)
      setAdminDashboardPhase('idle')
      setAdminSessionToken('')
      speakAction('Control desk closed.')
    }, ADMIN_DASHBOARD_EXIT_ANIMATION_MS)
  }

  const requestWindowClose = useCallback((windowId) => {
    window.dispatchEvent(new CustomEvent(WINDOW_CLOSE_REQUEST_EVENT, {
      detail: { windowId }
    }))
  }, [])

  const focusExperience = useCallback(() => {
    setDesktopRevealed(false)
    if (window.matchMedia('(max-width: 1024px)').matches) setActiveWindow(null)
  }, [])

  const handleIconOpen = (icon) => {
    if (icon.kind === 'mode') {
      launchMode(icon.value)
      return
    }

    openSystemWindow(icon.value)
  }

  const renderWindowContent = (window) => {
    if (window.type === 'about') {
      return <AboutWindow />
    }

    if (window.type === 'socials') {
      return <SocialsWindow />
    }

    if (window.type === 'shell-terminal') {
      return (
        <ShellTerminalWindow
          active={activeWindow === window.id && !window.minimized}
          onClose={() => requestWindowClose(window.id)}
          onOpenProjectWindow={openShellProjectWindow}
          onPrivateCommand={openAdminDashboard}
          onExperienceRequest={(experienceKey, options = {}) => {
            requestWindowClose(window.id)
            onExperienceRequest?.(experienceKey, {
              ...options
            })
          }}
          setHotlineMsg={speakAction}
        />
      )
    }

    if (window.type === 'applications-explorer') {
      return (
        <ApplicationsExplorerWindow
          onOpenProjectWindow={openApplicationsProjectWindow}
          setHotlineMsg={speakAction}
        />
      )
    }

    if (window.type === 'applications-project' && window.payload) {
      return (
        <ApplicationsProjectWindow
          category={window.payload.category}
          project={window.payload.project}
        />
      )
    }

    if (window.type === 'shell-project' && window.payload) {
      return (
        <ShellProjectWindow
          collectionKey={window.payload.collectionKey}
          project={window.payload.project}
        />
      )
    }

    return null
  }

  /* =========================
     RENDER
  ========================= */

  return (
    <div
      className={`desktop ${desktopTheme ? `is-${desktopTheme}` : ''} ${experienceScene ? `is-${experienceScene}` : ''} ${billTakeover ? 'is-bill-takeover' : ''}`.trim()}
      onClick={(e) => {
        if (e.target !== e.currentTarget) return
        setSelected(null)
      }}
    >
      {billTakeover && <BillCipherWallpaper />}
      {desktopTheme === 'wakeup' && <MatrixRain />}
      <PantheonRealityEffect scene={experienceScene || desktopTheme} />

      {/* ICONS */}
      <div className="desktop-icons" inert={compact && (activeWindow !== null || (Boolean(experience) && !desktopRevealed))}>
        {desktopIcons.map(icon => (
          <button
            type="button"
            key={icon.id}
            className={`desktop-icon ${selected === icon.id ? 'selected' : ''}`}
            onClick={(e) => {
              e.stopPropagation()

              if (isTouchDevice() || e.detail === 0) {
                handleIconOpen(icon)
              } else {
                setSelected(icon.id)
              }
            }}
            onDoubleClick={(e) => {
              e.stopPropagation()

              if (!isTouchDevice()) {
                handleIconOpen(icon)
              }
            }}
          >
            <FallbackImage
              src={icon.icon}
              fallbackSrc={icon.fallbackIcon}
              alt=""
            />
            <div className="desktop-icon-label">{icon.label}</div>
          </button>
        ))}
      </div>

      <div ref={billDockRef} className="bill-dock-host" />

      {/* WINDOWS */}
      {windows.map(win => (
        <Window
          key={win.id}
          windowId={win.id}
          title={win.title}
          active={activeWindow === win.id}
          minimized={win.minimized}
          backgrounded={compact && activeWindow !== win.id && experienceScene !== 'wakeup-leaving'}
          allowMaximize
          windowClassName={`desktop-app-window ${win.windowClassName ?? ''}`}
          contentClassName={win.contentClassName}
          defaultPosition={win.defaultPosition}
          onFocus={() => { setDesktopRevealed(false); setActiveWindow(win.id) }}
          onMinimize={() => minimizeWindow(win.id)}
          onClose={() => closeWindow(win.id, win.title)}
        >
          {renderWindowContent(win)}
        </Window>
      ))}

      {experience && (
        <Suspense fallback={null}>
          <ExperienceLayer
            experience={experience}
            backgrounded={compact && (activeWindow !== null || desktopRevealed) && experienceScene !== 'wakeup-leaving'}
            onFocus={focusExperience}
            onComplete={onExperienceComplete}
            onSceneChange={onExperienceSceneChange}
            onSystemIndicatorChange={onSystemIndicatorChange}
            setHotlineMsg={speakAction}
            setPhoneVisible={setPhoneVisible}
          />
        </Suspense>
      )}

      {adminDashboardOpen && adminWindowComponent ? (
        <div className={`admin-fullscreen-overlay is-${adminDashboardPhase}`}>
          {(() => {
            const AdminDashboardWindow = adminWindowComponent

            return (
              <AdminDashboardWindow
                adminToken={adminSessionToken}
                setHotlineMsg={speakAction}
                onClose={closeAdminDashboard}
              />
            )
          })()}
        </div>
      ) : null}

      {/* SYSTEM STATUS */}
      {!adminDashboardOpen && (preferences.showSystemStatus || systemIndicator) && <SystemPanel desktopContent={desktopContent} systemIndicator={systemIndicator} />}
      {systemIndicator && (
        <div className="mobile-system-signal" aria-live="polite">
          <i aria-hidden="true" />
          <span>{systemIndicator.label}: {systemIndicator.value}</span>
        </div>
      )}

      {billState !== 'hidden' && (
        <button
          type="button"
          className={`bill-cipher-easter ${billState === 'hiding' ? 'is-hiding' : 'is-peeking'}`}
          style={{
            '--bill-left': `${billAnchor.left}px`,
            '--bill-bottom': `${billAnchor.bottom}px`
          }}
          onClick={(e) => {
            e.stopPropagation()
            speak('A deal was accepted. The wheel is listening.')
            clearTimeout(billTimerRef.current)
            onBillTakeoverChange?.(true)
            hideBillCipher()
          }}
          aria-label="Hidden Bill Cipher easter egg"
        >
          <img
            src={billCipherImg}
            alt=""
            className="bill-cipher-sprite"
            draggable="false"
          />
        </button>
      )}




      {/* TASKBAR */}
      <div ref={taskbarRef} className={`taskbar ${switcherOpen ? 'is-switching' : ''}`}>
        <div className="taskbar-left">
          <div
            className="taskbar-label-wrap"
          >
            <button
              type="button"
              className="bill-probe-zone"
              onClick={handleBillProbeClick}
              aria-label="Hidden taskbar easter egg"
              tabIndex={-1}
            />
            <button
              type="button"
              ref={taskbarLabelRef}
              className="taskbar-label"
              onClick={handleTaskbarLabelClick}
            >
              CHAoS OS
            </button>
          </div>

          <div className="taskbar-divider taskbar-label-divider" aria-hidden="true" />
          <div className="taskbar-mode">{desktopContent.modeLabel}: {mode}</div>
          <div className="taskbar-divider taskbar-mode-divider" aria-hidden="true" />
          <button
            ref={switcherRef}
            type="button"
            className="taskbar-switcher"
            aria-label="Switch windows"
            aria-expanded={switcherOpen}
            aria-controls="desktop-window-tabs"
            onClick={() => setSwitcherOpen((open) => !open)}
          ><span aria-hidden="true" /></button>

          <div ref={taskbarTabsRef} id="desktop-window-tabs" className="taskbar-tabs" aria-label="Open windows" onClick={(event) => {
            if (event.target.closest('button')) setSwitcherOpen(false)
          }}>
            <button type="button" className="taskbar-desktop-button" onClick={() => { setActiveWindow(null); setDesktopRevealed(true) }}>Show desktop</button>
            {windows.map(win => (
              <button
                type="button"
                key={win.id}
                className={`taskbar-tab ${activeWindow === win.id ? 'active' : ''}`}
                title={win.title}
                aria-label={win.title}
                aria-pressed={activeWindow === win.id && !win.minimized}
                onClick={() => restoreWindow(win.id)}
              >
                <img src={desktopIconAssetMap[win.type.startsWith('applications') ? 'applications' : win.type.startsWith('shell') ? 'shell' : win.type]} alt="" />
                <span>{win.title}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="taskbar-right">
          <div className="taskbar-divider taskbar-tray-divider" aria-hidden="true" />

          <div className="system-tray" role="toolbar" aria-label="System tray">
            <DuckroDiscovery onActivate={onDuckroRequest} />
            <button type="button" className="tray-button" onClick={() => speak('Network stable.')} aria-label="Network status">
              <img src={netIcon} className="tray-icon" alt="" />
            </button>
            <button type="button" className="tray-button" onClick={() => speak('Audio nominal.')} aria-label="Audio status">
              <img src={volumeIcon} className="tray-icon" alt="" />
            </button>
            <button
              type="button"
              className="tray-button"
              onClick={() => {
                const lines = [
                  ...desktopContent.securityTrayLines
                ]
                speak(lines[securityClickRef.current % lines.length])
                securityClickRef.current++
              }}
              aria-label="Security status"
            >
              <img src={securityIcon} className="tray-icon" alt="" />
            </button>
            <button type="button" className="tray-button" onClick={() => speak('Disk activity minimal.')} aria-label="Disk status">
              <img src={diskIcon} className="tray-icon" alt="" />
            </button>
          </div>

          <div className="taskbar-divider taskbar-clock-divider" aria-hidden="true" />

          <TaskbarClock />
        </div>
      </div>
    </div>
  )
}

// Phone messages update AppShell; content edits still invalidate Desktop's own subscription.
export default memo(Desktop)
