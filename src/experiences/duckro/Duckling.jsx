import { useEffect, useState } from 'react'
import FacingDuck from './FacingDuck'

const SPILLS = [[-8, -14], [6, 12], [-4, -10], [8, 15], [-7, -12]]

export default function Duckling({ duck, collected, enabled, onCollect, index }) {
  const [hidden, setHidden] = useState(collected)
  useEffect(() => {
    if (!collected) return undefined
    const timer = window.setTimeout(() => setHidden(true), window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 260)
    return () => window.clearTimeout(timer)
  }, [collected])
  if (hidden) return null
  const [drift, turn] = SPILLS[index]
  return (
    <button
      type="button"
      className={`duckro-collectible ${collected ? 'is-collected' : ''}`}
      data-duck-id={duck.id}
      disabled={!enabled || collected}
      onClick={(event) => {
        delete event.currentTarget.dataset.spilling
        onCollect(duck.id)
      }}
      onAnimationEnd={(event) => {
        if (event.animationName === 'duckroSpill') delete event.currentTarget.dataset.spilling
      }}
      aria-label={`Recruit duckling ${duck.name}`}
      title={`${duck.name} // definitely not working`}
      style={{ '--duck-index': index, '--spill-x': `${drift}px`, '--spill-turn': `${turn}deg` }}
    >
      <span className="duckro-collectible-art">
        <span className="duckro-collectible-sprite"><span className="duckro-collectible-pose"><FacingDuck tiny /></span></span>
        <span className="duckro-collectible-name">{duck.name}</span>
      </span>
    </button>
  )
}
