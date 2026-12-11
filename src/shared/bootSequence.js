export const BIOS_HEADER = [
  'CHAoS Modular BIOS v4.51PG, An Energy Star Ally',
  'Copyright (C) 2026-06, CHAoS Systems, Inc.',
  '----------------------------------------------------------------'
]

export const BIOS_STEPS = [
  { delay: 420, stage: 'Checking memory', progress: 8, memory: '8192K' },
  { delay: 340, progress: 16, memory: '16384K' },
  { delay: 340, progress: 24, memory: '24576K' },
  { delay: 340, progress: 32, memory: '32768K OK' },
  { delay: 400, stage: 'Initializing controllers', progress: 38, lines: ['', 'CMOS Checksum .............. OK', 'Initializing DMA Controller ... OK'] },
  { delay: 400, progress: 44, lines: ['Initializing PIC Controller ... OK', 'IRQ Routing Table Loaded'] },
  { delay: 440, stage: 'Detecting devices', progress: 50, lines: ['', 'Detecting PCI Devices...', 'PCI Device 00: VGA Compatible Controller'] },
  { delay: 400, progress: 56, lines: ['PCI Device 01: IDE Controller', 'PCI Device 02: USB Controller'] },
  { delay: 440, progress: 62, lines: ['Detecting IDE Primary Master   ... PCemHD'] },
  { delay: 400, progress: 68, lines: ['Detecting IDE Primary Slave    ... PCemCD', 'Detecting IDE Secondary Master ... None', 'Detecting IDE Secondary Slave  ... None'] },
  { delay: 500, stage: 'Loading system services', progress: 74, lines: ['', 'Mounting virtual desktop volumes ... OK'] },
  { delay: 480, progress: 80, lines: ['Loading window manager ............ OK', 'Registering Applications / Arcade / Shell'] },
  { delay: 480, stage: 'Preparing your desktop', progress: 86, lines: ['Restoring desktop environment ...... OK'] },
  { delay: 480, progress: 92, lines: ['Connecting message channel ......... OK'] },
  { delay: 440, progress: 96, lines: ['Starting CHAoS desktop services ..... OK'] },
  { delay: 420, stage: 'System ready', progress: 100, lines: ['', 'Startup complete. Handing control to CHAoS OS.'] }
]

export const BOOT_READY_MS = 500
export const BOOT_HANDOFF_MS = 300

export function advanceBoot(state, step) {
  return { ...state, ...step, lines: step.lines ? [...state.lines, ...step.lines] : state.lines }
}
