import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import useTypedLines from '../shared/useTypedLines'
import { isTouchDevice } from '../shared/desktopInput'
import { getShellCollectionCommand } from '../shared/shellCommands'
import '../styles/shell-window.css'
import {
  getProjectById,
  getProjectCollection,
  getEasterEggAliases,
  getInitialTerminalLines,
  getSpecialChannelCommand,
  getSpecialChannelLines,
  getSpecialChannelPhoneMsg,
  getTerminalEasterEggs,
  getTerminalHelpLines,
  getTerminalStatusLines
} from './shellData'

const PROMPT = 'C:\\CHAOS\\SHELL>'

const TypedLineList = memo(function TypedLineList({
  lines,
  className,
  lineClassName,
  onComplete,
  onProgress
}) {
  const typingState = useTypedLines(lines, { onComplete })
  // Measure after text has committed, not before React updates the scroll height.
  useLayoutEffect(() => { onProgress?.() }, [typingState.visibleLines, onProgress])

  return (
    <div className={className}>
      {lines.map((line, index) => (
        <div
          key={`${index}-${line}`}
          hidden={typingState.activeLineIndex >= 0 && index > typingState.activeLineIndex}
          className={`${lineClassName} ${typingState.activeLineIndex === index ? 'is-typing' : ''}`.trim()}
        >
          {typingState.visibleLines[index]}
          {typingState.activeLineIndex === index && (
            <span className="shell-window-block-cursor" aria-hidden="true" />
          )}
        </div>
      ))}
    </div>
  )
})

function ShellTerminalWindow({
  active,
  onClose,
  onOpenProjectWindow,
  onPrivateCommand,
  onExperienceRequest,
  setHotlineMsg
}) {
  const [history, setHistory] = useState(() => getInitialTerminalLines())
  const [command, setCommand] = useState('')
  const [view, setView] = useState('terminal')
  const [glitching, setGlitching] = useState(false)
  const [surfaceVersion, setSurfaceVersion] = useState(0)
  const [pendingExperience, setPendingExperience] = useState(null)

  const outputRef = useRef(null)
  const inputRef = useRef(null)
  const glitchTimerRef = useRef(null)
  const commandRequestRef = useRef(null)
  const followOutputRef = useRef(true)

  const replaceOutput = useCallback((lines) => {
    followOutputRef.current = true
    setHistory(lines ?? [])
    setSurfaceVersion((prev) => prev + 1)
  }, [])

  const showCollection = useCallback((collectionKey) => {
    followOutputRef.current = true
    setView(collectionKey)
    setSurfaceVersion((prev) => prev + 1)
  }, [])

  useEffect(() => {
    setHotlineMsg?.('Shell ready. CYBERSECURITY, NETWORKING, or HELP. Press Enter to run a command.')
  }, [setHotlineMsg])

  useEffect(() => {
    if (active) {
      if (!isTouchDevice()) inputRef.current?.focus({ preventScroll: true })
      return
    }

    inputRef.current?.blur()
  }, [active])

  const scrollOutputToBottom = useCallback(() => {
    if (!followOutputRef.current) return
    outputRef.current?.scrollTo({
      top: outputRef.current.scrollHeight,
      behavior: 'auto'
    })
  }, [])

  useEffect(scrollOutputToBottom, [history, view, scrollOutputToBottom])

  useEffect(() => {
    const output = outputRef.current
    if (!output) return
    const observer = new ResizeObserver(scrollOutputToBottom)
    observer.observe(output)
    return () => observer.disconnect()
  }, [scrollOutputToBottom])

  useEffect(() => () => {
    clearTimeout(glitchTimerRef.current)
    commandRequestRef.current?.abort()
  }, [])

  const triggerGlitch = useCallback(() => {
    clearTimeout(glitchTimerRef.current)
    setGlitching(true)
    glitchTimerRef.current = window.setTimeout(() => {
      setGlitching(false)
    }, 220)
  }, [])

  const launchPendingExperience = useCallback(() => {
    if (!pendingExperience) return

    setPendingExperience(null)
    onExperienceRequest?.(pendingExperience.key, pendingExperience.options)
  }, [onExperienceRequest, pendingExperience])

  const openProject = useCallback((project) => {
    onOpenProjectWindow?.(project.kind, project)
    setView('terminal')
    replaceOutput([
      `Opened [${project.id}] ${project.title}`,
      `Spawned window: ${project.windowTitle}`
    ])
    setHotlineMsg?.(project.hotlineOpen)
  }, [onOpenProjectWindow, replaceOutput, setHotlineMsg])
  const specialChannelCommand = getSpecialChannelCommand()

  const runCommand = useCallback(async (rawCommand, signal) => {
    const trimmed = rawCommand.trim()
    const lowerCommand = trimmed.toLowerCase()
    const normalizedCommand = lowerCommand.replace(/[^a-z0-9]/g, '')

    setPendingExperience(null)

    if (!trimmed) {
      setHotlineMsg?.('No command entered.')
      return
    }

    const adminResult = await onPrivateCommand?.(trimmed, { signal })
    if (signal?.aborted) return

    if (adminResult?.ok) {
      setView('terminal')
      replaceOutput(adminResult.lines ?? [
        'CHAOS CONTROL DESK ONLINE.',
        'Admin dashboard window spawned.'
      ])
      setHotlineMsg?.(adminResult.phoneMsg ?? 'CHAoS Control Desk unlocked.')
      return
    }

    if (adminResult?.terminalHandled) {
      setView('terminal')
      replaceOutput(adminResult.lines ?? [
        'ACCESS DENIED.',
        'Admin dashboard is unavailable.'
      ])
      setHotlineMsg?.(adminResult.phoneMsg ?? 'Admin access rejected.')
      return
    }

    if (view === 'projects' || view === 'networking') {
      if (lowerCommand === 'back') {
        setView('terminal')
        replaceOutput(['Returned to terminal.'])
        setHotlineMsg?.('Closed selection list.')
        return
      }

      if (/^\d+$/.test(lowerCommand)) {
        const project = getProjectById(view, Number(lowerCommand))
        if (project) {
          openProject(project)
          return
        }
      }

      replaceOutput([
        view === 'projects'
          ? 'Use a project number or BACK.'
          : 'Use a networking project number or BACK.'
      ])
      setHotlineMsg?.('Selection rejected. Use a number or BACK.')
      return
    }

    if (lowerCommand === 'help') {
      setView('terminal')
      replaceOutput(getTerminalHelpLines())
      setHotlineMsg?.('HELP loaded: 8 commands available.')
      return
    }

    if (lowerCommand === 'status') {
      setView('terminal')
      replaceOutput(getTerminalStatusLines())
      setHotlineMsg?.('Shell terminal stable.')
      return
    }

    const collectionKey = getShellCollectionCommand(lowerCommand)
    if (collectionKey) {
      showCollection(collectionKey)
      setHotlineMsg?.(
        collectionKey === 'projects'
          ? 'Shell projects loaded. Select by number.'
          : 'Networking projects loaded. Select by number.'
      )
      return
    }

    if (lowerCommand === 'clear') {
      setView('terminal')
      replaceOutput([])
      setHotlineMsg?.('Terminal output cleared.')
      return
    }

    if (lowerCommand === 'exit') {
      setHotlineMsg?.('Closing Shell terminal.')
      onClose?.()
      return
    }

    if (lowerCommand === specialChannelCommand) {
      setView('terminal')
      replaceOutput(getSpecialChannelLines())
      setHotlineMsg?.(getSpecialChannelPhoneMsg())
      setPendingExperience({ key: 'love' })
      return
    }

    const easterEggAliases = getEasterEggAliases()
    const terminalEasterEggs = getTerminalEasterEggs()
    const easterEggKey = easterEggAliases[normalizedCommand]
    if (easterEggKey && terminalEasterEggs[easterEggKey]) {
      const egg = terminalEasterEggs[easterEggKey]
      setView('terminal')
      replaceOutput(egg.lines)
      if (easterEggKey === 'glitch') {
        triggerGlitch()
      }
      setHotlineMsg?.(egg.phoneMsg)
      if (easterEggKey !== 'eggs') {
        setPendingExperience({ key: easterEggKey })
      }
      return
    }

    setView('terminal')
    replaceOutput([lowerCommand === 'projects' ? 'Use CYBERSECURITY to browse cybersecurity projects.' : 'Unknown command. Type HELP for commands.'])
    setHotlineMsg?.(`Unknown command: ${trimmed.toUpperCase()}`)
  }, [
    onClose,
    onPrivateCommand,
    openProject,
    replaceOutput,
    setHotlineMsg,
    showCollection,
    specialChannelCommand,
    triggerGlitch,
    view
  ])

  const handleSubmit = useCallback(async (event) => {
    event.preventDefault()
    if (commandRequestRef.current) return
    const controller = new AbortController()
    commandRequestRef.current = controller
    const nextCommand = command
    setCommand('')
    try { await runCommand(nextCommand, controller.signal) }
    finally {
      if (commandRequestRef.current === controller) commandRequestRef.current = null
    }
  }, [command, runCommand])

  const activeCollection = useMemo(() => getProjectCollection(view), [view])
  const surfaceKey = `${view}-${surfaceVersion}`
  const collectionLines = useMemo(() => {
    if (!activeCollection) return []

    return [
      activeCollection.title,
      '',
      ...activeCollection.items.map((project) => `[${project.id}] ${project.title}`),
      '',
      activeCollection.prompt
    ]
  }, [activeCollection])

  return (
    <div
      className={`shell-terminal-shell ${glitching ? 'is-glitching' : ''}`}
    >
      <div
        ref={outputRef}
        className="shell-window-display"
        tabIndex={0}
        role="region"
        aria-label="Shell output"
        onScroll={(event) => {
          const output = event.currentTarget
          followOutputRef.current = output.scrollHeight - output.clientHeight - output.scrollTop < 32
        }}
      >
        {view === 'terminal' && (
          <div key={surfaceKey} className="shell-window-screen">
            {history.length === 0 && (
              <div className="shell-window-empty">
                Awaiting command.
              </div>
            )}
            {history.length > 0 && (
              <TypedLineList
                key={surfaceKey}
                lines={history}
                className="shell-window-lines"
                lineClassName="shell-window-line"
                onComplete={launchPendingExperience}
                onProgress={scrollOutputToBottom}
              />
            )}
          </div>
        )}

        {activeCollection && (
          <div key={surfaceKey} className="shell-window-panel">
            <TypedLineList
              key={surfaceKey}
              lines={collectionLines}
              className="shell-window-lines"
              lineClassName="shell-window-line"
              onProgress={scrollOutputToBottom}
            />
          </div>
        )}
      </div>

      <form className="shell-window-inputbar" onSubmit={handleSubmit}>
        <label className="shell-window-prompt" htmlFor="shell-terminal-input">
          {PROMPT}
        </label>
        <input
          id="shell-terminal-input"
          ref={inputRef}
          value={command}
          onChange={(event) => setCommand(event.target.value)}
          className="shell-window-input"
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          enterKeyHint="go"
          spellCheck="false"
          aria-label="Shell command"
          placeholder="Type a command, then Enter"
        />
      </form>
    </div>
  )
}

export default ShellTerminalWindow
