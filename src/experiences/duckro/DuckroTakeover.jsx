import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Window, { WINDOW_CLOSE_REQUEST_EVENT } from '../../core/Window'
import DuckSprite from './DuckSprite'
import FacingDuck from './FacingDuck'
import Duckling from './Duckling'
import DuckroText from './DuckroText'
import useDuckMotion from './useDuckMotion'
import useDuckPlacement from './useDuckPlacement'
import { createDuckroState, duckroReducer, DUCKLINGS, DUCK_COURSES } from './duckroState'
import './duckro.css'

const EXIT_MS = 1500
const WINDOW_ID = 'duckro-controls'

export default function DuckroTakeover({ activeMode, onComplete, setHotlineMsg, savedProgress, onProgress }) {
  const [state, dispatch] = useReducer(duckroReducer, savedProgress, createDuckroState)
  const [minimized, setMinimized] = useState(false)
  const [panelClosed, setPanelClosed] = useState(false)
  const [taskbarHost, setTaskbarHost] = useState(null)
  const [panelPosition] = useState(() => ({ left: 18, top: Math.max(48, window.innerHeight - 540) }))
  const [following, setFollowing] = useState(false)
  const actorRef = useRef(null)
  const previousFocusRef = useRef(document.activeElement)
  const worldRef = useRef(null)
  const reopenRef = useRef(false)
  const active = state.phase === 'active'
  const dining = state.phase === 'eating' || state.phase === 'eaten'
  const allFound = state.recruits.length === DUCKLINGS.length
  const touchControls = window.matchMedia('(pointer: coarse), (prefers-reduced-motion: reduce)').matches
  const { waddleTo, didDragRef } = useDuckMotion(actorRef, active || dining, active && following, () => {
    setFollowing(false)
    dispatch({ type: 'drag' })
  })
  useDuckPlacement(worldRef, active, activeMode, state.recruits)

  useEffect(() => { onProgress?.(state) }, [onProgress, state])

  useEffect(() => {
    const restore = () => {
      if (state.phase === 'leaving') reopenRef.current = true
      else setMinimized(false)
    }
    window.addEventListener('chaos-duckro-open', restore)
    return () => window.removeEventListener('chaos-duckro-open', restore)
  }, [state.phase])

  const requestExit = useCallback(() => {
    if (minimized || panelClosed || state.phase === 'leak' || state.phase === 'arrival') {
      if (state.phase === 'leak' || state.phase === 'arrival') setPanelClosed(true)
      dispatch({ type: 'leave' })
    } else {
      window.dispatchEvent(new CustomEvent(WINDOW_CLOSE_REQUEST_EVENT, { detail: { windowId: WINDOW_ID } }))
    }
  }, [minimized, panelClosed, state.phase])

  useEffect(() => {
    // Resolve after the commit: switching back from Arcade remounts the desktop.
    const frame = window.requestAnimationFrame(() => setTaskbarHost(activeMode ? null : document.querySelector('.taskbar-tabs')))
    return () => window.cancelAnimationFrame(frame)
  }, [activeMode])

  useEffect(() => {
    if (state.phase !== 'leak' && state.phase !== 'arrival') return undefined
    const timer = window.setTimeout(() => {
      dispatch({ type: state.phase === 'leak' ? 'arrive' : 'ready' })
    }, state.phase === 'leak' ? 480 : 1100)
    return () => window.clearTimeout(timer)
  }, [state.phase])

  useEffect(() => {
    setHotlineMsg?.('There is a duck in the system. I did not authorize this.', { lockMs: 5200 })
  }, [setHotlineMsg])

  useEffect(() => {
    if (!state.riot) return undefined
    const timer = window.setTimeout(() => dispatch({ type: 'settle' }), 2600)
    return () => window.clearTimeout(timer)
  }, [state.riot])

  useEffect(() => {
    if (state.phase !== 'eating') return undefined
    const course = DUCK_COURSES[state.bites]
    const target = [...document.querySelectorAll(course.selector)].find((element) => {
      const rect = element.getBoundingClientRect()
      return rect.width && rect.height && getComputedStyle(element).visibility !== 'hidden'
    })
    const rect = target?.getBoundingClientRect()
    if (state.bites === DUCK_COURSES.length - 1) {
      const narrowLandscape = window.innerHeight < 520 && window.innerWidth >= 540 && window.innerWidth < 660
      waddleTo(narrowLandscape ? window.innerWidth - 108 : 8, narrowLandscape ? 64 : window.innerHeight - 238)
    } else {
      waddleTo(rect ? rect.x + Math.min(rect.width * 0.6, 220) : window.innerWidth * 0.6, rect ? rect.y : window.innerHeight * 0.3)
    }
    const timer = window.setTimeout(() => dispatch({ type: 'bite' }), 1250)
    return () => window.clearTimeout(timer)
  }, [activeMode, state.bites, state.phase, waddleTo])

  useEffect(() => {
    if (state.phase === 'eating') {
      setHotlineMsg?.('He ran out of peas. He is eating the actual interface. I told you not to feed him.', { lockMs: 8500 })
    } else if (state.phase === 'eaten') {
      setHotlineMsg?.('Everything is inside the duck. Use SPIT IT OUT. Do not offer dessert.', { lockMs: 6000 })
    }
  }, [setHotlineMsg, state.phase])

  useEffect(() => {
    if (state.phase !== 'leaving') return undefined
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const timer = window.setTimeout(() => {
      setHotlineMsg?.('DuckRO has left the chat. Zero bytes harmed. Several peas missing.', { lockMs: 5500 })
      if (worldRef.current?.contains(document.activeElement)) {
        const target = previousFocusRef.current?.isConnected
          ? previousFocusRef.current
          : document.querySelector('.taskbar-label, .arcade-exit-btn')
        target?.focus({ preventScroll: true })
      }
      onComplete(reopenRef.current)
    }, reduced ? 400 : EXIT_MS)
    return () => window.clearTimeout(timer)
  }, [onComplete, setHotlineMsg, state.phase])

  useEffect(() => {
    const escape = (event) => {
      if (event.key !== 'Escape') return
      if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable="true"]')) return
      requestExit()
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [requestExit])

  useEffect(() => {
    const world = worldRef.current
    const previousFocus = previousFocusRef.current
    return () => {
      if (world?.contains(document.activeElement) && previousFocus?.isConnected) {
        previousFocus.focus({ preventScroll: true })
      }
    }
  }, [])

  const petDuck = () => {
    if (didDragRef.current) {
      didDragRef.current = false
      return
    }
    if (active) dispatch({ type: 'tap' })
    setMinimized(false)
  }

  const offerPea = () => {
    if (state.feedAttempts === 5) setFollowing(false)
    dispatch({ type: 'feed' })
    waddleTo(window.innerWidth * 0.4, window.innerHeight * 0.42)
  }

  return (
    <section ref={worldRef} className={`duckro-world is-${state.phase} ${state.riot ? 'is-rioting' : ''} ${state.promoted ? 'is-promoted' : ''}`.trim()} data-facing="right" data-bites={state.bites} aria-label="DuckRO pond takeover">
      <div className="duckro-void" aria-hidden="true" />
      <div className="duckro-flood" aria-hidden="true">
        <div className="duckro-waterline" />
        <span className="duckro-lily lily-one" /><span className="duckro-lily lily-two" />
      </div>
      <span className="duckro-watermark" aria-hidden="true">PROPERTY OF ONE DUCK<br />NO REFUNDS. ONLY PONDS.</span>

      {(state.phase === 'leak' || state.phase === 'arrival') && (
        <div className="duckro-arrival" role="status">
          <span>NEW HARDWARE FOUND</span>
          <DuckroText as="b" text={state.phase === 'leak' ? 'Unknown waterfowl device' : 'Installing duck... 101%'} />
          <div className="duckro-install"><i /></div>
          <small>No drivers. No permission. No problem.</small>
        </div>
      )}

      <button ref={actorRef} type="button" className="duckro-actor" data-facing="right" onClick={petDuck} disabled={!active && !dining} aria-label="Interact with DuckRO. You can also drag the duck." title="Pet the duck. Drag the duck. Question the duck's qualifications.">
        <span className="duckro-entourage" aria-hidden="true">{state.recruits.map((id, index) => <span key={id} style={{ '--duck-index': index }}><FacingDuck tiny /></span>)}</span>
        <span className="duckro-actor-art" aria-hidden="true">
          <FacingDuck crowned={state.promoted || state.peas === 3} />
        </span>
        {dining && state.bites > 0 && <span key={state.bites} className="duckro-crumbs" aria-hidden="true">{Array.from({ length: 6 }, (_, index) => <i key={index} style={{ '--crumb': index }} />)}</span>}
        <span className="duckro-nameplate">{state.promoted ? 'CHAIRMAN DUCKRO' : 'DuckRO'}</span>
        <span className="duckro-drag-label">NOT A SHORTCUT</span>
      </button>

      {DUCKLINGS.map((duck, index) => <Duckling key={duck.id} duck={duck} index={index} collected={state.recruits.includes(duck.id)} enabled={active} onCollect={(id) => dispatch({ type: 'collect', id })} />)}

      {state.riot && (
        <div className="duckro-parade" aria-hidden="true">
          <span className="duckro-parade-banner">QUACK DEPLOYMENT IN PROGRESS</span>
          {Array.from({ length: 6 }, (_, index) => <span className="duckro-parader" key={index} style={{ '--duck-index': index }}><DuckSprite tiny /></span>)}
        </div>
      )}

      {state.phase !== 'leak' && state.phase !== 'arrival' && (
        <Window
          title="C:\POND\DUCKRO.EXE"
          windowId={WINDOW_ID}
          windowClassName="duckro-desk"
          contentClassName="duckro-desk-content"
          defaultPosition={panelPosition}
          active
          minimized={minimized || panelClosed}
          onMinimize={() => setMinimized(true)}
          onRequestClose={() => dispatch({ type: 'leave' })}
          onClose={() => setPanelClosed(true)}
          preserveClosingState
        >
            <div className="duckro-speech" role="status"><b>DUCKRO SAYS</b><DuckroText text={state.message} /></div>
            <div className="duckro-payroll"><span>INTERNS {state.recruits.length} / 5</span><span>PEAS {state.peas} / 3</span><span>QUALIFICATIONS: NONE</span></div>
            {dining && (
              <div className="duckro-dinner">
                <DuckroText as="b" text={state.phase === 'eaten' ? 'WEBSITE: DIGESTED' : `COURSE ${state.bites + 1} / ${DUCK_COURSES.length}`} />
                <p>{state.phase === 'eaten' ? 'Zero bytes harmed. All your windows and data are still here, just behind a very full duck.' : 'The interface is only being hidden. You can stop this extremely questionable meal at any time.'}</p>
                <button type="button" className="duckro-restore" onClick={() => dispatch({ type: 'restore' })}>SPIT IT OUT</button>
              </div>
            )}
            {active && (
              <>
                <div className="duckro-actions">
                  <button type="button" onClick={offerPea}>OFFER PEA</button>
                  <button type="button" onClick={() => { dispatch({ type: 'parade' }); waddleTo(window.innerWidth * 0.55, window.innerHeight * 0.3) }}>CAUSE A SCENE</button>
                  <button type="button" aria-pressed={following} onClick={() => { setFollowing((value) => !value && !touchControls); waddleTo(window.innerWidth * (0.2 + Math.random() * 0.5), window.innerHeight * 0.3) }}>{touchControls ? 'TAKE A LAP' : following ? 'STOP FOLLOWING' : 'FOLLOW ME'}</button>
                </div>
                <DuckroText className="duckro-hint" text={allFound ? 'The interns have unionized. A promotion may be necessary.' : 'Five interns are hiding in the empty space. Click to recruit them.'} />
                {allFound && !state.promoted && <button type="button" className="duckro-promote" onClick={() => dispatch({ type: 'promote' })}>PROMOTE THE LEAST QUALIFIED DUCK</button>}
                {state.promoted && <button type="button" className="duckro-secret" onClick={() => dispatch({ type: 'receipt' })}>READ THE FINE PRINT</button>}
              </>
            )}
            {state.receipt && (
              <div className="duckro-receipt">
                <b>OFFICIAL POND PERMIT</b><span>Issued to: DuckRO</span><span>Position: Chairman of Absolutely Nothing</span><span>Employees: 5 // Budget: 3 peas</span><hr /><span>Actual job: emotional support for the loading spinner.</span><strong>APPROVED BY THE DUCK</strong>
              </div>
            )}
            {state.drags >= 3 && <div className="duckro-achievement">MALLARD HANDLING CERTIFICATE // UNLOCKED</div>}
            <footer><span>{state.phase === 'leaving' ? 'Removing unauthorized pond...' : 'THIS IS A COMPLETELY HARMLESS DUCK.'}</span><button type="button" onClick={requestExit} disabled={state.phase === 'leaving'}>EVICT</button></footer>
        </Window>
      )}
      {active && taskbarHost && createPortal(
        <button type="button" className={`taskbar-tab duckro-taskbar-tab ${!minimized ? 'active' : ''}`} onClick={() => setMinimized(false)} title="Restore DuckRO controls"><DuckSprite tiny />DuckRO</button>,
        taskbarHost
      )}
      {minimized && (activeMode === 'arcade' || dining) && state.phase !== 'leaving' && (
        <button type="button" className="duckro-recall" onClick={() => setMinimized(false)}><DuckSprite tiny />OPEN DUCKRO</button>
      )}
    </section>
  )
}
