import { forwardRef, memo, useCallback, useEffect, useEffectEvent, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react'
import { advanceSnake, BOARD_COLUMNS, BOARD_ROWS, createInitialGameState, createSnakePainter, DIRECTIONS, queueDirection } from './snakeState'
import { createSnakeClock } from './snakeClock'

const SnakeBoard = memo(function SnakeBoard({ boardRef }) {
  return (
    <div ref={boardRef} className="snake-board" role="application" aria-label="Use arrow keys or the cabinet control deck to move Snake">
      {Array.from({ length: BOARD_COLUMNS * BOARD_ROWS }, (_, index) => <span key={index} className="snake-cell" />)}
    </div>
  )
})

const SnakeGame = forwardRef(function SnakeGame({ onGameOverChange, setHotlineMsg }, ref) {
  const [status, setStatus] = useState({ score: 0, gameOver: false, won: false })
  const gameRef = useRef(createInitialGameState())
  const directionRef = useRef(DIRECTIONS.ArrowRight)
  const turnsRef = useRef([])
  const boardRef = useRef(null)
  const paintRef = useRef(null)
  const clockRef = useRef(null)

  useLayoutEffect(() => {
    paintRef.current = createSnakePainter(boardRef.current.children)
    paintRef.current(gameRef.current)
    return () => { paintRef.current = null }
  }, [])

  const restart = useCallback(() => {
    const game = createInitialGameState()
    gameRef.current = game
    directionRef.current = DIRECTIONS.ArrowRight
    turnsRef.current = []
    paintRef.current?.(game)
    setStatus({ score: 0, gameOver: false, won: false })
    if (!document.hidden) clockRef.current?.start()
    setHotlineMsg?.('New Snake run started. Stay on the grid.', { lockMs: 4200 })
  }, [setHotlineMsg])

  const setDirection = useCallback((next) => {
    if (gameRef.current.gameOver) return
    turnsRef.current = queueDirection(turnsRef.current, directionRef.current, next)
  }, [])

  useImperativeHandle(ref, () => ({ restart, setDirection }), [restart, setDirection])

  const advanceGame = useEffectEvent(() => {
    const current = gameRef.current
    directionRef.current = turnsRef.current.shift() ?? directionRef.current
    const next = advanceSnake(current, directionRef.current)
    gameRef.current = next
    paintRef.current?.(next)
    if (next.score !== current.score || next.gameOver !== current.gameOver) {
      setStatus({ score: next.score, gameOver: next.gameOver, won: next.won })
    }
    if (next.gameOver) {
      setHotlineMsg?.(next.won ? 'Grid cleared. Perfect Snake run.' : 'Snake protocol ended. The cabinet remembers the score.', { lockMs: 5200 })
    }
    return !next.gameOver
  })

  useEffect(() => {
    const clock = createSnakeClock(() => advanceGame())
    clockRef.current = clock
    const onVisibility = () => {
      turnsRef.current = []
      clock.stop()
      if (!document.hidden && !gameRef.current.gameOver) clock.start()
    }
    const onKeyDown = (event) => {
      if (!DIRECTIONS[event.key] || event.target.closest?.('input, textarea, select, [contenteditable="true"]')) return
      event.preventDefault()
      if (!event.repeat) setDirection(DIRECTIONS[event.key])
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('keydown', onKeyDown)
    if (!document.hidden) clock.start()
    return () => {
      clock.stop()
      clockRef.current = null
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [setDirection])

  useEffect(() => { onGameOverChange?.(status.gameOver) }, [status.gameOver, onGameOverChange])

  return (
    <section className="snake-game" aria-label="Snake game">
      <header className="snake-game-header">
        <div><span>KONAMI ENTERTAINMENT SYSTEM</span><strong>SNAKE PROTOCOL</strong></div>
        <div className="snake-score">SCORE {status.score.toString().padStart(4, '0')}</div>
      </header>
      <SnakeBoard boardRef={boardRef} />
      {status.gameOver && (
        <div className="snake-game-over">
          <strong>{status.won ? 'GRID CLEARED' : 'GAME OVER'}</strong>
          <span>YOUR SCORE: {status.score.toString().padStart(4, '0')}</span>
          <span>USE THE CONTROL DECK TO CONTINUE</span>
        </div>
      )}
    </section>
  )
})

// Phone messages and cabinet state must not reconcile the live game board.
export default memo(SnakeGame)
