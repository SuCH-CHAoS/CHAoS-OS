export const KONAMI_SEQUENCE = [
  'ARROWUP', 'ARROWUP', 'ARROWDOWN', 'ARROWDOWN',
  'ARROWLEFT', 'ARROWRIGHT', 'ARROWLEFT', 'ARROWRIGHT',
  'B', 'A'
]

export function isTouchDevice() {
  return typeof window !== 'undefined' && (
    'ontouchstart' in window || navigator.maxTouchPoints > 0
  )
}

export function shouldOpenWithSingleClick() {
  return typeof window !== 'undefined' && (
    window.matchMedia('(max-width: 768px)').matches || isTouchDevice()
  )
}
