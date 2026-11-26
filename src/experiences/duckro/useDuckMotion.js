import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import { clampDuckPosition } from './duckroState'
import { advanceDuckHeading, getDuckTrail } from './duckPlacement'

export default function useDuckMotion(actorRef, enabled, following, onDragged) {
  const shortLandscape = window.innerHeight < 520 && window.innerWidth >= 540
  const initialPosition = {
    x: shortLandscape && window.innerWidth < 660 ? window.innerWidth - 108 : 8,
    y: shortLandscape ? 64 : window.innerHeight - 238
  }
  const positionRef = useRef(initialPosition)
  const targetRef = useRef(initialPosition)
  const headingRef = useRef({ facing: 'right', anchorX: initialPosition.x })
  const frameRef = useRef(0)
  const lastFrameRef = useRef(0)
  const dragRef = useRef(null)
  const didDragRef = useRef(false)
  const onDraggedRef = useRef(onDragged)

  useEffect(() => { onDraggedRef.current = onDragged }, [onDragged])

  const paint = useCallback((position, moving = false) => {
    positionRef.current = position
    headingRef.current = moving
      ? advanceDuckHeading(headingRef.current, position.x)
      : { ...headingRef.current, anchorX: position.x }
    if (actorRef.current) {
      actorRef.current.style.transform = `translate3d(${Math.round(position.x)}px, ${Math.round(position.y)}px, 0)`
      if (actorRef.current.dataset.facing !== headingRef.current.facing) {
        actorRef.current.dataset.facing = headingRef.current.facing
        actorRef.current.closest('.duckro-world').dataset.facing = headingRef.current.facing
      }
      const trail = getDuckTrail(position.x, window.innerWidth)
      actorRef.current.dataset.trailSide = trail.side
      actorRef.current.style.setProperty('--duck-trail-step', `${trail.step}px`)
    }
  }, [actorRef])

  const stop = useCallback(() => {
    window.cancelAnimationFrame(frameRef.current)
    frameRef.current = 0
    lastFrameRef.current = 0
    actorRef.current?.classList.remove('is-waddling')
  }, [actorRef])

  // Position updates stay outside React; there is no frame loop while the duck is idle.
  const waddleTo = useCallback((x, y) => {
    if (!enabled || !actorRef.current || document.hidden) return
    const target = clampDuckPosition(x, y, window.innerWidth, window.innerHeight)
    const reference = frameRef.current ? targetRef.current : positionRef.current
    if (Math.hypot(target.x - reference.x, target.y - reference.y) < 3) return
    targetRef.current = target
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      paint(targetRef.current, true)
      return
    }
    if (frameRef.current) return
    actorRef.current.classList.add('is-waddling')

    const move = (now) => {
      const dt = lastFrameRef.current ? Math.min(now - lastFrameRef.current, 32) : 16
      lastFrameRef.current = now
      const position = positionRef.current
      const dx = targetRef.current.x - position.x
      const dy = targetRef.current.y - position.y
      if (Math.hypot(dx, dy) < 2) {
        paint(targetRef.current, true)
        stop()
        return
      }
      const fraction = 1 - Math.exp(-dt / 135)
      paint({ x: position.x + dx * fraction, y: position.y + dy * fraction }, true)
      frameRef.current = window.requestAnimationFrame(move)
    }
    frameRef.current = window.requestAnimationFrame(move)
  }, [actorRef, enabled, paint, stop])

  useLayoutEffect(() => {
    paint(clampDuckPosition(positionRef.current.x, positionRef.current.y, window.innerWidth, window.innerHeight))
  }, [paint])

  useEffect(() => {
    const actor = actorRef.current
    if (!actor) return undefined

    const resize = () => {
      stop()
      paint(clampDuckPosition(positionRef.current.x, positionRef.current.y, window.innerWidth, window.innerHeight))
    }
    const hide = () => { if (document.hidden) stop() }
    window.addEventListener('resize', resize)
    document.addEventListener('visibilitychange', hide)
    return () => {
      stop()
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', hide)
    }
  }, [actorRef, paint, stop])

  useEffect(() => {
    const actor = actorRef.current
    if (!enabled || !actor) return undefined

    const startDrag = (event) => {
      if (event.button !== 0) return
      stop()
      didDragRef.current = false
      dragRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, origin: positionRef.current }
      actor.setPointerCapture(event.pointerId)
    }
    const move = (event) => {
      const drag = dragRef.current
      if (drag) {
        if (event.pointerId !== drag.pointerId) return
        const dx = event.clientX - drag.x
        const dy = event.clientY - drag.y
        if (Math.hypot(dx, dy) > 6) didDragRef.current = true
        if (didDragRef.current) {
          event.preventDefault()
          paint(clampDuckPosition(drag.origin.x + dx, drag.origin.y + dy, window.innerWidth, window.innerHeight), true)
        }
      } else if (following && event.pointerType === 'mouse' && !document.body.classList.contains('window-drag-active')) {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
        if (!(event.target instanceof Element) || event.target.closest('.duckro-world, input, textarea, [contenteditable="true"]')) return
        waddleTo(event.clientX - 58, event.clientY + 22)
      }
    }
    const finishDrag = (event) => {
      const drag = dragRef.current
      if (!drag || drag.pointerId !== event.pointerId) return
      dragRef.current = null
      if (actor.hasPointerCapture(event.pointerId)) actor.releasePointerCapture(event.pointerId)
      if (event.type === 'pointercancel') {
        didDragRef.current = false
        return
      }
      if (didDragRef.current) onDraggedRef.current?.()
    }
    actor.addEventListener('pointerdown', startDrag)
    window.addEventListener('pointermove', move, { passive: false })
    window.addEventListener('pointerup', finishDrag)
    window.addEventListener('pointercancel', finishDrag)
    return () => {
      const drag = dragRef.current
      if (drag && actor.hasPointerCapture(drag.pointerId)) actor.releasePointerCapture(drag.pointerId)
      dragRef.current = null
      actor.removeEventListener('pointerdown', startDrag)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', finishDrag)
      window.removeEventListener('pointercancel', finishDrag)
      stop()
    }
  }, [actorRef, enabled, following, paint, stop, waddleTo])

  return { waddleTo, didDragRef }
}
