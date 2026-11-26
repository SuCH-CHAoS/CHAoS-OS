export const DUCK_SIZE = 48
export const DUCK_GAP = 8

export function overlaps(a, b, gap = DUCK_GAP) {
  return a.x < b.x + b.width + gap && a.x + a.width + gap > b.x &&
    a.y < b.y + b.height + gap && a.y + a.height + gap > b.y
}

export function placeDucks(ids, width, height, obstacles, previous = {}, packed = false) {
  const result = {}
  const occupied = [...obstacles]
  const inside = (point) => point.x >= DUCK_GAP && point.y >= DUCK_GAP &&
    point.x + DUCK_SIZE <= width - DUCK_GAP && point.y + DUCK_SIZE <= height - DUCK_GAP
  const available = (point) => inside(point) && !occupied.some((box) => overlaps({ ...point, width: DUCK_SIZE, height: DUCK_SIZE }, box))
  const add = (id, point) => {
    result[id] = { x: point.x, y: point.y }
    occupied.push({ ...point, width: DUCK_SIZE, height: DUCK_SIZE })
  }

  // Keep every safe old position before finding homes for displaced/new ducks.
  for (const id of ids) {
    if (previous[id] && available(previous[id])) add(id, previous[id])
  }
  const xs = new Set([DUCK_GAP, width - DUCK_SIZE - DUCK_GAP])
  const ys = new Set([DUCK_GAP, height - DUCK_SIZE - DUCK_GAP])
  for (let x = DUCK_GAP; x <= width - DUCK_SIZE; x += DUCK_SIZE + DUCK_GAP) xs.add(x)
  for (let y = DUCK_GAP; y <= height - DUCK_SIZE; y += DUCK_SIZE + DUCK_GAP) ys.add(y)
  for (const box of obstacles) {
    xs.add(box.x - DUCK_SIZE - DUCK_GAP)
    xs.add(box.x + box.width + DUCK_GAP)
    ys.add(box.y - DUCK_SIZE - DUCK_GAP)
    ys.add(box.y + box.height + DUCK_GAP)
  }
  const candidates = [...ys].flatMap((y) => [...xs].map((x) => ({ x, y })))
  if (packed) candidates.sort((a, b) => b.y - a.y || a.x - b.x)
  const anchors = [[0.66, 0.18], [0.38, 0.43], [0.8, 0.62], [0.18, 0.7], [0.55, 0.85]]
  for (const [index, id] of ids.entries()) {
    if (result[id]) continue
    const [ax, ay] = anchors[index % anchors.length]
    const distance = (point) => ((point.x - ax * (width - DUCK_SIZE)) / width) ** 2 +
      ((point.y - ay * (height - DUCK_SIZE)) / height) ** 2
    let point
    let closest = Infinity
    for (const candidate of candidates) {
      const score = packed ? 0 : distance(candidate)
      if (score < closest && available(candidate)) {
        point = candidate
        closest = score
        if (packed) break
      }
    }
    // Never move the desktop or cover a window to manufacture more room.
    if (point) add(id, point)
  }
  // On a crowded phone, an edge-first pass can fit ducks that scattered spacing
  // cannot. Reuse that arrangement on subsequent passes rather than shuffling it.
  if (!packed && Object.keys(result).length < ids.length) {
    const compact = placeDucks(ids, width, height, obstacles, {}, true)
    if (compact && Object.keys(compact).length > Object.keys(result).length) return compact
  }
  return Object.keys(result).length ? result : null
}

export function getDuckTrail(x, width) {
  const side = x < (width - 100) / 2 ? 'right' : 'left'
  const room = (side === 'right' ? width - x - 100 : x) - 16
  return { side, step: Math.max(0, Math.min(26, (room - 24) / 4)) }
}

export function advanceDuckHeading(heading, x) {
  const delta = x - heading.anchorX
  if (!delta) return heading
  const forward = heading.facing === 'right' ? delta > 0 : delta < 0
  if (!forward && Math.abs(delta) < 8) return heading
  return { facing: delta > 0 ? 'right' : 'left', anchorX: x }
}
