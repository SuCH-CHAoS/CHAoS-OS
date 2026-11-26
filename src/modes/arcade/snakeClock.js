import { MOVE_INTERVAL_MS } from './snakeState.js'

export function createSnakeClock(step, {
  now = () => performance.now(),
  setTimer = (callback, delay) => setTimeout(callback, delay),
  clearTimer = (id) => clearTimeout(id)
} = {}) {
  let timer = null
  let running = false
  let deadline = 0

  const stop = () => {
    running = false
    clearTimer(timer)
    timer = null
  }
  const schedule = () => {
    timer = setTimer(tick, Math.max(0, deadline - now()))
  }
  const tick = () => {
    timer = null
    if (!running) return
    if (now() >= deadline) {
      if (step() === false) { stop(); return }
      deadline += MOVE_INTERVAL_MS
      // A stalled main thread must not cause a burst of invisible catch-up moves.
      if (deadline <= now()) deadline = now() + MOVE_INTERVAL_MS
    }
    schedule()
  }
  const start = () => {
    stop()
    running = true
    deadline = now() + MOVE_INTERVAL_MS
    schedule()
  }
  return { start, stop }
}
