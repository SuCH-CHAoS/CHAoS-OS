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

export function getViewportBounds({ visualViewport, innerHeight, layoutHeight }) {
  if (visualViewport && Math.abs(visualViewport.scale - 1) > 0.05) return null
  if (!(innerHeight > 0)) return null
  const visualHeight = visualViewport?.height
  const height = visualHeight > 0 ? Math.min(visualHeight, innerHeight) : innerHeight
  const top = Math.max(0, visualViewport?.offsetTop || 0)
  // Fixed elements use the layout viewport; browser chrome may shrink innerHeight
  // without shrinking that containing block (or updating 100dvh immediately).
  const bottom = Math.max(0, (layoutHeight || innerHeight) - height - top)
  return { height, top, bottom }
}

// Share one visible area across boot, Desktop and Arcade. Update CSS once per
// frame without re-rendering windows or restarting their typing sequences.
export default function useDesktopViewport() {
  useEffect(() => {
    const root = document.documentElement
    const viewport = window.visualViewport
    let frame = 0
    let unfocusedHeight = window.innerHeight
    const properties = ['--desktop-viewport-height', '--desktop-viewport-top', '--desktop-viewport-bottom']
    const update = () => {
      frame = 0
      const bounds = getViewportBounds({ visualViewport: viewport, innerHeight: window.innerHeight, layoutHeight: root.clientHeight })
      if (!bounds) return
      const { height, top, bottom } = bounds
      const focused = document.activeElement?.matches('input, textarea, [contenteditable="true"]')
      if (!focused) unfocusedHeight = window.innerHeight
      const keyboard = focused && Math.max(window.innerHeight - height, unfocusedHeight - height) > 100
      root.style.setProperty(properties[0], `${height}px`)
      root.style.setProperty(properties[1], `${top}px`)
      root.style.setProperty(properties[2], `${bottom}px`)
      root.classList.toggle('desktop-keyboard-open', Boolean(keyboard))
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('resize', schedule)
    window.addEventListener('pageshow', schedule)
    document.addEventListener('visibilitychange', schedule)
    viewport?.addEventListener('resize', schedule)
    viewport?.addEventListener('scroll', schedule)
    document.addEventListener('focusin', schedule)
    document.addEventListener('focusout', schedule)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', schedule)
      window.removeEventListener('pageshow', schedule)
      document.removeEventListener('visibilitychange', schedule)
      viewport?.removeEventListener('resize', schedule)
      viewport?.removeEventListener('scroll', schedule)
      document.removeEventListener('focusin', schedule)
      document.removeEventListener('focusout', schedule)
      properties.forEach((property) => root.style.removeProperty(property))
      root.classList.remove('desktop-keyboard-open')
    }
  }, [])
}
