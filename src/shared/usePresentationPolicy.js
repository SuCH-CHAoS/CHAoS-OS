import { useEffect } from 'react'

export default function usePresentationPolicy() {
  useEffect(() => {
    const root = document.documentElement
    const updateVisibility = () => root.classList.toggle('page-hidden', document.hidden)
    updateVisibility()
    document.addEventListener('visibilitychange', updateVisibility)
    return () => {
      document.removeEventListener('visibilitychange', updateVisibility)
      root.classList.remove('page-hidden')
    }
  }, [])
}
