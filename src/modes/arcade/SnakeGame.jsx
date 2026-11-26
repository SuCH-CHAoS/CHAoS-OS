import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react'

const BOARD_COLUMNS = 22
const BOARD_ROWS = 12
const INITIAL_SNAKE = [{ x: 7, y: 6 }, { x: 6, y: 6 }, { x: 5, y: 6 }]
const INITIAL_FOOD = { x: 16, y: 4 }
const MOVE_INTERVAL_MS = 200
const BOARD_CELLS = Array.from({ length: BOARD_COLUMNS * BOARD_ROWS }, (_, index) => ({
  x: index % BOARD_COLUMNS,
  y: Math.floor(index / BOARD_COLUMNS)
}))
const DIRECTIONS = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 }
}

function isOpposite(left, right) {
  return left.x + right.x === 0 && left.y + right.y === 0
}

function createFood(snake) {
  const occupied = new Set(snake.map((part) => `${part.x}:${part.y}`))
  const openCells = []

  for (let y = 0; y < BOARD_ROWS; y += 1) {
    for (let x = 0; x < BOARD_COLUMNS; x += 1) {
      if (!occupied.has(`${x}:${y}`)) {
        openCells.push({ x, y })
      }
    }
  }

  return openCells[Math.floor(Math.random() * openCells.length)] ?? INITIAL_FOOD
}

function createInitialGameState() {
  return {
    snake: INITIAL_SNAKE,
    food: INITIAL_FOOD,
    score: 0,
    gameOver: false
  }
}

const SnakeGame = forwardRef(function SnakeGame({ onGameOverChange, setHotlineMsg }, ref) {
  const [gameState, setGameState] = useState(createInitialGameState)
  const gameRef = useRef(gameState)
  const directionRef = useRef({ x: 1, y: 0 })
  const pendingDirectionRef = useRef({ x: 1, y: 0 })

  const restart = useCallback(() => {
    const nextGame = createInitialGameState()
    directionRef.current = { x: 1, y: 0 }
    pendingDirectionRef.current = { x: 1, y: 0 }
    gameRef.current = nextGame
    setGameState(nextGame)
    setHotlineMsg?.('New Snake run started. Stay on the grid.', { lockMs: 4200 })
  }, [setHotlineMsg])

  const setDirection = useCallback((nextDirection) => {
    if (!nextDirection || isOpposite(nextDirection, directionRef.current)) return
    pendingDirectionRef.current = nextDirection
  }, [])

  useImperativeHandle(ref, () => ({
    restart,
    setDirection
  }), [restart, setDirection])

  const advanceGame = useCallback(() => {
    const currentGame = gameRef.current
    if (currentGame.gameOver) return false

    const direction = pendingDirectionRef.current
    directionRef.current = direction
    const head = currentGame.snake[0]
    const nextHead = {
      x: (head.x + direction.x + BOARD_COLUMNS) % BOARD_COLUMNS,
      y: (head.y + direction.y + BOARD_ROWS) % BOARD_ROWS
    }
    const ateFood = nextHead.x === currentGame.food.x && nextHead.y === currentGame.food.y
    // Moving into the current tail is safe when that tail moves away this tick.
    const bodyToCheck = ateFood ? currentGame.snake : currentGame.snake.slice(0, -1)
    const hitsSelf = bodyToCheck.some((part) => part.x === nextHead.x && part.y === nextHead.y)

    if (hitsSelf) {
      const nextGame = { ...currentGame, gameOver: true }
      gameRef.current = nextGame
      setGameState(nextGame)
      setHotlineMsg?.('Snake protocol ended. The cabinet remembers the score.', { lockMs: 5200 })
      return false
    }

    const nextSnake = ateFood
      ? [nextHead, ...currentGame.snake]
      : [nextHead, ...currentGame.snake.slice(0, -1)]
    const nextGame = {
      snake: nextSnake,
      food: ateFood ? createFood(nextSnake) : currentGame.food,
      score: ateFood ? currentGame.score + 100 : currentGame.score,
      gameOver: false
    }

    gameRef.current = nextGame
    setGameState(nextGame)
    return true
  }, [setHotlineMsg])

  useEffect(() => {
    const handleKeyDown = (event) => {
      const nextDirection = DIRECTIONS[event.key]
      if (!nextDirection) return
      event.preventDefault()
      setDirection(nextDirection)
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [setDirection])

  useEffect(() => {
    if (gameState.gameOver) return undefined

    let frameId = 0
    let timerId = 0
    let previousTime = performance.now()

    const resetClock = () => {
      window.clearTimeout(timerId)
      window.cancelAnimationFrame(frameId)
      previousTime = performance.now()
      if (!document.hidden) scheduleFrame()
    }

    // Wake one frame early; the original 200ms deadline still decides each move.
    const scheduleFrame = () => {
      timerId = window.setTimeout(() => {
        frameId = window.requestAnimationFrame(frame)
      }, Math.max(0, MOVE_INTERVAL_MS - 16 - (performance.now() - previousTime)))
    }

    const frame = (now) => {
      if (!document.hidden && now - previousTime >= MOVE_INTERVAL_MS) {
        // Discard background-tab time rather than applying a burst of moves on return.
        previousTime = now
        if (!advanceGame()) return
      }
      scheduleFrame()
    }

    document.addEventListener('visibilitychange', resetClock)
    if (!document.hidden) scheduleFrame()

    return () => {
      document.removeEventListener('visibilitychange', resetClock)
      window.clearTimeout(timerId)
      window.cancelAnimationFrame(frameId)
    }
  }, [advanceGame, gameState.gameOver])

  useEffect(() => {
    onGameOverChange?.(gameState.gameOver)
  }, [gameState.gameOver, onGameOverChange])

  const occupied = new Set(gameState.snake.map((part) => `${part.x}:${part.y}`))
  const foodCell = `${gameState.food.x}:${gameState.food.y}`

  return (
    <section className="snake-game" aria-label="Snake game">
      <header className="snake-game-header">
        <div>
          <span>KONAMI ENTERTAINMENT SYSTEM</span>
          <strong>SNAKE PROTOCOL</strong>
        </div>
        <div className="snake-score">SCORE {gameState.score.toString().padStart(4, '0')}</div>
      </header>

      <div className="snake-board" role="application" aria-label="Use arrow keys or the cabinet control deck to move Snake">
        {BOARD_CELLS.map(({ x, y }) => {
          const cell = `${x}:${y}`
          const isHead = gameState.snake[0]?.x === x && gameState.snake[0]?.y === y

          return (
            <span
              key={cell}
              className={`snake-cell ${occupied.has(cell) ? 'is-snake' : ''} ${isHead ? 'is-head' : ''} ${foodCell === cell ? 'is-food' : ''}`.trim()}
            />
          )
        })}
      </div>

      {gameState.gameOver ? (
        <div className="snake-game-over">
          <strong>GAME OVER</strong>
          <span>YOUR SCORE: {gameState.score.toString().padStart(4, '0')}</span>
          <span>USE THE CONTROL DECK TO CONTINUE</span>
        </div>
      ) : null}
    </section>
  )
})

export default SnakeGame
