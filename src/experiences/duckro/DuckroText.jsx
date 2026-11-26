import { useEffect, useRef, useState } from 'react'

export default function DuckroText({ text, as = 'p', className = '' }) {
  const Tag = as
  const [initialText] = useState(text)
  const hostRef = useRef(null)
  const textRef = useRef(null)

  useEffect(() => {
    const host = hostRef.current
    const element = textRef.current
    if (element.textContent === text) return undefined
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      element.textContent = text
      element.style.opacity = '1'
      return undefined
    }
    let cancelled = false
    let fadeIn
    let resize
    const oldHeight = host.getBoundingClientRect().height
    const fadeOut = element.animate([{ opacity: getComputedStyle(element).opacity }, { opacity: 0 }], { duration: 90, easing: 'ease-out', fill: 'forwards' })
    fadeOut.finished.then(() => {
      if (cancelled) return
      element.textContent = text
      element.style.opacity = '0'
      fadeOut.cancel()
      const newHeight = host.getBoundingClientRect().height
      const reveal = () => {
        if (cancelled) return
        element.style.opacity = '1'
        fadeIn = element.animate([{ opacity: 0, translate: '0 2px' }, { opacity: 1, translate: '0 0' }], { duration: 160, easing: 'ease-out', fill: 'forwards' })
      }
      if (oldHeight !== newHeight) {
        resize = host.animate([{ height: `${oldHeight}px` }, { height: `${newHeight}px` }], { duration: 100, easing: 'ease-out' })
        resize.finished.then(reveal).catch(() => {})
      } else reveal()
    }).catch(() => {})
    return () => {
      cancelled = true
      element.style.opacity = getComputedStyle(element).opacity
      fadeOut.cancel()
      fadeIn?.cancel()
      resize?.cancel()
    }
  }, [text])

  return <Tag ref={hostRef} className={`duckro-text ${className}`.trim()}><span ref={textRef}>{initialText}</span></Tag>
}
