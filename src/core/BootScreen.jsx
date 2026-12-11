import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { BIOS_HEADER, BIOS_STEPS, BOOT_READY_MS, BOOT_HANDOFF_MS, advanceBoot } from '../shared/bootSequence'
import { SITE_PREFERENCE_DEFAULTS } from '../shared/sitePreferences'
import './BiosBoot.css'

function BootScreen({ onFinish, preferences = SITE_PREFERENCE_DEFAULTS }) {
  const [boot, setBoot] = useState({ lines: [], memory: '0K', progress: 0, stage: 'Initializing hardware' })
  const [leaving, setLeaving] = useState(false)
  const logRef = useRef(null)
  const followRef = useRef(true)
  const finishRef = useRef(onFinish)
  const finishedRef = useRef(false)

  useEffect(() => { finishRef.current = onFinish }, [onFinish])
  useLayoutEffect(() => {
    if (followRef.current && logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight
  }, [boot.lines])

  useEffect(() => {
    if (leaving) return
    let index = 0
    let timer
    const advance = () => {
      const step = BIOS_STEPS[index++]
      if (!step) { setLeaving(true); return }
      setBoot(current => advanceBoot(current, step))
      timer = window.setTimeout(advance, BIOS_STEPS[index]?.delay ?? BOOT_READY_MS)
    }
    timer = window.setTimeout(advance, BIOS_STEPS[0].delay)
    return () => window.clearTimeout(timer)
  }, [leaving])

  useEffect(() => {
    if (!leaving) return
    const timer = window.setTimeout(() => {
      if (finishedRef.current) return
      finishedRef.current = true
      finishRef.current()
    }, BOOT_HANDOFF_MS)
    return () => window.clearTimeout(timer)
  }, [leaving])

  return (
    <div className={`bios ${leaving ? 'is-leaving' : ''}`} style={{ '--boot-handoff-duration': `${BOOT_HANDOFF_MS}ms` }}>
      <header className="bios-header"><strong>{preferences.bootTitle}</strong><span>{preferences.bootSubtitle}</span></header>
      <div ref={logRef} className="bios-text" onScroll={(event) => {
        const log = event.currentTarget
        followRef.current = log.scrollHeight - log.clientHeight - log.scrollTop < 24
      }}>
        {BIOS_HEADER.map(line => <div key={line}>{line}</div>)}
        <div className="bios-row">
          <span>{'(55XWUQ0E) Intel i430VX PCIset(TM)\nPENTIUM-S CPU at 75MHz'}</span>
          <span className="bios-oem">{'+--------------------+\n|    SuCH  CHAoS     |\n|    GLOBAL OS ROM   |\n|    BUILD:  0.1     |\n|    MODE:   INIT    |\n+--------------------+'}</span>
        </div>
        <div>Memory Test : {boot.memory}</div>
        {boot.lines.map((line, i) => <div className="bios-log-line" key={i}>{line || '\u00a0'}</div>)}
        <span className="bios-cursor" aria-hidden="true">_</span>
      </div>
      <footer className="bios-footer">
        <div className="bios-progress-label"><span role="status">{leaving ? preferences.bootMessage : boot.stage}</span><span>{leaving ? 100 : boot.progress}%</span></div>
        <div className="bios-progress" role="progressbar" aria-label="Boot progress" aria-valuenow={leaving ? 100 : boot.progress} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${leaving ? 100 : boot.progress}%` }} /></div>
      </footer>
    </div>
  )
}

export default BootScreen
