export const ARCADE_SECRETS = {
  'coin-return': {
    title: 'UNAUTHORIZED OPERATOR',
    hint: 'Something is nesting inside the cabinet.',
    message: 'Coin return inspected. Found one duck. Refunds have been suspended.'
  },
  tour: {
    title: 'CABINET CARTOGRAPHER',
    hint: 'Check every title in both rooms.',
    message: 'Every cabinet checked. Your unpaid arcade inspection shift is complete.'
  },
  konami: {
    title: 'OLD SCHOOL',
    hint: 'This cabinet remembers an old code.',
    message: 'Old-school credentials verified. Free play authorized.'
  }
}

export const MOBILE_SNAKE_CODE = ['A', 'A', 'B', 'B']

export function advanceSnakeCode(progress, button) {
  return button === MOBILE_SNAKE_CODE[progress]
    ? progress + 1
    : button === MOBILE_SNAKE_CODE[0] ? 1 : 0
}

export function createArcadeSecrets(saved = {}) {
  return {
    visited: [...new Set(saved.visited ?? [])],
    unlocked: [...new Set(saved.unlocked ?? [])].filter(id => Object.hasOwn(ARCADE_SECRETS, id)),
    latest: null
  }
}

function unlock(state, id) {
  if (state.unlocked.includes(id)) return state
  return { ...state, unlocked: [...state.unlocked, id], latest: id }
}

export function arcadeSecretsReducer(state, action) {
  if (action.type === 'coin-return' || action.type === 'konami') return unlock(state, action.type)
  if (action.type === 'clear') return state.latest === action.id ? { ...state, latest: null } : state
  if (action.type !== 'visit' || !action.catalog?.includes(action.id)) return state
  const next = state.visited.includes(action.id) ? state : { ...state, visited: [...state.visited, action.id] }
  return action.catalog.length && action.catalog.every(id => next.visited.includes(id)) ? unlock(next, 'tour') : next
}
