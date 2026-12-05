// A single cancellable timer: no catch-up bursts after a hidden tab or slow frame.
export function createTextPlayback({
  lines,
  onUpdate,
  onComplete,
  startDelay = 80,
  interval = 40,
  charactersPerTick = 2,
  linePause = 100,
  setTimer = setTimeout,
  clearTimer = clearTimeout
}) {
  const visibleLines = lines.map(() => '')
  let lineIndex = 0
  let characterIndex = 0
  let timer = null
  let paused = false
  let finished = false
  let disposed = false
  let started = false

  function cancelTimer() {
    if (timer !== null) clearTimer(timer)
    timer = null
  }

  function finish() {
    if (finished || disposed) return
    finished = true
    cancelTimer()
    onUpdate({ visibleLines: [...lines], activeLineIndex: -1 })
    onComplete?.()
  }

  function schedule(delay) {
    if (paused || finished || disposed || timer !== null) return
    timer = setTimer(step, delay)
  }

  function step() {
    timer = null
    if (paused || finished || disposed) return
    if (lineIndex >= lines.length) return finish()
    const line = lines[lineIndex]
    characterIndex = Math.min(characterIndex + charactersPerTick, line.length)
    visibleLines[lineIndex] = line.slice(0, characterIndex)
    const lineFinished = characterIndex === line.length
    if (lineFinished && lineIndex === lines.length - 1) return finish()
    onUpdate({ visibleLines: [...visibleLines], activeLineIndex: lineIndex })
    if (lineFinished) {
      lineIndex += 1
      characterIndex = 0
    }
    schedule(lineFinished ? linePause : interval)
  }

  return {
    start() {
      if (started) return
      started = true
      schedule(startDelay)
    },
    pause() {
      paused = true
      cancelTimer()
    },
    resume() {
      paused = false
      if (started) schedule(interval)
    },
    finish,
    dispose() {
      disposed = true
      cancelTimer()
    }
  }
}
