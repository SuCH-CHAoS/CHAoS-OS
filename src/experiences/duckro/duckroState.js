export const DUCKLINGS = [
  { id: 'cache', name: 'Cache' },
  { id: 'byte', name: 'Byte' },
  { id: 'error', name: '404' },
  { id: 'pixel', name: 'Pixel' },
  { id: 'boss', name: 'Middle Management' }
]

export const DUCK_QUOTES = [
  'This desktop has been rezoned for pond use.',
  'I am not a virus. I am an extremely wet feature.',
  'Your RAM is now Random Access Mallard.',
  'I read the terms. Then I ate the terms.',
  'Stop clicking management. Management is delicate.',
  'That is it. I am deploying the interns.'
]

export const DUCK_COURSES = [
  { selector: '.desktop-icons, .arcade-grid', message: 'APPETIZER: shortcuts. Crunchy little folders. Excellent mouthfeel.' },
  { selector: '.desktop > .win98-window, .arcade-screen-frame', message: 'MAIN COURSE: open windows. I specifically ordered no pop-ups.' },
  { selector: '.system-panel, .arcade-marquee', message: 'The system monitor says I am full. I ate the system monitor.' },
  { selector: '.taskbar, .arcade-control-deck', message: 'DESSERT: taskbar. Finally, a bar with decent snacks.' },
  { selector: '.desktop, .arcade-shell', message: 'BURP. I ate the website. Even the wallpaper. The phone looked spicy.' }
]

export function createDuckroState(progress) {
  return {
    phase: 'leak',
    message: 'pond.tmp is larger on the inside.',
    taps: progress?.taps ?? 0,
    peas: progress?.peas ?? 0,
    feedAttempts: Math.min(progress?.feedAttempts ?? 0, 3),
    bites: 0,
    drags: progress?.drags ?? 0,
    recruits: progress?.recruits ? [...progress.recruits] : [],
    riot: false,
    promoted: progress?.promoted ?? false,
    receipt: false
  }
}

export function duckroReducer(state, action) {
  if (state.phase === 'leaving') return state

  switch (action.type) {
    case 'arrive':
      return state.phase === 'leak'
        ? { ...state, phase: 'arrival', message: 'UNLICENSED WATER DETECTED. Please remain mildly concerned.' }
        : state
    case 'ready':
      return state.phase === 'arrival'
        ? { ...state, phase: 'active', message: 'I am DuckRO. This is a pond now. You may keep using the dry parts.' }
        : state
    case 'tap': {
      if (state.phase !== 'active') return state
      const taps = state.taps + 1
      return { ...state, taps, message: DUCK_QUOTES[(taps - 1) % DUCK_QUOTES.length], riot: taps % DUCK_QUOTES.length === 0 }
    }
    case 'feed': {
      if (state.phase !== 'active') return state
      const feedAttempts = state.feedAttempts + 1
      if (feedAttempts === 6) return { ...state, feedAttempts, phase: 'eating', bites: 0, riot: false, receipt: false, message: 'OUT OF PEAS. Switching to an all-website diet. This is your fault.' }
      if (state.peas === 3) return { ...state, feedAttempts, message: feedAttempts === 4
        ? 'The pea budget has been exhausted. Please do not feed the management again.'
        : 'Last warning. One more pea and I am eating the website. All of it.' }
      const peas = Math.min(state.peas + 1, 3)
      const messages = [
        'A pea? For me? Your eviction request has been delayed.',
        'Two peas. This is now a legally binding friendship.',
        'Three peas. I have acquired controlling interest in this website.'
      ]
      return { ...state, peas, feedAttempts, message: messages[peas - 1] }
    }
    case 'bite': {
      if (state.phase !== 'eating' || state.bites >= DUCK_COURSES.length) return state
      const bites = state.bites + 1
      return { ...state, bites, phase: bites === DUCK_COURSES.length ? 'eaten' : 'eating', message: DUCK_COURSES[bites - 1].message }
    }
    case 'restore':
      return state.phase === 'eating' || state.phase === 'eaten'
        ? { ...state, phase: 'active', bites: 0, feedAttempts: 3, message: 'Fine. I spat it out. Your windows are exactly where you left them. Slightly damp.' }
        : state
    case 'drag': {
      if (state.phase !== 'active') return state
      const drags = state.drags + 1
      return { ...state, drags, message: drags >= 3
        ? 'ACHIEVEMENT: MALLARD HANDLING. I am filing a complaint with the mouse.'
        : 'Excuse me. I am not a desktop shortcut. Put management down.' }
    }
    case 'collect': {
      const duckling = DUCKLINGS.find((duck) => duck.id === action.id)
      if (state.phase !== 'active' || !duckling || state.recruits.includes(action.id)) return state
      const recruits = [...state.recruits, action.id]
      return { ...state, recruits, message: recruits.length === DUCKLINGS.length
        ? 'All five interns accounted for. The union demands a promotion.'
        : `${duckling.name} has joined the payroll. Salary: one pea.`, riot: recruits.length === DUCKLINGS.length }
    }
    case 'parade':
      return state.phase === 'active'
        ? { ...state, riot: true, message: 'IMPORTANT SYSTEM UPDATE: ducks. Just ducks. Everywhere.' }
        : state
    case 'settle':
      return { ...state, riot: false }
    case 'promote':
      return state.phase === 'active' && !state.promoted && state.recruits.length === DUCKLINGS.length
        ? { ...state, promoted: true, receipt: true, riot: true, message: 'CHAIRMAN DUCKRO. Finally, a title with absolutely no responsibilities.' }
        : state
    case 'receipt':
      return state.phase === 'active' && state.promoted
        ? { ...state, receipt: !state.receipt, message: 'I was the loading spinner\'s emotional-support duck all along.' }
        : state
    case 'leave':
      return { ...state, phase: 'leaving', bites: 0, riot: false, message: state.promoted
        ? 'Retiring at the top. Please forward my peas to the executive pond.'
        : 'Fine. I am leaving. The interns are coming with me. So are the peas.' }
    default:
      return state
  }
}

export function clampDuckPosition(x, y, width, height) {
  return {
    x: Math.min(Math.max(x, 8), Math.max(8, width - 108)),
    y: Math.min(Math.max(y, 64), Math.max(64, height - 238))
  }
}
