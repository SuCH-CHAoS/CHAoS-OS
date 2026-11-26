import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import './billCipher.css'

const ZODIAC_SYMBOLS = [
  { id: 'pine', label: 'PINE', angle: 0, path: 'M12 2 5 10h4l-5 7h6v5h4v-5h6l-5-7h4Z' },
  { id: 'star', label: 'STAR', angle: 36, path: 'm12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z' },
  { id: 'glasses', label: 'LENS', angle: 72, path: 'M2 10h8v7H2Zm12 0h8v7h-8ZM10 12h4M2 10V7m20 3V7' },
  { id: 'ice', label: 'ICE', angle: 108, path: 'm12 2 8 5v10l-8 5-8-5V7Zm0 10 8-5m-8 5L4 7m8 5v10' },
  { id: 'hand', label: 'HAND', angle: 144, path: 'M7 20 3 12l2-1 3 3V6h3V3h3v3h3v3h3v8l-4 5H9Z' },
  { id: 'question', label: 'WHY', angle: 180, path: 'M6 7a6 6 0 0 1 12 0c0 4-6 4-6 8m0 4v2' },
  { id: 'llama', label: 'LAMA', angle: 216, path: 'M5 21v-8h10V5l2-3 2 3h3v4h-3v12m-4-8v8M5 13l-3-3' },
  { id: 'stitch', label: 'STCH', angle: 252, path: 'm4 3 16 18M3 8l6-5m-2 9 6-5m-2 9 6-5m-2 9 6-5' },
  { id: 'moon', label: 'MOON', angle: 288, path: 'M18 3a9 9 0 1 0 3 15A10 10 0 0 1 18 3Z' },
  { id: 'bag', label: 'BAG', angle: 324, path: 'M5 8h14l2 14H3Zm3 0V5a4 4 0 0 1 8 0v3' }
]

const ZODIAC_SEQUENCE = ['pine', 'hand', 'question']
const ENTRY_MS = 760
const EXIT_MS = 480
const COMPLETION_MS = 6500

export function BillCipherWallpaper() {
  return (
    <div className="bill-wallpaper" aria-hidden="true">
      <div className="bill-wallpaper-copy">
        <p className="bill-coded-fragment bill-coded-fragment-one">UHDOLWB LV QHJRWLDWDEOH</p>
        <p className="bill-coded-fragment bill-coded-fragment-two">ELOO LV ZDWFKLQJ</p>
        <p className="bill-coded-fragment bill-coded-fragment-three">QHYHU PLQG WKH VWDWV</p>
        <span className="bill-anomaly bill-anomaly-one">ALL EYES OPEN</span>
        <span className="bill-anomaly bill-anomaly-two">MAKE A DEAL</span>
        <span className="bill-anomaly bill-anomaly-three">ONE MORE TURN</span>
      </div>
    </div>
  )
}

function BillCipherTakeover({ dockHost, onRestore, setHotlineMsg }) {
  const [progress, setProgress] = useState(0)
  const [puzzlePhase, setPuzzlePhase] = useState('entering')
  const [restoring, setRestoring] = useState(false)
  const panelRef = useRef(null)
  const restoreRef = useRef(null)
  const completionRef = useRef(null)
  const puzzleVisible = puzzlePhase !== 'closed'

  useEffect(() => {
    if (restoring || !dockHost) return undefined

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let timer

    if (puzzlePhase === 'entering') {
      timer = window.setTimeout(() => {
        setPuzzlePhase('active')
        setHotlineMsg?.('WEIRDMAGEDDON PROTOCOL ACTIVE. REALITY IS NOW NEGOTIABLE.', { lockMs: 6200 })
      }, reducedMotion ? 0 : ENTRY_MS)
    } else if (puzzlePhase === 'solved') {
      completionRef.current?.focus({ preventScroll: true })
      timer = window.setTimeout(() => setPuzzlePhase('exiting'), COMPLETION_MS)
    } else if (puzzlePhase === 'exiting') {
      timer = window.setTimeout(() => {
        if (panelRef.current?.contains(document.activeElement)) {
          restoreRef.current?.focus({ preventScroll: true })
        }
        setPuzzlePhase('closed')
      }, reducedMotion ? 0 : EXIT_MS)
    }

    return () => window.clearTimeout(timer)
  }, [dockHost, puzzlePhase, restoring, setHotlineMsg])

  useEffect(() => {
    if (!restoring) return undefined

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const timer = window.setTimeout(onRestore, reducedMotion ? 0 : EXIT_MS)
    return () => window.clearTimeout(timer)
  }, [onRestore, restoring])

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setRestoring(true)
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  const inspectSymbol = (symbolId) => {
    if (puzzlePhase !== 'active' || restoring) return

    const expectedSymbol = ZODIAC_SEQUENCE[progress]
    if (symbolId !== expectedSymbol) {
      const restartProgress = symbolId === ZODIAC_SEQUENCE[0] ? 1 : 0
      setProgress(restartProgress)
      setHotlineMsg?.('THE WHEEL REJECTS THAT ALIGNMENT.', { lockMs: 3600 })
      return
    }

    const nextProgress = progress + 1
    if (nextProgress === ZODIAC_SEQUENCE.length) {
      setProgress(nextProgress)
      setPuzzlePhase('solved')
      setHotlineMsg?.('AXOLOTL CHANNEL ACKNOWLEDGED. THE WHEEL LETS GO. BILL DOES NOT.', { lockMs: COMPLETION_MS })
      return
    }

    setProgress(nextProgress)
    setHotlineMsg?.(`ZODIAC ALIGNMENT ${nextProgress}/${ZODIAC_SEQUENCE.length}.`, { lockMs: 2800 })
  }

  return (
    <aside className={`bill-takeover ${restoring ? 'is-restoring' : ''}`.trim()} aria-label="Weirdmageddon takeover">
      <div className="bill-takeover-static" aria-hidden="true" />
      {dockHost && createPortal(
        <div className={`bill-puzzle-dock ${restoring ? 'is-restoring' : ''}`.trim()}>
          {puzzleVisible && (
            <section ref={panelRef} className={`bill-puzzle-panel is-${puzzlePhase}`} aria-label="A strange ten-symbol wheel">
              <header className="bill-puzzle-header">
                <div className="bill-triangle-presence" aria-hidden="true">
                  <span className="bill-triangle-eye" />
                </div>
                <div>
                  <h2>THE ZODIAC</h2>
                  <p>{puzzlePhase === 'solved' ? 'AXOLOTL // CHANNEL OPEN' : 'THE WHEEL HAS TEN ANSWERS'}</p>
                </div>
                <button
                  type="button"
                  className="bill-puzzle-close"
                  aria-label="Close zodiac puzzle and keep Weirdmageddon active"
                  disabled={puzzlePhase === 'exiting' || restoring}
                  onClick={() => setPuzzlePhase('exiting')}
                >X</button>
              </header>
              <div className="bill-zodiac">
                <div className="bill-zodiac-wheel">
                  {ZODIAC_SYMBOLS.map((symbol) => (
                    <button
                      key={symbol.id}
                      type="button"
                      className={`bill-zodiac-symbol ${ZODIAC_SEQUENCE.slice(0, progress).includes(symbol.id) ? 'is-marked' : ''}`.trim()}
                      style={{ '--bill-angle': `${symbol.angle}deg` }}
                      onClick={() => inspectSymbol(symbol.id)}
                      aria-label={`Inspect zodiac symbol: ${symbol.label}`}
                      aria-pressed={ZODIAC_SEQUENCE.slice(0, progress).includes(symbol.id)}
                      disabled={puzzlePhase !== 'active' || restoring}
                    >
                      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={symbol.path} /></svg>
                      <span>{symbol.label}</span>
                    </button>
                  ))}
                  <span className="bill-zodiac-eye" aria-hidden="true" />
                </div>
                <p className="bill-zodiac-progress" role="status">{progress} / {ZODIAC_SEQUENCE.length} ALIGNED</p>
                {(puzzlePhase === 'solved' || (puzzlePhase === 'exiting' && progress === ZODIAC_SEQUENCE.length)) && (
                  <div ref={completionRef} className="bill-completion-card" role="status" tabIndex={-1}>
                    <strong>A ROUND TO YOU.</strong>
                    <p>Remember! Reality’s an illusion, the universe is a hologram, buy gold, byeeeeeeeeeeeee!</p>
                    <span>THE WHEEL CLOSES. WEIRDMAGEDDON STAYS.</span>
                  </div>
                )}
              </div>
            </section>
          )}
          <div className="bill-session-controls">
            <span>{puzzleVisible ? 'REALITY IS NEGOTIABLE' : 'WEIRDMAGEDDON PERSISTS'}</span>
            <button ref={restoreRef} type="button" className="bill-restore-control" disabled={restoring} onClick={() => setRestoring(true)}>
              RESTORE REALITY
            </button>
          </div>
        </div>,
        dockHost
      )}
    </aside>
  )
}

export default BillCipherTakeover
