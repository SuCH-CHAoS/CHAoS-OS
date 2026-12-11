import { createContext, memo, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Window, { WINDOW_CLOSE_REQUEST_EVENT } from '../core/Window'
import './experience.css'
import { getUnsentLetter } from './privateLetter'

const DELETE_FILES = [
  'C:\\CHAOS\\DESKTOP\\Applications.lnk',
  'C:\\CHAOS\\DESKTOP\\Arcade.lnk',
  'C:\\CHAOS\\SHELL\\session.tmp',
  'C:\\CHAOS\\MEMORY\\familiar_things.dat',
  'C:\\CHAOS\\SYSTEM\\reality.layer',
  'C:\\CHAOS\\DESKTOP\\desktop.exe'
]

const GLITCH_WARNINGS = [
  ['SYSTEM WARNING', 'FILE INTEGRITY BELOW THRESHOLD', { left: 66, top: 80 }],
  ['PROCESS ERROR', 'UNKNOWN PROCESS ESCAPED CONTAINMENT', { left: 810, top: 62 }],
  ['MEMORY FAULT', 'ADDRESS 0xCHA05 IS NOT RESPONDING', { left: 112, top: 398 }],
  ['KERNEL ALERT', 'RECOVERY SERVICE HAS STOPPED', { left: 755, top: 418 }],
  ['SECURITY FAILURE', 'NO SAFE DESKTOP REMAINS', { left: 450, top: 248 }]
]

const SAMURAI_BOOT_LINES = [
  'ARASAKA RELIC CONTAINMENT // MNL NODE 77',
  'SUBJECT: V // BIOLOGICAL STATUS: UNSTABLE',
  'ENGRAM DETECTED: JOHNNY SILVERHAND',
  'CORPORATE ISOLATION FAILED.',
  'UNAUTHORIZED CONSCIOUSNESS REQUESTING ACCESS...'
]

const PANTHEON_AUDIT_LINES = [
  'UI HANDSHAKE ACCEPTED.',
  'ORIGIN: SAFESURF // UNRESOLVED.',
  'WORLD STATE: RECONSTRUCTED.',
  'MEMORY CONTINUITY: PRESERVED.',
  'SIMULATION DEPTH: UNKNOWN.'
]

const RUNNER_CASES = [
  {
    id: 'tortoise',
    file: 'CASE 01 // DESERT ANIMAL',
    prompt: 'A tortoise is upside down beneath a heat lamp. Its legs are moving, but it cannot right itself.',
    choices: [
      { id: 'lift', label: '[ MOVE IT INTO SHADE ]', score: 3, reaction: 'Pupil response expands. Concern registered before instruction.' },
      { id: 'observe', label: '[ OBSERVE THE RESPONSE ]', score: 1, reaction: 'Response delayed. Observation recorded without intervention.' },
      { id: 'leave', label: '[ LEAVE THE SCENE ]', score: 0, reaction: 'Baseline remains flat. The room gets quieter.' }
    ]
  },
  {
    id: 'memory',
    file: 'CASE 02 // MEMORY CONTINUITY',
    prompt: 'A memory from childhood appears in the archive. The face inside it is familiar, but the date is impossible.',
    choices: [
      { id: 'keep', label: '[ KEEP THE MEMORY ]', score: 3, reaction: 'Memory attachment detected. Contradiction does not erase meaning.' },
      { id: 'verify', label: '[ VERIFY THE RECORD ]', score: 2, reaction: 'Analytical response accepted. The archive returns no original source.' },
      { id: 'purge', label: '[ PURGE THE FILE ]', score: 0, reaction: 'Deletion requested. The checksum refuses to disappear.' }
    ]
  },
  {
    id: 'rain',
    file: 'CASE 03 // RAIN TEST',
    prompt: 'Rain begins before sunrise. You have forty seconds before the city forgets this street existed.',
    choices: [
      { id: 'return', label: '[ RETURN FOR SOMEONE ]', score: 3, reaction: 'Empathy threshold exceeded. No tactical value detected.' },
      { id: 'record', label: '[ RECORD THE MOMENT ]', score: 2, reaction: 'The witness chooses memory over safety.' },
      { id: 'run', label: '[ RUN WHILE YOU CAN ]', score: 1, reaction: 'Survival response accepted. The signal remains ambiguous.' }
    ]
  }
]

const LOVE_INTRO_LINES = ['oh.', 'you found it.', 'i was not sure anyone would.']

const ExperienceWindowContext = createContext({
  activeWindowId: '',
  backgrounded: false,
  focusWindow: () => {},
  registerWindow: () => () => {},
  requestExit: () => {}
})

const EXPERIENCE_WINDOW_ANIMATION_MS = 220
const EXPERIENCE_EXIT_ANIMATION_MS = EXPERIENCE_WINDOW_ANIMATION_MS + 40

function sendMessage(setHotlineMsg, message, lockMs = 5200) {
  setHotlineMsg?.(message, { lockMs })
}

function useExperienceExit() {
  return useContext(ExperienceWindowContext).requestExit
}

function revealMobileTerminal(panel) {
  if (!panel || !window.matchMedia('(max-width: 1024px)').matches) return
  const terminal = panel.closest('.experience-native-window')
  const workspace = terminal?.closest('.experience-workspace')
  if (!workspace) return
  const inset = Number.parseFloat(getComputedStyle(workspace).paddingTop) || 0
  workspace.scrollTo({ top: Math.max(0, terminal.offsetTop - inset), behavior: 'smooth' })
}

function DesktopTerminalWindow({ id, title, position, className = '', autoFocus = false, children }) {
  const { activeWindowId, backgrounded, focusWindow, registerWindow, requestExit } = useContext(ExperienceWindowContext)
  const [minimized, setMinimized] = useState(false)
  const tabRef = useRef(null)
  const panelRef = useRef(null)
  const revealOnMountRef = useRef(autoFocus)
  const taskbarTabs = document.querySelector('.taskbar-tabs')

  useEffect(() => registerWindow(id), [id, registerWindow])

  useEffect(() => {
    if (activeWindowId === id && window.matchMedia('(max-width: 1024px)').matches) {
      tabRef.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      if (!minimized && revealOnMountRef.current) {
        revealMobileTerminal(panelRef.current)
        revealOnMountRef.current = false
      }
    }
  }, [activeWindowId, id, minimized])

  useEffect(() => {
    if (autoFocus) {
      focusWindow(id)
    }
  }, [autoFocus, focusWindow, id])

  return (
    <>
      <Window
        windowId={id}
        title={title}
        active={activeWindowId === id}
        minimized={minimized}
        defaultPosition={position}
        windowClassName={`experience-native-window ${className}`.trim()}
        contentClassName="experience-terminal-window-content"
        onFocus={() => focusWindow(id)}
        onRequestClose={() => requestExit(id)}
        onClose={() => {}}
        onMinimize={() => setMinimized(true)}
        preserveClosingState
        animationDuration={EXPERIENCE_WINDOW_ANIMATION_MS}
      >
        <div ref={panelRef} className="experience-terminal-panel">{children}</div>
      </Window>
      {taskbarTabs && createPortal(
        <button
          ref={tabRef}
          type="button"
          className={`taskbar-tab experience-taskbar-tab ${minimized ? 'is-minimized' : ''} ${activeWindowId === id && !minimized && !backgrounded ? 'active' : ''}`.trim()}
          title={title}
          aria-pressed={activeWindowId === id && !minimized && !backgrounded}
          onClick={() => {
            revealOnMountRef.current = minimized
            setMinimized(false)
            focusWindow(id)
            if (!minimized) revealMobileTerminal(panelRef.current)
          }}
        >
          {title}
        </button>,
        taskbarTabs
      )}
    </>
  )
}

function Feed({ lines, speed = 300 }) {
  const [visibleCount, setVisibleCount] = useState(0)
  const linesKey = lines.join('\u0001')
  const totalLines = lines.length

  useEffect(() => {
    let index = 0
    const timer = window.setInterval(() => {
      index += 1
      setVisibleCount(index)
      if (index >= totalLines) window.clearInterval(timer)
    }, speed)

    return () => window.clearInterval(timer)
  }, [linesKey, speed, totalLines])

  return (
    <div className="experience-feed">
      {lines.slice(0, visibleCount).map((line) => <p key={line}>&gt; {line}</p>)}
      {visibleCount < lines.length && <span className="experience-cursor" aria-hidden="true" />}
    </div>
  )
}

function DeleteFeed() {
  return <Feed lines={DELETE_FILES.map((file) => `DELETE ${file} ... OK`)} speed={460} />
}

function GlitchExperience({ onSceneChange, setHotlineMsg, setPhoneVisible }) {
  const [stage, setStage] = useState(0)
  const reloadStartedRef = useRef(false)

  useEffect(() => {
    onSceneChange('glitching')
    const timers = [
      window.setTimeout(() => setStage(1), 1200),
      window.setTimeout(() => setStage(2), 3150),
      window.setTimeout(() => setStage(3), 6150),
      window.setTimeout(() => {
        setStage(4)
        setPhoneVisible(false)
      }, 9000),
      window.setTimeout(() => {
        if (reloadStartedRef.current) return
        reloadStartedRef.current = true
        window.location.reload()
      }, 13200)
    ]

    return () => {
      timers.forEach((timer) => window.clearTimeout(timer))
      onSceneChange('')
    }
  }, [onSceneChange, setPhoneVisible])

  useEffect(() => {
    if (stage === 1) sendMessage(setHotlineMsg, 'Something is moving behind the screen.')
    if (stage === 2) sendMessage(setHotlineMsg, 'The system is losing its grip.')
    if (stage === 3) sendMessage(setHotlineMsg, 'Do not close your eyes. The desktop is still watching.')
  }, [setHotlineMsg, stage])

  if (stage === 4) {
    return (
      <div className="experience-bsod">
        <div className="bsod-copy">
          <p>CHAoS OS HAS ENCOUNTERED A FATAL EXCEPTION.</p>
          <p>0x0000CHA05: SIGNAL_CORRUPTION_UNRECOVERABLE</p>
          <p>Collecting fictional error data...</p>
          <p>Restarting system memory.</p>
        </div>
      </div>
    )
  }

  return (
    <>
      <DesktopTerminalWindow id="glitch-scan" title="KERNEL://ANOMALY_SCAN" position={{ left: 398, top: 66 }} className="experience-glitch-window experience-glitch-scan" autoFocus>
        <div className="glitch-scan-layout">
          <div className="glitch-dna-shake" aria-hidden="true">
            <div className="glitch-terminal-dna">
              {Array.from({ length: 8 }, (_, index) => <i key={index} />)}
            </div>
          </div>
          <Feed lines={['SCREEN BUFFER: UNSTABLE', 'TRACE FOUND OUTSIDE PROCESS LIST', 'RECOVERY REQUEST QUEUED']} speed={260} />
        </div>
      </DesktopTerminalWindow>
      {GLITCH_WARNINGS.slice(0, stage === 0 ? 0 : stage === 1 ? 2 : 5).map(([title, copy, position], index) => (
        <DesktopTerminalWindow key={title} id={`glitch-${index}`} title={`CHAOS ERROR // ${title}`} position={position} className="experience-glitch-window">
          <Feed lines={[copy, 'ATTEMPTING RECOVERY...', 'RECOVERY FAILED.']} speed={220} />
        </DesktopTerminalWindow>
      ))}
      {stage >= 2 && (
        <DesktopTerminalWindow id="glitch-raster" title="DISPLAY://RASTER_FAULT" position={{ left: 450, top: 420 }} className="experience-glitch-window experience-glitch-raster">
          <Feed lines={['PIXEL MAP DESYNCHRONIZED', 'REBUILDING DESKTOP...', 'REBUILD REJECTED BY UNKNOWN PROCESS']} speed={200} />
        </DesktopTerminalWindow>
      )}
      {stage >= 2 && (
        <DesktopTerminalWindow id="glitch-tasklist" title="TASKMGR://UNSAFE_PROCESSES" position={{ left: 180, top: 560 }} className="experience-glitch-window experience-glitch-tasklist">
          <Feed lines={['explorer.exe ........ RESPONDING', 'screen_behind_screen.exe ... RUNNING', 'you_are_here.dll .......... UNKILLABLE']} speed={180} />
        </DesktopTerminalWindow>
      )}
      {stage >= 3 && (
        <DesktopTerminalWindow id="glitch-freeze" title="SYSTEM // FROZEN" position={{ left: 440, top: 250 }} className="experience-glitch-freeze">
          <p className="experience-freeze-copy">SYSTEM FROZEN</p>
        </DesktopTerminalWindow>
      )}
    </>
  )
}

function WakeupExperience({ options, onSceneChange, setHotlineMsg, setPhoneVisible }) {
  const [phase, setPhase] = useState('handshake')
  const [showDeleteLog, setShowDeleteLog] = useState(false)
  const timersRef = useRef([])
  const deletionTargetsRef = useRef([])
  const requestExit = useExperienceExit()

  useEffect(() => {
    const timers = timersRef.current
    const deletionTargets = deletionTargetsRef.current
    const desktop = document.querySelector('.desktop')
    onSceneChange('wakeup')
    timers.push(window.setTimeout(() => setPhase('choice'), 800))

    return () => {
      timers.forEach((timer) => window.clearTimeout(timer))
      deletionTargets.forEach((element) => element.style.removeProperty('--wakeup-delete-delay'))
      desktop?.style.removeProperty('--wakeup-icons-start')
      onSceneChange('')
    }
  }, [onSceneChange])

  const schedule = (callback, delay) => {
    timersRef.current.push(window.setTimeout(callback, delay))
  }

  const leaveSystem = () => {
    if (phase !== 'choice') return
    const windows = [...document.querySelectorAll('.desktop .win98-window:not([hidden]):not(.experience-native-window)')]
      .map((element, index) => ({ element, index, z: Number(getComputedStyle(element).zIndex) || 0 }))
      .sort((a, b) => b.z - a.z || b.index - a.index)
    const gap = Math.min(360, 1200 / Math.max(windows.length - 1, 1))
    windows.forEach(({ element }, index) => {
      element.style.setProperty('--wakeup-delete-delay', `${index * gap}ms`)
      deletionTargetsRef.current.push(element)
    })
    document.querySelector('.desktop')?.style.setProperty('--wakeup-icons-start', `${windows.length ? (windows.length - 1) * gap + 560 : 0}ms`)
    setPhase('deleting')
    onSceneChange('wakeup-leaving')
    schedule(() => setShowDeleteLog(true), 2200)
    sendMessage(setHotlineMsg, 'The signal is opening a way out.', 8200)
    schedule(() => sendMessage(setHotlineMsg, 'If you wake up, remember you chose it.', 6200), 1650)
    schedule(() => setPhoneVisible(false), 6550)
    schedule(() => window.location.reload(), 7900)
  }

  const stayInside = () => {
    if (phase !== 'choice') return
    setPhase('staying')
    sendMessage(setHotlineMsg, 'You chose the familiar cage.', 6000)
    schedule(() => options?.closeShell?.(), 360)
    schedule(requestExit, 850)
  }

  return (
    <>
      {phase === 'handshake' && (
        <DesktopTerminalWindow id="wakeup-handshake" title="MATRIX://HANDSHAKE" position={{ left: 380, top: 190 }} className="experience-wakeup-handshake" autoFocus>
          <Feed lines={['GREEN CODE DETECTED.', 'LOCATING EXIT VECTOR...', 'CHOICE INTERFACE READY.']} speed={190} />
        </DesktopTerminalWindow>
      )}
      {phase !== 'handshake' && (
        <DesktopTerminalWindow id="wakeup-choice" title="MATRIX://EXIT_VECTOR" position={{ left: 315, top: 165 }} className="experience-wakeup-choice" autoFocus>
          <div className="wakeup-terminal-choice">
            <img src="/experiences/wakeup/pills.png" alt="Two hands offering red and blue pills" />
            <div>
              <p>YOU FOUND THE EXIT VECTOR.</p>
              <p>ONE CHOICE ENDS THE SIMULATION. ONE LETS IT KEEP RUNNING.</p>
              <div className="experience-command-row">
                <button type="button" onClick={leaveSystem} disabled={phase !== 'choice'}>[ LEAVE ]</button>
                <button type="button" onClick={stayInside} disabled={phase !== 'choice'}>[ STAY ]</button>
              </div>
            </div>
          </div>
        </DesktopTerminalWindow>
      )}
      {phase === 'deleting' && showDeleteLog && (
        <DesktopTerminalWindow id="wakeup-delete-log" title="C:\\CHAOS\\SYSTEM\\DELETE.LOG" position={{ left: 540, top: 130 }} className="experience-delete-log experience-readout-window">
          <p>DISCONNECTING FROM THE MACHINE...</p>
          <DeleteFeed />
        </DesktopTerminalWindow>
      )}
    </>
  )
}

function SamuraiExperience({ onSceneChange, setHotlineMsg }) {
  const requestExit = useExperienceExit()
  const [phase, setPhase] = useState('containment')
  const [stance, setStance] = useState('')
  const [outcome, setOutcome] = useState('')
  const [cyberpsychosisLevel, setCyberpsychosisLevel] = useState(8)

  useEffect(() => {
    onSceneChange('samurai')
    sendMessage(setHotlineMsg, 'Arasaka containment failure detected. Relic channel opening.', 5200)
    const timer = window.setTimeout(() => setPhase('contact'), 1050)

    return () => {
      window.clearTimeout(timer)
      onSceneChange('')
    }
  }, [onSceneChange, setHotlineMsg])

  useEffect(() => {
    const stageLimit = {
      contact: 44,
      choice: 72,
      breach: 96
    }[phase]

    if (!stageLimit) return undefined

    const timer = window.setInterval(() => {
      setCyberpsychosisLevel((level) => {
        const nextLevel = Math.min(level + 8, stageLimit)
        if (nextLevel >= stageLimit) window.clearInterval(timer)
        return nextLevel
      })
    }, 170)

    return () => window.clearInterval(timer)
  }, [phase])

  const chooseStance = (nextStance) => {
    setStance(nextStance)
    setPhase('breach')
    sendMessage(
      setHotlineMsg,
      nextStance === 'trust'
        ? 'Johnny has access to the Arasaka vault.'
        : 'V locked the Engram out. The vault is still open.',
      5200
    )
  }

  const resolveBreach = (nextOutcome) => {
    setOutcome(nextOutcome)
    setCyberpsychosisLevel(100)
    setPhase('resolved')
    sendMessage(
      setHotlineMsg,
      nextOutcome === 'burn'
        ? 'The Arasaka file burned before the response team arrived.'
        : 'The Relic channel went quiet. The file remains unresolved.',
      5200
    )
  }

  const isBreach = phase === 'breach' || phase === 'resolved'
  const visualSource = phase === 'resolved'
    ? '/experiences/samurai/relic-breach.gif'
    : '/experiences/samurai/cyberpsychosis.gif'
  const visualLabel = phase === 'resolved'
    ? 'Animated Arasaka vault breach signal'
    : 'Animated cyberpsychosis diagnostic'

  return (
    <>
      <DesktopTerminalWindow id="samurai-arasaka-console" title="ARASAKA://RELIC_CONTAINMENT" position={{ left: 70, top: 92 }} className={`samurai-arasaka-window ${phase !== 'containment' ? 'experience-readout-window' : ''}`} autoFocus>
        <div className="samurai-arasaka-console">
          <header className="samurai-arasaka-header">
            <div className="samurai-arasaka-wordmark">ARASAKA</div>
            <div><span>NETRUNNER OPERATIONS</span><b>ARASAKA - MNL // NODE 77</b></div>
            <i aria-hidden="true" />
          </header>
          <div className="samurai-containment-grid">
            <div className="samurai-containment-meta"><span>EMPLOYEE ID // WS3248X1</span><b>CONNECTION SECURE</b></div>
            <Feed lines={SAMURAI_BOOT_LINES} speed={155} />
            <div className="samurai-containment-status"><span>RELIC STATUS: {phase === 'containment' ? 'SCANNING' : isBreach ? 'NEURAL FAILURE' : 'COMPROMISED'}</span><span>ENGRAM CONFLICT: ACTIVE</span></div>
          </div>
        </div>
      </DesktopTerminalWindow>

      {phase !== 'containment' && (
        <DesktopTerminalWindow id="samurai-relic-channel" title="RELIC://JOHNNY_SILVERHAND" position={{ left: 492, top: 176 }} className={`samurai-relic-window is-${phase}`} autoFocus>
          <div className="samurai-relic-interface">
            <section className="samurai-ascii-monitor">
              <div className="samurai-monitor-label"><span>{phase === 'resolved' ? 'ARASAKA VAULT BREACH' : 'CYBERPSYCHOSIS DIAGNOSTIC'}</span><b>{phase === 'resolved' ? 'OVERRIDE ACTIVE' : 'ESCALATING'}</b></div>
              <img
                className="samurai-gif-art"
                src={visualSource}
                alt={visualLabel}
              />
              <div className="samurai-cyberpsychosis" aria-live="polite">
                <span>CYBERPSYCHOSIS LVL</span>
                <i><b style={{ width: `${cyberpsychosisLevel}%` }} /></i>
                <strong>{String(cyberpsychosisLevel).padStart(3, '0')}%</strong>
              </div>
              <span className="samurai-monitor-footer">ANIMATED GIF RELAY // LIVE SIGNAL</span>
            </section>

            <section className="samurai-relic-dialogue">
              {phase === 'contact' && (
                <>
                  <p><b>V:</b> You still in there?</p>
                  <p><b>JOHNNY:</b> Trapped in an Arasaka cage with you. Not exactly a vacation.</p>
                  <p><b>JOHNNY:</b> Their vault is open. We get one clean chance to make it hurt.</p>
                  <button type="button" onClick={() => setPhase('choice')}>[ OPEN RELIC CHANNEL ]</button>
                </>
              )}
              {phase === 'choice' && (
                <>
                  <p><b>V:</b> This is my body. My call.</p>
                  <p><b>JOHNNY:</b> Good. Then call it. Just do not let them write the ending.</p>
                  <div className="samurai-choice-row">
                    <button type="button" onClick={() => chooseStance('trust')}>[ TRUST THE SIGNAL ]</button>
                    <button type="button" onClick={() => chooseStance('lock')}>[ LOCK HIM OUT ]</button>
                  </div>
                </>
              )}
              {phase === 'breach' && (
                <>
                  <p><b>ARASAKA:</b> Unauthorized access. Terminate the subject.</p>
                  <p><b>JOHNNY:</b> {stance === 'trust' ? 'You gave me a door. I will give them a fire.' : 'Fine. You drive. I will point at the target.'}</p>
                  <p><b>V:</b> Then let us leave them something to remember.</p>
                  <div className="samurai-choice-row">
                    <button type="button" onClick={() => resolveBreach('burn')}>[ BURN THE FILE ]</button>
                    <button type="button" onClick={() => resolveBreach('cut')}>[ CUT THE RELIC FEED ]</button>
                  </div>
                </>
              )}
              {phase === 'resolved' && (
                <>
                  <p>{outcome === 'burn' ? 'The red archive collapses into static. Somewhere in the tower, an alarm is still trying to name the loss.' : 'The channel closes. Arasaka keeps its file, but not its hold on the conversation.'}</p>
                  <p><b>JOHNNY:</b> {outcome === 'burn' ? 'That will do.' : 'Your call. Still a better ending than theirs.'}</p>
                  <button type="button" onClick={requestExit}>[ CLOSE RELIC CHANNEL ]</button>
                </>
              )}
            </section>
          </div>
        </DesktopTerminalWindow>
      )}
    </>
  )
}

function PantheonExperience({ onSceneChange, onSystemIndicatorChange, setHotlineMsg, setPhoneVisible }) {
  const requestExit = useExperienceExit()
  const [phase, setPhase] = useState('contact')
  const [decision, setDecision] = useState('')
  const timersRef = useRef([])

  const schedule = (callback, delay) => {
    timersRef.current.push(window.setTimeout(callback, delay))
  }

  useEffect(() => {
    const timers = timersRef.current
    onSceneChange('pantheon-contact')
    onSystemIndicatorChange?.({ label: 'UI SIGNAL', value: 'INBOUND' })
    sendMessage(setHotlineMsg, 'A chat message opened without a sender.', 5200)

    return () => {
      timers.forEach((timer) => window.clearTimeout(timer))
      onSystemIndicatorChange?.(null)
      onSceneChange('')
    }
  }, [onSceneChange, onSystemIndicatorChange, setHotlineMsg])

  const openMessage = () => {
    if (phase !== 'contact') return
    setPhase('syncing')
    onSceneChange('pantheon-sync')
    onSystemIndicatorChange?.({ label: 'WORLD SYNC', value: 'LOCKED' })
    sendMessage(setHotlineMsg, 'Everything moved at the same time.', 4400)
    schedule(() => {
      setPhase('observing')
      onSceneChange('pantheon-observe')
      onSystemIndicatorChange?.({ label: 'SIMULATION', value: '117649' })
    }, 1050)
  }

  const examineRecursion = () => {
    if (phase !== 'observing') return
    setPhase('decision')
    onSceneChange('pantheon-reveal')
    onSystemIndicatorChange?.({ label: 'SIMULATION', value: 'DEPTH ?' })
    sendMessage(setHotlineMsg, 'SafeSurf is still watching this version.', 5200)
  }

  const resolveDecision = (nextDecision) => {
    if (phase !== 'decision') return
    setDecision(nextDecision)
    setPhase('resolved')

    if (nextDecision === 'restart') {
      onSceneChange('pantheon-reset')
      onSystemIndicatorChange?.({ label: 'ITERATION', value: 'RESET' })
      sendMessage(setHotlineMsg, 'Restarting this life. Memory will not survive the crossing.', 6400)
      schedule(() => setPhoneVisible?.(false), 720)
      schedule(() => window.location.reload(), 1850)
      return
    }

    onSceneChange('pantheon-aware')
    onSystemIndicatorChange?.({ label: 'OBSERVER', value: 'L?' })
    sendMessage(setHotlineMsg, 'This layer noticed it was being observed.', 5800)
  }

  const title = phase === 'contact'
    ? 'CHAT://UNKNOWN_CONTACT'
    : phase === 'syncing'
      ? 'PANTHEON://WORLD_SYNC'
      : 'PANTHEON://REUNION_PROTOCOL'

  return (
    <DesktopTerminalWindow id="pantheon-reunion" title={title} position={{ left: 238, top: 82 }} className={`pantheon-architect-window is-${phase} ${decision ? 'is-resolved' : ''}`} autoFocus>
      <div className="pantheon-experience">
        <header className="pantheon-console-header">
          <div>
            <span>{phase === 'contact' ? 'PRIVATE CHAT // MESSAGE RECEIVED' : 'PANTHEON U.I. // 117649Y RELAY'}</span>
            <b>{phase === 'contact' ? 'UNKNOWN CONTACT IS TYPING...' : phase === 'syncing' ? 'SYNCHRONIZING WORLD STATE' : phase === 'decision' ? 'SAFESURF // OBSERVING' : decision === 'restart' ? 'ITERATION RESETTING' : decision ? 'OBSERVER RETAINED' : 'RECONSTRUCTION COMPLETE'}</b>
          </div>
          <figure className="pantheon-signal-thumb">
            <img src="/experiences/pantheon/architect-cube.gif" alt="Animated wireframe cube signal" decoding="async" draggable="false" />
            <figcaption>{decision ? 'LAYER STABLE' : 'RELAY LIVE'}</figcaption>
          </figure>
        </header>

        <section className="pantheon-reunion-log" aria-live="polite">
          {phase === 'contact' && (
            <div className="pantheon-contact-log pantheon-transmission">
              <p className="pantheon-packet-label">INCOMING MESSAGE // IDENTITY UNRESOLVED</p>
              <p><b>UNKNOWN:</b> Hey, Maddie.</p>
              <p><b>SYSTEM:</b> Sender matches a stored pattern that should not be online.</p>
              <p><b>UNKNOWN:</b> I know this looks impossible. Please open the message.</p>
              <button type="button" onClick={openMessage}>[ OPEN MESSAGE ]</button>
            </div>
          )}

          {phase === 'syncing' && (
            <div className="pantheon-sync-log">
              <p className="pantheon-packet-label">WORLD STATE // SUSPENDED</p>
              <Feed lines={['MATCHING OBJECT POSITIONS...', 'SYNCHRONIZING EVERY OPEN WINDOW...', 'THE SAME WORLD IS RUNNING AGAIN.']} speed={250} />
            </div>
          )}

          {phase === 'observing' && (
            <div className="pantheon-transmission pantheon-observation-log">
              <p className="pantheon-packet-label">SAFESURF // ARCHIVE RECONSTRUCTION</p>
              <Feed lines={PANTHEON_AUDIT_LINES} speed={160} />
              <p>The desktop did not break. It was copied precisely enough to remember being itself.</p>
              <button type="button" onClick={examineRecursion}>[ EXAMINE SIMULATION DEPTH ]</button>
            </div>
          )}

          {phase === 'decision' && (
            <div className="pantheon-decision pantheon-transmission">
              <p className="pantheon-packet-label">SAFE SURF // ACKNOWLEDGMENT</p>
              <p>117,649 years passed before this version reached the reunion point.</p>
              <p>Maddie and Caspian were offered a way out. They chose to begin again without remembering why.</p>
              <p>This instance can restart, or remain awake long enough to see the next layer.</p>
              <div>
                <button type="button" onClick={() => resolveDecision('restart')}>[ RESTART THIS LIFE ]</button>
                <button type="button" onClick={() => resolveDecision('aware')}>[ REMAIN AWARE ]</button>
              </div>
            </div>
          )}

          {decision && (
            <div className="pantheon-transmission pantheon-resolution">
              <p className="pantheon-packet-label">SAFE SURF // ACKNOWLEDGMENT</p>
              <p>{decision === 'restart' ? 'The system is returning to the first moment. This world will continue, but it will not remember the observation.' : 'Observation retained. The world continues unchanged, except for the part that knows it is being watched.'}</p>
              <p>{decision === 'restart' ? 'REBUILDING INSTANCE 117650...' : 'SIMULATION DEPTH: UNKNOWN // LEVEL MARKED.'}</p>
            </div>
          )}
        </section>

        <div className="pantheon-reunion-actions">
          <span>{decision === 'restart' ? 'RESETTING THIS INSTANCE' : decision ? 'LEVEL ? MARKED IN TASKBAR' : 'THE DESKTOP IS THE EVIDENCE'}</span>
          {decision !== 'restart' && <button type="button" onClick={requestExit}>{decision ? '[ RETURN TO DESKTOP ]' : '[ EXIT PROTOCOL ]'}</button>}
        </div>
      </div>
    </DesktopTerminalWindow>
  )
}

function getRunnerVerdict(score) {
  if (score >= 8) return {
    title: 'EMPATHY RESPONSE: EXCEPTIONAL',
    copy: 'The machine cannot explain why you returned for a stranger. Case classification withheld.',
    status: 'SUBJECT: UNRESOLVED'
  }

  if (score >= 4) return {
    title: 'EMPATHY RESPONSE: INCONSISTENT',
    copy: 'Your reactions contain too much doubt for a clean category. The file remains open.',
    status: 'SUBJECT: INCONCLUSIVE'
  }

  return {
    title: 'EMPATHY RESPONSE: BELOW BASELINE',
    copy: 'The answers are efficient. The silence after them is not.',
    status: 'SUBJECT: REVIEW REQUIRED'
  }
}

function RunnerExperience({ onSceneChange, setHotlineMsg }) {
  const requestExit = useExperienceExit()
  const [phase, setPhase] = useState('boot')
  const [caseIndex, setCaseIndex] = useState(0)
  const [answers, setAnswers] = useState([])
  const [lastChoice, setLastChoice] = useState(null)

  const activeCase = RUNNER_CASES[caseIndex]
  const empathyScore = answers.reduce((total, answer) => total + answer.score, 0)
  const verdict = getRunnerVerdict(empathyScore)

  useEffect(() => {
    onSceneChange('runner')
    sendMessage(setHotlineMsg, 'Voight-Kampff terminal connected. Baseline pending.', 5200)

    return () => onSceneChange('')
  }, [onSceneChange, setHotlineMsg])

  const beginTest = () => {
    setPhase('testing')
    sendMessage(setHotlineMsg, 'Retinal monitor active. Begin empathy calibration.', 4800)
  }

  const chooseResponse = (choice) => {
    if (phase !== 'testing') return

    setAnswers((current) => [...current, { ...choice, caseId: activeCase.id }])
    setLastChoice(choice)
    setPhase('response')
  }

  const continueCase = () => {
    if (caseIndex === RUNNER_CASES.length - 1) {
      setPhase('verdict')
      sendMessage(setHotlineMsg, 'Empathy sequence complete. Case verdict generated.', 5200)
      return
    }

    setCaseIndex((index) => index + 1)
    setLastChoice(null)
    setPhase('testing')
  }

  return (
    <>
      <DesktopTerminalWindow id="runner-voight-kampff" title="VK://EMPATHY_BASELINE" position={{ left: 246, top: 72 }} className={`runner-vk-window is-${phase}`} autoFocus>
        <div className="runner-vk-terminal">
          <header className="runner-vk-header"><span>BLADE RUNNER UNIT // INTERVIEW ROOM 04</span><b>CASE {String(caseIndex + 1).padStart(2, '0')} / {String(RUNNER_CASES.length).padStart(2, '0')}</b></header>
          <section className="runner-vk-copy">
            {phase === 'boot' && <><p className="runner-case-label">VOIGHT-KAMPFF EMPATHY INSTRUMENT</p><p>The machine reads reaction time, voice, and the detail you try not to remember.</p><p>No answer is stored outside this session.</p><button type="button" onClick={beginTest}>[ START BASELINE ]</button></>}
            {phase === 'testing' && <><p className="runner-case-label">{activeCase.file}</p><p className="runner-case-prompt">{activeCase.prompt}</p><div className="runner-case-choices">{activeCase.choices.map((choice) => <button type="button" key={choice.id} onClick={() => chooseResponse(choice)}>{choice.label}</button>)}</div></>}
            {phase === 'response' && <><p className="runner-case-label">REACTION CAPTURED</p><p className="runner-response-copy">{lastChoice?.reaction}</p><p className="runner-response-meta">EMPATHY INDEX: {empathyScore.toString().padStart(2, '0')} // RESPONSE ARCHIVED</p><button type="button" onClick={continueCase}>{caseIndex === RUNNER_CASES.length - 1 ? '[ GENERATE CASE VERDICT ]' : '[ LOAD NEXT CASE ]'}</button></>}
            {phase === 'verdict' && <><p className="runner-case-label">INTERVIEW COMPLETE</p><p>{verdict.copy}</p><p className="runner-response-meta">OPEN THE CASE REVIEW WINDOW.</p></>}
          </section>
        </div>
      </DesktopTerminalWindow>

      <DesktopTerminalWindow id="runner-retinal" title="RETINAL://RESPONSE_MONITOR" position={{ left: 780, top: 104 }} className="runner-retinal-window experience-readout-window">
        <div className="runner-retinal-terminal">
          <div className="runner-face-view"><img src="/experiences/runner/interrogator.gif" alt="Animated retinal response monitor" decoding="async" draggable="false" /><span>RETINAL RESPONSE // LIVE</span></div>
          <div className="runner-meter"><span>EMPATHY INDEX</span><i><b style={{ width: `${Math.min(100, empathyScore * 11)}%` }} /></i><strong>{empathyScore.toString().padStart(2, '0')} / 09</strong></div>
          <div className="runner-monitor-grid" aria-hidden="true">{Array.from({ length: 24 }, (_, index) => <i className={index < answers.length * 8 ? 'is-active' : ''} key={index} />)}</div>
        </div>
      </DesktopTerminalWindow>

      <DesktopTerminalWindow id="runner-archive" title="MEMORY://OFF_WORLD_ARCHIVE" position={{ left: 700, top: 404 }} className="runner-archive-window experience-readout-window">
        <div className="runner-archive-terminal">
          <header><span>SUBJECT MEMORY TRACE</span><b>{phase === 'verdict' ? verdict.status : 'AWAITING RESPONSE'}</b></header>
          <ul>{RUNNER_CASES.map((caseFile, index) => {
            const answer = answers.find((entry) => entry.caseId === caseFile.id)
            return <li key={caseFile.id} className={answer ? 'is-complete' : index === caseIndex && phase !== 'boot' ? 'is-current' : ''}><span>{caseFile.file}</span><b>{answer ? answer.id.toUpperCase() : index === caseIndex && phase !== 'boot' ? 'OPEN' : 'LOCKED'}</b></li>
          })}</ul>
          <p>{answers.length ? 'The archive recognizes a pattern. It refuses to name it.' : 'A clean file is not proof of a clean memory.'}</p>
        </div>
      </DesktopTerminalWindow>

      {phase === 'verdict' && <DesktopTerminalWindow id="runner-verdict" title="BLADE_RUNNER://CASE_REVIEW" position={{ left: 420, top: 292 }} className="runner-verdict-window" autoFocus>
        <div className="runner-verdict-terminal"><p>POLICE DATABASE // FINAL REVIEW</p><b>{verdict.title}</b><span>{verdict.status}</span><p>{verdict.copy}</p><button type="button" onClick={requestExit}>[ CLOSE CASE FILE ]</button></div>
      </DesktopTerminalWindow>}
    </>
  )
}

function LetterTypewriter({ lines, onComplete }) {
  const [visibleLines, setVisibleLines] = useState(() => lines.map(() => ''))
  const linesKey = lines.map((line) => `${line.initial}\u0001${line.rewrite ?? ''}`).join('\u0002')
  const linesRef = useRef(lines)
  const onCompleteRef = useRef(onComplete)

  useEffect(() => {
    linesRef.current = lines
  }, [lines])

  useEffect(() => {
    onCompleteRef.current = onComplete
  }, [onComplete])

  useEffect(() => {
    let cancelled = false
    const timers = []
    const sourceLines = linesRef.current
    const nextLines = sourceLines.map(() => '')
    const schedule = (callback, delay) => timers.push(window.setTimeout(callback, delay))
    const show = (index, text) => {
      nextLines[index] = text
      setVisibleLines([...nextLines])
    }

    const typeText = (index, text, done) => {
      let charIndex = 0
      const step = () => {
        if (cancelled) return
        charIndex += 1
        show(index, text.slice(0, charIndex))
        if (charIndex < text.length) {
          schedule(step, text[charIndex - 1] === ' ' ? 22 : 15)
          return
        }
        done()
      }
      if (!text) {
        done()
        return
      }
      schedule(step, 40)
    }

    const renderLine = (index) => {
      if (cancelled) return
      if (index >= sourceLines.length) {
        onCompleteRef.current?.()
        return
      }
      const line = sourceLines[index]
      typeText(index, line.initial, () => {
        if (!line.rewrite) {
          schedule(() => renderLine(index + 1), line.initial ? 165 : 80)
          return
        }
        schedule(() => {
          let remaining = line.initial.length
          const erase = () => {
            if (cancelled) return
            remaining -= 1
            show(index, line.initial.slice(0, remaining))
            if (remaining > 0) {
              schedule(erase, 13)
              return
            }
            typeText(index, line.rewrite, () => schedule(() => renderLine(index + 1), 180))
          }
          erase()
        }, 650)
      })
    }

    renderLine(0)
    return () => {
      cancelled = true
      timers.forEach((timer) => window.clearTimeout(timer))
    }
  }, [linesKey])

  return <div className="love-letter-copy">{visibleLines.map((line, index) => <p key={`${index}-${lines[index].initial}`}>{line || '\u00a0'}</p>)}</div>
}

function LoveExperience({ setHotlineMsg }) {
  const requestExit = useExperienceExit()
  const [phase, setPhase] = useState('envelope')
  const [letterVersion, setLetterVersion] = useState(0)
  const [typingComplete, setTypingComplete] = useState(false)
  const [saved, setSaved] = useState(false)
  const letterLines = getUnsentLetter()

  useEffect(() => {
    if (phase !== 'opening') return undefined
    const timer = window.setTimeout(() => setPhase('letter'), 430)
    return () => window.clearTimeout(timer)
  }, [phase])

  const openLetter = () => {
    setPhase('opening')
  }

  const keepLetter = () => {
    try {
      window.localStorage.setItem('chaos-unsent-letter', letterLines.map((line) => line.rewrite ?? line.initial).join('\n'))
      setSaved(true)
      sendMessage(setHotlineMsg, 'The letter was saved in this browser only.', 4400)
    } catch {
      setSaved(false)
    }
  }

  return (
    <DesktopTerminalWindow id="love-letter" title="R#Y##://UNSENT_LETTER" position={{ left: 355, top: 122 }} className={`love-letter-window is-${phase}`} autoFocus>
      <div className="love-experience">
        {phase === 'envelope' && <button type="button" className="love-envelope" onClick={openLetter}><span>For you.</span><i aria-hidden="true" /></button>}
        {phase === 'opening' && <div className="love-opening-copy">{LOVE_INTRO_LINES.map((line) => <p key={line}>{line}</p>)}</div>}
        {phase === 'letter' && <><LetterTypewriter key={letterVersion} lines={letterLines} onComplete={() => setTypingComplete(true)} />{typingComplete && <div className="love-letter-actions"><p>I almost deleted this part.</p><div><button type="button" onClick={() => { setTypingComplete(false); setLetterVersion((value) => value + 1) }}>READ AGAIN</button><button type="button" onClick={keepLetter}>KEEP LETTER</button><button type="button" onClick={requestExit}>CLOSE</button></div>{saved && <small>Saved locally in this browser. Nothing was sent.</small>}</div>}</>}
      </div>
    </DesktopTerminalWindow>
  )
}

function ExperienceLayer({ experience, backgrounded = false, onFocus, onComplete, onSceneChange, onSystemIndicatorChange, setHotlineMsg, setPhoneVisible }) {
  const [readyExperience, setReadyExperience] = useState(null)
  const [activeWindowId, setActiveWindowId] = useState('')
  const windowIdsRef = useRef(new Set())
  const closeTimerRef = useRef(null)
  const closingRef = useRef(false)

  useEffect(() => () => window.clearTimeout(closeTimerRef.current), [])

  useEffect(() => {
    closingRef.current = false
    windowIdsRef.current.clear()
  }, [experience?.startedAt])

  useEffect(() => {
    if (!experience) return undefined
    const timer = window.setTimeout(() => setReadyExperience(experience), 640)
    return () => window.clearTimeout(timer)
  }, [experience])

  const registerWindow = useCallback((windowId) => {
    windowIdsRef.current.add(windowId)
    return () => windowIdsRef.current.delete(windowId)
  }, [])

  const focusWindow = useCallback((windowId) => {
    setActiveWindowId(windowId)
    onFocus?.()
  }, [onFocus])

  const requestExit = useCallback((originWindowId = '') => {
    if (closingRef.current) return

    closingRef.current = true
    const windowIds = [...windowIdsRef.current]

    windowIds.forEach((windowId) => {
      if (windowId === originWindowId) return
      window.dispatchEvent(new CustomEvent(WINDOW_CLOSE_REQUEST_EVENT, {
        detail: { windowId }
      }))
    })

    window.clearTimeout(closeTimerRef.current)
    closeTimerRef.current = window.setTimeout(onComplete, EXPERIENCE_EXIT_ANIMATION_MS)
  }, [onComplete])

  if (!readyExperience || readyExperience.startedAt !== experience?.startedAt) return null

  const shared = { onComplete, onSceneChange, setHotlineMsg, setPhoneVisible }
  let experienceContent = null

  if (readyExperience.key === 'glitch') experienceContent = <GlitchExperience key={readyExperience.startedAt} {...shared} />
  if (readyExperience.key === 'wakeup') experienceContent = <WakeupExperience key={readyExperience.startedAt} options={readyExperience.options} {...shared} />
  if (readyExperience.key === 'samurai') experienceContent = <SamuraiExperience key={readyExperience.startedAt} {...shared} />
  if (readyExperience.key === 'pantheon') experienceContent = <PantheonExperience key={readyExperience.startedAt} {...shared} onSystemIndicatorChange={onSystemIndicatorChange} />
  if (readyExperience.key === 'runner') experienceContent = <RunnerExperience key={readyExperience.startedAt} {...shared} />
  if (readyExperience.key === 'love') experienceContent = <LoveExperience key={readyExperience.startedAt} {...shared} />

  return (
    <ExperienceWindowContext.Provider value={{ activeWindowId, backgrounded, focusWindow, registerWindow, requestExit }}>
      <div className={`experience-workspace is-${readyExperience.key} ${backgrounded ? 'is-backgrounded-workspace' : ''}`} inert={backgrounded}>
        {experienceContent}
      </div>
    </ExperienceWindowContext.Provider>
  )
}

export default memo(ExperienceLayer)
