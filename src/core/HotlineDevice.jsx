import { useEffect, useRef, useState } from 'react'
import '../styles/hotline.css'
import phoneImg from '../assets/hotline/phone.png'

function ringPhone(element, previous) {
  previous?.cancel()
  const beats = [[0, 0, 0, 0], [-3, -2, -8, 0.12], [3, 0, 7, 0.27], [-2, -1, -5, 0.42], [2, 0, 4, 0.58], [-1, 0, -2, 0.76], [0, 0, 0, 1]]
  return element?.animate(beats.map(([x, y, angle, offset]) => ({
    transform: `translate(calc(var(--phone-ring-step) * ${x}), ${y}px) rotate(calc(var(--phone-ring-angle) * ${angle}))`,
    offset
  })), { duration: 460, easing: 'ease-out' })
}

function HotlineDevice({ message, desktop = false, onClick }) {
  const phoneRef = useRef(null)
  const ringRef = useRef(null)
  const [displayedMessage, setDisplayedMessage] = useState(message)

  // Latest action wins immediately; only an empty message waits for its exit.
  if (message && message !== displayedMessage) setDisplayedMessage(message)

  useEffect(() => {
    if (message) ringRef.current = ringPhone(phoneRef.current, ringRef.current)
    return () => ringRef.current?.cancel()
  }, [message])

  useEffect(() => {
    if (message || !displayedMessage) return
    const timer = window.setTimeout(() => setDisplayedMessage(null), 210)
    return () => window.clearTimeout(timer)
  }, [message, displayedMessage])

  return (
    <div className={`hotline-container ${desktop ? 'is-desktop-hotline' : ''}`}>
      {displayedMessage && (
        <div
          className={`hotline-bubble ${message ? '' : 'is-leaving'}`}
          key={displayedMessage}
          role="status"
          aria-live="polite"
          aria-atomic="true"
          tabIndex={0}
          onAnimationEnd={event => {
            if (event.target === event.currentTarget && event.animationName === 'hotlineMessageOut' && !message) setDisplayedMessage(null)
          }}
        >
          <span className="hotline-message">{displayedMessage}</span>
        </div>
      )}

      <button
        type="button"
        className="hotline-phone-button"
        onClick={() => {
          ringRef.current = ringPhone(phoneRef.current, ringRef.current)
          onClick?.()
        }}
        aria-label="Interact with phone"
      >
        <span className="hotline-phone-motion" ref={phoneRef}>
          <img
            src={phoneImg}
            alt=""
            className="hotline-phone"
            draggable={false}
          />
        </span>
      </button>
    </div>
  )
}

export default HotlineDevice
