import { useEffect, useSyncExternalStore } from 'react'

const QUERY = '(max-width: 1024px)'
const subscribe = (notify) => {
  const query = window.matchMedia(QUERY)
  query.addEventListener('change', notify)
  return () => query.removeEventListener('change', notify)
}
const getSnapshot = () => window.matchMedia(QUERY).matches

export function useCompactDesktop() {
  return useSyncExternalStore(subscribe, getSnapshot, () => false)
}

// Safari changes the visual viewport, while Android can resize the layout viewport.
// Update CSS once per frame without re-rendering windows or their typing sequences.
export default function useDesktopViewport() {
  useEffect(() => {
    const root = document.documentElement
    const viewport = window.visualViewport
    let frame = 0
    let unfocusedHeight = window.innerHeight
    const properties = ['--desktop-viewport-height', '--desktop-viewport-top', '--desktop-viewport-bottom']
    const update = () => {
      frame = 0
      if (viewport && Math.abs(viewport.scale - 1) > 0.05) return
      const height = viewport?.height ?? window.innerHeight
      const top = viewport?.offsetTop ?? 0
      const focused = document.activeElement?.matches('input, textarea, [contenteditable="true"]')
      if (!focused) unfocusedHeight = window.innerHeight
      const keyboard = focused && Math.max(window.innerHeight - height, unfocusedHeight - height) > 100
      root.style.setProperty(properties[0], `${height}px`)
      root.style.setProperty(properties[1], `${top}px`)
      root.style.setProperty(properties[2], `${Math.max(0, window.innerHeight - height - top)}px`)
      root.classList.toggle('desktop-keyboard-open', Boolean(keyboard))
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('resize', schedule)
    viewport?.addEventListener('resize', schedule)
    viewport?.addEventListener('scroll', schedule)
    document.addEventListener('focusin', schedule)
    document.addEventListener('focusout', schedule)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', schedule)
      viewport?.removeEventListener('resize', schedule)
      viewport?.removeEventListener('scroll', schedule)
      document.removeEventListener('focusin', schedule)
      document.removeEventListener('focusout', schedule)
      properties.forEach((property) => root.style.removeProperty(property))
      root.classList.remove('desktop-keyboard-open')
    }
  }, [])
}
