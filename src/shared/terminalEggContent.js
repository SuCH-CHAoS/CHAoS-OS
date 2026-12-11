const AVAILABLE_KEYS = new Set(['eggs', 'glitch', 'wakeup', 'samurai', 'pantheon', 'runner'])
const isRecord = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value)

function filterRecord(record, keep) {
  if (!isRecord(record)) return record
  const entries = Object.entries(record)
  const filtered = entries.filter(keep)
  return filtered.length === entries.length ? record : Object.fromEntries(filtered)
}

// Old saved copies can contain retired protocols. Share the runtime allowlist
// with the editor; reading a copy must never publish a migration to the server.
export function normalizeTerminalEggContent(content) {
  if (!isRecord(content?.shell)) return content
  const shell = content.shell
  let eggs = filterRecord(shell.terminalEasterEggs, ([key]) => AVAILABLE_KEYS.has(key))
  if (Array.isArray(eggs?.eggs?.lines)) {
    const lines = eggs.eggs.lines.filter(line => {
      const command = typeof line === 'string' && line.trim().match(/^([a-z]+)\s+-/i)?.[1]?.toLowerCase()
      return !command || AVAILABLE_KEYS.has(command)
    })
    if (lines.length !== eggs.eggs.lines.length) eggs = { ...eggs, eggs: { ...eggs.eggs, lines } }
  }
  const aliases = filterRecord(shell.easterEggAliases, ([, key]) => AVAILABLE_KEYS.has(key))
  if (eggs === shell.terminalEasterEggs && aliases === shell.easterEggAliases) return content
  return { ...content, shell: { ...shell, terminalEasterEggs: eggs, easterEggAliases: aliases } }
}
