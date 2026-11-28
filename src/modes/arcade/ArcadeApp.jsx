import { memo, useCallback, useEffect, useReducer, useRef, useState } from 'react'
import './arcade.css'
import websiteContent from '../../data/websiteContent'
import SnakeGame from './SnakeGame'
import ProjectLinks from '../../components/ProjectLinks'
import ArcadeSecrets from './ArcadeSecrets'
import { ARCADE_SECRETS, MOBILE_SNAKE_CODE, advanceSnakeCode, arcadeSecretsReducer, createArcadeSecrets } from './arcadeSecretState'
import DuckSprite from '../../experiences/duckro/DuckSprite'
import { KONAMI_SEQUENCE } from '../../shared/desktopInput'
import useWebsiteContentRevision from '../../shared/useWebsiteContentRevision'

// Discoveries survive mode switching, not reloads. Never write to game saves.
let arcadeSession = createArcadeSecrets()

const thumbMaps = {
  runner: [
    '........',
    '..11..2.',
    '.111122.',
    '..11.22.',
    '..11..2.',
    '.2..2...',
    '2....2..',
    '........'
  ],
  island: [
    '........',
    '...33...',
    '..3333..',
    '.331133.',
    '.333333.',
    '...22...',
    '..2222..',
    '........'
  ],
  car: [
    '........',
    '..2222..',
    '.211112.',
    '21111112',
    '.2.11.2.',
    '...22...',
    '........',
    '........'
  ],
  garden: [
    '........',
    '..3..3..',
    '.333333.',
    '...11...',
    '..3113..',
    '..3113..',
    '..3..3..',
    '........'
  ],
  motor: [
    '........',
    '..2222..',
    '.211112.',
    '.211112.',
    '.211112.',
    '..2332..',
    '...22...',
    '........'
  ]
}

const SNAKE_DIRECTIONS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 }
}

function PixelThumb({ name, animateClass, imagePath, title }) {
  const map = thumbMaps[name] || thumbMaps.runner
  const [failedImagePath, setFailedImagePath] = useState('')

  if (imagePath && failedImagePath !== imagePath) {
    return (
      <div className={`pixel-thumb ${animateClass} is-image`.trim()}>
        <img
          src={imagePath}
          alt={title}
          className="pixel-thumb-image"
          onError={() => setFailedImagePath(imagePath)}
        />
      </div>
    )
  }

  return (
      <div className={`pixel-thumb ${animateClass}`}>
      {map.map((row, r) =>
        row.split('').map((cell, c) => {
          let cls = 'thumb-px'
          if (cell === '1') cls += ' a'
          if (cell === '2') cls += ' b'
          if (cell === '3') cls += ' c'
          return <span key={`${r}-${c}`} className={cls} />
        })
      )}
    </div>
  )
}

function ArcadeApp({ modeOptions, onExit, setHotlineMsg, setIdleHotlineMsg }) {
  useWebsiteContentRevision()
  const arcadeContent = websiteContent.arcade
  const arcadeProjects = arcadeContent.projects
  const defaultZoneId = Object.keys(arcadeContent.zoneLabels)[0] ?? 'arcade'

  const [activeZone, setActiveZone] = useState(() => (
    defaultZoneId
  ))
  const [selectedId, setSelectedId] = useState(() => (
    arcadeProjects.find((project) => project.zone === defaultZoneId)?.id
      ?? arcadeProjects[0]?.id
      ?? ''
  ))
  const [zoneTransitioning, setZoneTransitioning] = useState(false)
  const [detailTransitioning, setDetailTransitioning] = useState(false)
  const [showProjectDetails, setShowProjectDetails] = useState(false)
  const [showSnake, setShowSnake] = useState(() => modeOptions?.experience === 'konami')
  const [snakeGameOver, setSnakeGameOver] = useState(false)
  const [secrets, dispatchSecret] = useReducer(arcadeSecretsReducer, arcadeSession, createArcadeSecrets)
  const duckOperatorFound = secrets.unlocked.includes('coin-return')

  const zoneProjects = arcadeProjects.filter((project) => project.zone === activeZone)

  const selectedProject = zoneProjects.find((project) => project.id === selectedId) || zoneProjects[0]
  const selectedProjectIndex = zoneProjects.findIndex((project) => project.id === selectedProject?.id)
  const [msgCursor, setMsgCursor] = useState(0)
  const lastHotlineAtRef = useRef(0)
  const idlePauseUntilRef = useRef(0)
  const detailTimerRef = useRef(null)
  const snakeGameRef = useRef(null)
  const konamiRef = useRef([])
  const deckCodeRef = useRef({ progress: 0, at: 0 })

  const pushHotline = useCallback((msg, minGapMs = 200) => {
    if (!msg || !setHotlineMsg) return
    const now = Date.now()
    if (now - lastHotlineAtRef.current < minGapMs) return
    lastHotlineAtRef.current = now
    setHotlineMsg(msg)
  }, [setHotlineMsg])

  const pauseIdleChatter = useCallback((ms = 2200) => {
    idlePauseUntilRef.current = Date.now() + ms
  }, [])

  const triggerDetailTransition = useCallback(() => {
    window.clearTimeout(detailTimerRef.current)
    setDetailTransitioning(true)
    detailTimerRef.current = window.setTimeout(() => {
      setDetailTransitioning(false)
    }, 260)
  }, [])

  useEffect(() => { arcadeSession = { ...secrets, latest: null } }, [secrets])

  useEffect(() => {
    if (showSnake) dispatchSecret({ type: 'konami' })
    else if (selectedProject) dispatchSecret({ type: 'visit', id: selectedProject.id, catalog: arcadeProjects.map(project => project.id) })
  }, [arcadeProjects, selectedProject, showSnake])

  useEffect(() => {
    if (!secrets.latest) return undefined
    const id = secrets.latest
    if (!showSnake) {
      pauseIdleChatter(4500)
      setHotlineMsg?.(ARCADE_SECRETS[id].message, { lockMs: 4500 })
    }
    const timer = window.setTimeout(() => dispatchSecret({ type: 'clear', id }), 3200)
    return () => window.clearTimeout(timer)
  }, [pauseIdleChatter, secrets.latest, setHotlineMsg, showSnake])

  useEffect(() => {
    pushHotline(arcadeContent.startupMessage, 0)
  }, [arcadeContent.startupMessage, pushHotline])

  useEffect(() => {
    if (!showSnake) return
    pushHotline('Secret sequence verified. Snake protocol is live.', 0)
  }, [pushHotline, showSnake])

  useEffect(() => {
    if (showSnake) return undefined

    const handleKonamiInput = (event) => {
      if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable="true"]')) {
        return
      }

      konamiRef.current.push(event.key.toUpperCase())
      konamiRef.current.splice(0, konamiRef.current.length - KONAMI_SEQUENCE.length)

      if (!KONAMI_SEQUENCE.every((key, index) => konamiRef.current[index] === key)) return

      konamiRef.current = []
      pauseIdleChatter(3200)
      setSnakeGameOver(false)
      setShowSnake(true)
      setHotlineMsg?.('Konami verified. Secret cabinet unlocked.')
    }

    window.addEventListener('keydown', handleKonamiInput)
    return () => window.removeEventListener('keydown', handleKonamiInput)
  }, [pauseIdleChatter, setHotlineMsg, showSnake])

  useEffect(() => {
    document.body.classList.add('mode-arcade-active')
    return () => {
      document.body.classList.remove('mode-arcade-active')
    }
  }, [])

  useEffect(() => {
    if (showSnake || !selectedProject) return
    const lines = selectedProject.hotline?.length
      ? selectedProject.hotline
      : [`Opened ${selectedProject.title}.`]
    const msg = lines[msgCursor % lines.length] || lines[0]
    pushHotline(msg)
  }, [msgCursor, pushHotline, selectedProject, showSnake])

  useEffect(() => {
    if (showSnake) return undefined
    const pool = arcadeContent.zoneChatter[activeZone] || []
    if (!pool.length) return
    let index = 0
    const id = window.setInterval(() => {
      if (document.hidden || Date.now() < idlePauseUntilRef.current) return
      const publishIdle = setIdleHotlineMsg ?? ((message) => setHotlineMsg?.(message, { idle: true }))
      publishIdle(pool[index % pool.length])
      index += 1
    }, 12000)
    return () => window.clearInterval(id)
  }, [activeZone, arcadeContent.zoneChatter, setHotlineMsg, setIdleHotlineMsg, showSnake])

  useEffect(() => {
    if (!zoneTransitioning) return
    const id = window.setTimeout(() => setZoneTransitioning(false), 320)
    return () => window.clearTimeout(id)
  }, [zoneTransitioning])

  useEffect(() => () => {
    window.clearTimeout(detailTimerRef.current)
  }, [])

  const switchZone = (zoneId) => {
    if (activeZone === zoneId) return
    const nextZoneProjects = arcadeProjects.filter((project) => project.zone === zoneId)
    const nextSelectedId = nextZoneProjects[0]?.id ?? ''

    pauseIdleChatter(3200)
    setZoneTransitioning(true)
    if (nextSelectedId && nextSelectedId !== selectedId) {
      triggerDetailTransition()
    }
    setActiveZone(zoneId)
    setShowProjectDetails(false)
    setSelectedId(nextSelectedId)
    setMsgCursor(0)
    pushHotline(
      arcadeContent.zoneSwitchMessages[zoneId] ?? arcadeContent.zoneSwitchMessages.arcade,
      0
    )
  }

  const selectProjectByIndex = (index, msg) => {
    if (!zoneProjects.length) return
    const safeIndex = (index + zoneProjects.length) % zoneProjects.length
    const project = zoneProjects[safeIndex]
    pauseIdleChatter()
    if (project.id !== selectedId) {
      triggerDetailTransition()
    }
    setSelectedId(project.id)
    setMsgCursor((prev) => prev + 1)
    if (msg) pushHotline(msg, 0)
  }

  const replaySelectedProjectInfo = () => {
    if (!selectedProject) return
    pauseIdleChatter()
    setMsgCursor((prev) => prev + 1)
  }

  const controlButtonInput = (action) => {
    if (window.matchMedia('(max-width: 1024px), (pointer: coarse)').matches) {
      const button = action === 'previous-project' ? 'A' : action === 'next-project' ? 'B' : ''
      const now = Date.now()
      const progress = advanceSnakeCode(now - deckCodeRef.current.at < 6000 ? deckCodeRef.current.progress : 0, button)
      deckCodeRef.current = { progress, at: now }
      if (progress === MOBILE_SNAKE_CODE.length) {
        deckCodeRef.current.progress = 0
        pauseIdleChatter(3200)
        setSnakeGameOver(false)
        setShowSnake(true)
        return
      }
    }

    if (action === 'previous-project') {
      selectProjectByIndex(selectedProjectIndex - 1, arcadeContent.controlMessages.previous)
      return
    }

    if (action === 'next-project') {
      selectProjectByIndex(selectedProjectIndex + 1, arcadeContent.controlMessages.next)
      return
    }

    if (action === 'switch-zone') {
      switchZone(activeZone === 'arcade' ? 'xr' : 'arcade')
      return
    }

    if (action === 'replay-project-info') {
      replaySelectedProjectInfo()
      return
    }

    if (action === 'random-project') {
      selectProjectByIndex(
        Math.floor(Math.random() * zoneProjects.length),
        arcadeContent.controlMessages.random
      )
      return
    }

    if (action === 'exit-arcade-mode') {
      pauseIdleChatter(3200)
      setHotlineMsg?.(arcadeContent.controlMessages.exit)
      onExit?.()
    }
  }

  const returnToArcade = () => {
    setSnakeGameOver(false)
    setShowSnake(false)
    setHotlineMsg?.('Secret Snake run archived. Arcade menu restored.')
  }

  const moveSnake = (direction) => {
    snakeGameRef.current?.setDirection(direction)
  }

  const moveSnakeWithPointer = (event, direction) => {
    event.preventDefault()
    moveSnake(direction)
  }

  if (showSnake) {
    return (
      <div className="arcade-shell">
        <div className="arcade-cabinet is-secret-unlocked">
          <header className="arcade-marquee">
            <div className="arcade-kicker">KONAMI ENTERTAINMENT SYSTEM</div>
            <div className="arcade-title">SECRET ARCADE</div>
            <button
              type="button"
              className="arcade-exit-btn"
              onClick={() => {
                setHotlineMsg?.('Leaving the secret cabinet. Returning to desktop.')
                onExit?.()
              }}
            >
              EXIT
            </button>
          </header>
          <div className="arcade-screen-frame">
            <div className="arcade-screen-corners"><span /><span /><span /><span /></div>
            <div className="arcade-screen snake-arcade-screen">
              <SnakeGame
                ref={snakeGameRef}
                setHotlineMsg={setHotlineMsg}
                onGameOverChange={setSnakeGameOver}
              />
            </div>
          </div>
          <div className="arcade-control-deck snake-control-deck">
            <div className="snake-deck-status">
              <strong>{snakeGameOver ? 'RUN TERMINATED' : 'DIRECTIONAL CONTROL'}{duckOperatorFound && <span className="arcade-snake-observer" aria-hidden="true"><DuckSprite tiny crowned={secrets.unlocked.length === Object.keys(ARCADE_SECRETS).length} /></span>}</strong>
              <span>{snakeGameOver ? 'SELECT A CABINET ACTION' : 'ARROW KEYS OR CONTROL DECK'}</span>
            </div>
            {snakeGameOver ? (
              <div className="snake-deck-actions">
                <button
                  type="button"
                  onClick={() => snakeGameRef.current?.restart()}
                >
                  RETRY
                </button>
                <button type="button" onClick={returnToArcade}>ARCADE MENU</button>
              </div>
            ) : (
              <div className="snake-deck-dpad" aria-label="Snake touch controls">
                <button
                  type="button"
                  className="snake-deck-up"
                  aria-label="Move up"
                  onPointerDown={(event) => moveSnakeWithPointer(event, SNAKE_DIRECTIONS.up)}
                  onClick={() => moveSnake(SNAKE_DIRECTIONS.up)}
                >
                  UP
                </button>
                <button
                  type="button"
                  className="snake-deck-left"
                  aria-label="Move left"
                  onPointerDown={(event) => moveSnakeWithPointer(event, SNAKE_DIRECTIONS.left)}
                  onClick={() => moveSnake(SNAKE_DIRECTIONS.left)}
                >
                  LEFT
                </button>
                <button
                  type="button"
                  className="snake-deck-down"
                  aria-label="Move down"
                  onPointerDown={(event) => moveSnakeWithPointer(event, SNAKE_DIRECTIONS.down)}
                  onClick={() => moveSnake(SNAKE_DIRECTIONS.down)}
                >
                  DOWN
                </button>
                <button
                  type="button"
                  className="snake-deck-right"
                  aria-label="Move right"
                  onPointerDown={(event) => moveSnakeWithPointer(event, SNAKE_DIRECTIONS.right)}
                  onClick={() => moveSnake(SNAKE_DIRECTIONS.right)}
                >
                  RIGHT
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="arcade-shell">
      <div className={`arcade-cabinet ${secrets.latest === 'coin-return' ? 'has-coin-surprise' : ''}`.trim()}>
        <header className="arcade-marquee">
          <div className="arcade-kicker">{arcadeContent.marqueeKicker}</div>
          <div className="arcade-title">{arcadeContent.title}</div>
          <button
            type="button"
            className="arcade-exit-btn"
            onClick={() => {
              pauseIdleChatter(3200)
              setHotlineMsg?.(arcadeContent.controlMessages.exit)
              onExit?.()
            }}
          >
            EXIT
          </button>
          <section className="marquee-zone-switch-row">
            <button
              type="button"
              className={`zone-btn marquee-zone-btn ${activeZone === 'arcade' ? 'active' : ''}`}
              onClick={() => {
                switchZone('arcade')
              }}
            >
              {arcadeContent.zoneLabels.arcade}
            </button>
            <button
              type="button"
              className={`zone-btn marquee-zone-btn ${activeZone === 'xr' ? 'active' : ''}`}
              onClick={() => {
                switchZone('xr')
              }}
            >
              {arcadeContent.zoneLabels.xr}
            </button>
          </section>
        </header>

        <div className="arcade-screen-frame">
          <div className="arcade-screen-corners">
            <span />
            <span />
            <span />
            <span />
          </div>
          <div className={`arcade-screen ${zoneTransitioning ? 'is-zone-switching' : ''}`}>
          <section className="zone-switch-row">
            <button
              type="button"
              className={`zone-btn ${activeZone === 'arcade' ? 'active' : ''}`}
              onClick={() => {
                switchZone('arcade')
              }}
            >
              {arcadeContent.zoneLabels.arcade}
            </button>
            <button
              type="button"
              className={`zone-btn ${activeZone === 'xr' ? 'active' : ''}`}
              onClick={() => {
                switchZone('xr')
              }}
            >
              {arcadeContent.zoneLabels.xr}
            </button>
          </section>

          <div className="retro-fx-strip" aria-hidden="true">
            <span className="fx-coin" />
            <span className="fx-block" />
            <span className={`fx-runner ${duckOperatorFound ? 'is-duck' : ''}`.trim()}>{duckOperatorFound && <DuckSprite tiny />}</span>
            <span className="fx-flag" />
          </div>

          <div className="arcade-view-tabs" aria-label="Cabinet view">
            <button type="button" className={`zone-btn ${!showProjectDetails ? 'active' : ''}`} aria-pressed={!showProjectDetails} onClick={() => setShowProjectDetails(false)}>TITLES</button>
            <button type="button" className={`zone-btn ${showProjectDetails ? 'active' : ''}`} aria-pressed={showProjectDetails} disabled={!selectedProject} onClick={() => setShowProjectDetails(true)}>DETAILS</button>
          </div>
          <div key={activeZone} className={`arcade-grid arcade-grid-animate ${zoneTransitioning ? 'zone-transition' : ''} ${showProjectDetails ? 'is-detail-view' : ''}`}>
            <section className="project-list-panel">
              <div className="panel-label">SELECT A TITLE</div>
              {zoneProjects.map((project) => (
                <button
                  key={project.id}
                  type="button"
                  className={`project-card ${selectedProject?.id === project.id ? 'active' : ''}`}
                  onClick={() => {
                    pauseIdleChatter()
                    if (project.id !== selectedId) {
                      triggerDetailTransition()
                    }
                    setSelectedId(project.id)
                    setShowProjectDetails(true)
                    setMsgCursor((prev) => prev + 1)
                  }}
                >
                  <PixelThumb
                    name={project.thumb}
                    animateClass={project.anim}
                    imagePath={project.imagePath}
                    title={project.title}
                  />
                  <div className="project-title">{project.title}</div>
                  <div className="project-meta">{project.type}</div>
                  <div className="project-engine">{project.engine}</div>
                </button>
              ))}
            </section>

            {selectedProject && (
              <section
                key={`${activeZone}-${selectedProject.id}`}
                className={`project-detail-panel project-detail-animate ${detailTransitioning ? 'detail-transition' : ''}`}
              >
                <div className="details-head">
                  <h3>{selectedProject.title}</h3>
                  <span>{selectedProject.type}</span>
                </div>

                <div className="project-platforms">
                  {selectedProject.platforms.map((platform) => (
                    <span key={platform}>{platform}</span>
                  ))}
                </div>

                <p className="details-objective">{selectedProject.objective}</p>
                <p className="details-narrative">{selectedProject.narrative}</p>
                <ProjectLinks project={selectedProject} />
                <div className="details-label">TECHNICAL FOCUS</div>
                <ul className="details-list">
                  {selectedProject.technical.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </section>
            )}
          </div>
          </div>
        </div>

        <div className="arcade-control-deck">
          <ArcadeSecrets progress={secrets} catalog={arcadeProjects} onFindDuck={() => dispatchSecret({ type: 'coin-return' })} onDismiss={(id) => dispatchSecret({ type: 'clear', id })} />

          <div className="deck-button-cluster">
            <button
              type="button"
              className="deck-btn b1"
              aria-label="previous-project"
              onClick={() => controlButtonInput('previous-project')}
            >
              <span className="deck-btn-label">A</span>
            </button>
            <button
              type="button"
              className="deck-btn b2"
              aria-label="next-project"
              onClick={() => controlButtonInput('next-project')}
            >
              <span className="deck-btn-label">B</span>
            </button>
            <button
              type="button"
              className="deck-btn b3"
              aria-label="switch-zone"
              onClick={() => controlButtonInput('switch-zone')}
            >
              <span className="deck-btn-label">X</span>
            </button>
            <button
              type="button"
              className="deck-btn b4"
              aria-label="replay-project-info"
              onClick={() => controlButtonInput('replay-project-info')}
            >
              <span className="deck-btn-label">Y</span>
            </button>
            <button
              type="button"
              className="deck-btn b5"
              aria-label="random-project"
              onClick={() => controlButtonInput('random-project')}
            >
              <span className="deck-btn-label">L1</span>
            </button>
            <button
              type="button"
              className="deck-btn b6"
              aria-label="exit-arcade-mode"
              onClick={() => controlButtonInput('exit-arcade-mode')}
            >
              <span className="deck-btn-label">R1</span>
            </button>
            <span className="arcade-snake-hint">SNAKE: {MOBILE_SNAKE_CODE.join(' ')}</span>
          </div>
        </div>
      </div>
    </div>
  )
}

export default memo(ArcadeApp)
