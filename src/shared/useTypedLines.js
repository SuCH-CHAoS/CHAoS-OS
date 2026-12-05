import { useEffect, useRef, useState } from 'react'
import { createTextPlayback } from './textPlayback'

export default function useTypedLines(
  lines,
  { startDelay = 80, charactersPerTick = 2, onComplete } = {}
) {
  const [state, setState] = useState(() => ({
    source: lines,
    visibleLines: lines.map(() => ''),
    activeLineIndex: lines.length ? 0 : -1
  }))
  const completeRef = useRef(onComplete)
  useEffect(() => {
    completeRef.current = onComplete
  }, [onComplete])

  useEffect(() => {
    const playback = createTextPlayback({
      lines,
      startDelay,
      charactersPerTick,
      onUpdate: (next) => setState({ ...next, source: lines }),
      onComplete: () => completeRef.current?.()
    })
    const onVisibility = () =>
      document.hidden ? playback.pause() : playback.resume()
    if (document.hidden) playback.pause()
    playback.start()
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      playback.dispose()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [lines, startDelay, charactersPerTick])

  return {
    visibleLines:
      state.source === lines ? state.visibleLines : lines.map(() => ''),
    activeLineIndex:
      state.source === lines ? state.activeLineIndex : lines.length ? 0 : -1
  }
}
