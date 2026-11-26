export const BOARD_COLUMNS = 22
export const BOARD_ROWS = 12
export const MOVE_INTERVAL_MS = 200
export const DIRECTIONS = {
  ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 }
}

export function createInitialGameState() {
  return {
    snake: [{ x: 7, y: 6 }, { x: 6, y: 6 }, { x: 5, y: 6 }],
    food: { x: 16, y: 4 }, score: 0, gameOver: false, won: false
  }
}

const cellIndex = ({ x, y }) => y * BOARD_COLUMNS + x
const sameCell = (a, b) => a && b && a.x === b.x && a.y === b.y

export function createFood(snake, random = Math.random) {
  const occupied = new Set(snake.map(cellIndex))
  const openCells = []
  for (let index = 0; index < BOARD_COLUMNS * BOARD_ROWS; index += 1) {
    if (!occupied.has(index)) openCells.push(index)
  }
  if (!openCells.length) return null
  const index = openCells[Math.floor(random() * openCells.length)]
  return { x: index % BOARD_COLUMNS, y: Math.floor(index / BOARD_COLUMNS) }
}

// Buffer two deliberate corners, not repeated key/pointer events or reversals.
export function queueDirection(queue, current, next) {
  if (!next || !Object.values(DIRECTIONS).some(direction => sameCell(direction, next)) || queue.length >= 2) return queue
  const last = queue.at(-1) ?? current
  if (sameCell(last, next) || (last.x + next.x === 0 && last.y + next.y === 0)) return queue
  return [...queue, next]
}

export function advanceSnake(current, direction, random = Math.random) {
  if (current.gameOver) return current
  const head = current.snake[0]
  const nextHead = {
    x: (head.x + direction.x + BOARD_COLUMNS) % BOARD_COLUMNS,
    y: (head.y + direction.y + BOARD_ROWS) % BOARD_ROWS
  }
  const ateFood = sameCell(nextHead, current.food)
  // The departing tail is safe unless this move grows the snake.
  const body = ateFood ? current.snake : current.snake.slice(0, -1)
  if (body.some(part => sameCell(part, nextHead))) return { ...current, gameOver: true }
  const snake = [nextHead, ...(ateFood ? current.snake : current.snake.slice(0, -1))]
  const food = ateFood ? createFood(snake, random) : current.food
  return { snake, food, score: current.score + (ateFood ? 100 : 0), gameOver: !food, won: !food }
}

// React owns the fixed grid; only this painter owns cell classes after mounting.
export function createSnakePainter(cells) {
  let previous = new Map()
  return (game) => {
    const next = new Map(game.snake.map(part => [cellIndex(part), 'snake-cell is-snake']))
    next.set(cellIndex(game.snake[0]), 'snake-cell is-snake is-head')
    if (game.food) next.set(cellIndex(game.food), 'snake-cell is-food')
    for (const index of new Set([...previous.keys(), ...next.keys()])) {
      const className = next.get(index) ?? 'snake-cell'
      if (className !== (previous.get(index) ?? 'snake-cell')) cells[index].className = className
    }
    previous = next
  }
}
