import { useEffect, useRef } from 'react'
import { placeDucks } from './duckPlacement'

const OBSTACLES = '.desktop-icon, .system-panel, .win98-window, .taskbar, .hotline-phone-button, .hotline-bubble, .duckro-actor, .duckro-entourage > span, .arcade-cabinet, .duckro-recall'

function measureObstacles() {
  return [...document.querySelectorAll(OBSTACLES)].flatMap((element) => {
    const rect = element.matches('.win98-window')
      ? { x: element.offsetLeft, y: element.offsetTop, width: element.offsetWidth, height: element.offsetHeight }
      : element.getBoundingClientRect()
    const style = getComputedStyle(element)
    if (!rect.width || !rect.height || style.visibility === 'hidden' || style.display === 'none') return []
    return [{ x: rect.x, y: rect.y, width: rect.width, height: rect.height }]
  })
}

export default function useDuckPlacement(worldRef, enabled, activeMode, recruits) {
  const positionsRef = useRef({})

  useEffect(() => {
    const world = worldRef.current
    if (!world || !enabled) return undefined
    let frame = 0
    let observer
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const cancelSpill = () => {
      if (!motion.matches) return
      for (const button of world.querySelectorAll('[data-spilling]')) delete button.dataset.spilling
      delete world.dataset.spillStarted
    }
    const observed = new Set()
    const layout = () => {
      frame = 0
      const buttons = [...world.querySelectorAll('.duckro-collectible:not(.is-collected)')]
      const ids = buttons.map((button) => button.dataset.duckId)
      const positions = placeDucks(ids, window.innerWidth, window.innerHeight, measureObstacles(), positionsRef.current) ?? {}
      for (const button of buttons) {
        const id = button.dataset.duckId
        const point = positions[id]
        const previous = positionsRef.current[id]
        if (!point) { delete button.dataset.placed; delete button.dataset.spilling; continue }
        if (previous && (previous.x !== point.x || previous.y !== point.y)) delete button.dataset.spilling
        button.style.translate = `${point.x}px ${point.y}px`
        if (!button.hasAttribute('data-introduced')) {
          button.dataset.introduced = ''
          if (!motion.matches) {
            button.dataset.spilling = ''
            world.dataset.spillStarted = ''
          }
        }
        button.dataset.placed = ''
      }
      positionsRef.current = positions
      const elements = new Set(document.querySelectorAll(OBSTACLES))
      for (const element of observed) {
        if (!elements.has(element)) { observer.unobserve(element); observed.delete(element) }
      }
      for (const element of elements) {
        if (!observed.has(element)) { observer.observe(element); observed.add(element) }
      }
    }
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(layout)
    }
    observer = new ResizeObserver(schedule)
    const mutations = new MutationObserver((records) => {
      if (document.body.classList.contains('window-drag-active')) return
      if (records.some((record) => {
        if (record.type === 'childList') return !world.contains(record.target)
        return record.target.matches?.('.win98-window, .desktop-icons, .desktop-icon, .hotline-container, .hotline-bubble')
      })) schedule()
    })
    mutations.observe(document.querySelector('.app-shell'), { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'] })
    window.addEventListener('resize', schedule)
    window.addEventListener('pointerup', schedule)
    motion.addEventListener('change', cancelSpill)
    schedule()
    return () => {
      window.cancelAnimationFrame(frame)
      observer.disconnect()
      mutations.disconnect()
      window.removeEventListener('resize', schedule)
      window.removeEventListener('pointerup', schedule)
      motion.removeEventListener('change', cancelSpill)
    }
  }, [activeMode, enabled, recruits, worldRef])
}
