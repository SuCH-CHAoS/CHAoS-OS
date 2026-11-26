import { useId, useRef, useState } from 'react'
import DuckSprite from '../../experiences/duckro/DuckSprite'
import { ARCADE_SECRETS } from './arcadeSecretState'
import './arcadeSecrets.css'

const RECEIPTS = [
  'Refund denied. All credits are now pond credits.',
  'Support ticket closed by DuckRO. Qualifications: none.',
  'One operator found. He has eaten the maintenance manual.'
]

export default function ArcadeSecrets({ progress, catalog, onFindDuck, onDismiss }) {
  const [open, setOpen] = useState(false)
  const [checks, setChecks] = useState(0)
  const triggerRef = useRef(null)
  const panelId = useId()
  const found = progress.unlocked.includes('coin-return')
  const complete = progress.unlocked.length === Object.keys(ARCADE_SECRETS).length
  const checked = catalog.filter(project => progress.visited.includes(project.id)).length
  const close = () => { setOpen(false); triggerRef.current?.focus({ preventScroll: true }) }
  const handleEscape = (event) => {
    if (open && event.key === 'Escape') { event.stopPropagation(); close() }
  }

  return (
    <>
      <button ref={triggerRef} type="button" className="arcade-service-trigger" aria-label="Inspect cabinet joystick" aria-expanded={open} aria-controls={panelId} title="Loose joystick. Inspect cabinet." onClick={() => setOpen(value => !value)} onKeyDown={handleEscape}>
        <span className="deck-joystick-assembly" aria-hidden="true">
          <span className="joystick-shadow" />
          <span className="joystick-base" />
          <span className="joystick-shaft" />
          <span className="joystick-knob" />
          {found && <span className="arcade-joystick-duck"><DuckSprite crowned={complete} tiny /></span>}
        </span>
      </button>
      {open && (
        <section id={panelId} className="arcade-service-card" aria-label="Cabinet service record" onKeyDown={handleEscape}>
          <header><strong>CABINET SERVICE // 001</strong><button type="button" onClick={close}>CLOSE</button></header>
          <div className="arcade-return-tray" aria-hidden="true">
            {found ? <span key={checks} className="arcade-return-duck"><DuckSprite crowned={complete} tiny /></span> : <span className="arcade-return-coin" />}
          </div>
          <p role="status">{found ? RECEIPTS[checks % RECEIPTS.length] : 'Joystick calibration passed. Something is rattling in the coin return.'}</p>
          <button type="button" className="arcade-return-action" onClick={() => { onFindDuck(); setChecks(value => value + 1) }}>{found ? 'CHECK AGAIN' : 'CHECK COIN RETURN'}</button>
          <ul className="arcade-secret-stamps">
            {Object.entries(ARCADE_SECRETS).map(([id, secret]) => (
              <li key={id} className={progress.unlocked.includes(id) ? 'is-stamped' : ''}>
                <strong>{progress.unlocked.includes(id) ? `[OK] ${secret.title}` : '[--] UNSTAMPED'}</strong>
                <span>{progress.unlocked.includes(id) ? 'VERIFIED' : `${secret.hint}${id === 'tour' ? ` ${checked}/${catalog.length}` : ''}`}</span>
              </li>
            ))}
          </ul>
          <small>{complete ? 'SHIFT COMPLETE. THE DUCK HAS YOUR PAYCHECK.' : 'Stamps last until this page is reloaded.'}</small>
        </section>
      )}
      {!open && progress.latest && (
        <div className="arcade-discovery-note" role="status">
          <span>SECRET STAMPED<br /><strong>{ARCADE_SECRETS[progress.latest].title}</strong></span>
          <button type="button" onClick={() => onDismiss(progress.latest)} aria-label="Dismiss arcade discovery">CLOSE</button>
        </div>
      )}
    </>
  )
}
