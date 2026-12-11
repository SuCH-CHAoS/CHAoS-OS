export function getShellCollectionCommand(command) {
  switch (command.trim().toLowerCase()) {
    case 'cybersecurity': return 'projects'
    case 'networking': return 'networking'
    default: return null
  }
}

// Hosted content can still contain the former command in its welcome/help copy.
// Translate command hints at presentation time without rewriting saved content.
export function updateShellCommandHints(lines) {
  return lines.map((line) => line
    .replace(/^(\s*)projects(?=\s+[-:]|\s*$)/i, '$1cybersecurity')
    .replace(/\bPROJECTS(?=\s*[,/]|\s+or\b)/g, 'CYBERSECURITY')
    .replace(/(type\s+["'`]?)projects\b/gi, '$1CYBERSECURITY')
    .replace(/^(\s*)(HELP|STATUS|CYBERSECURITY|NETWORKING|EGGS|BACK|CLEAR|EXIT)\s+-/i,
      (_, indent, command) => `${indent}${command.toUpperCase().padEnd(14)}-`))
}
