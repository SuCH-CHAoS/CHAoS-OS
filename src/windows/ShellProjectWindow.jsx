import { useEffect, useMemo, useState } from 'react'
import '../styles/shell-window.css'
import ProjectVisual from '../components/ProjectVisual'
import ProjectLinks from '../components/ProjectLinks'

const TYPE_START_DELAY = 520
const TYPE_LINE_PAUSE = 110

function getInitialProjectTypingState(lineCount) {
  return {
    visibleLines: Array.from({ length: lineCount }, () => ''),
    activeLineIndex: lineCount ? 0 : -1
  }
}

function useProjectTyping(lines) {
  const [typingState, setTypingState] = useState(() => (
    getInitialProjectTypingState(lines.length)
  ))

  useEffect(() => {
    if (!lines.length) return

    let cancelled = false
    let timeoutId
    let lineIndex = 0
    let charIndex = 0
    const nextVisibleLines = lines.map(() => '')

    const schedule = (delay) => {
      window.clearTimeout(timeoutId)
      timeoutId = window.setTimeout(step, delay)
    }

    const step = () => {
      if (cancelled) return

      const line = lines[lineIndex]?.text ?? ''
      const nextCharIndex = Math.min(charIndex + 1, line.length)

      nextVisibleLines[lineIndex] = line.slice(0, nextCharIndex)
      setTypingState({
        visibleLines: [...nextVisibleLines],
        activeLineIndex: lineIndex
      })

      if (nextCharIndex < line.length) {
        charIndex = nextCharIndex
        schedule(line[nextCharIndex - 1] === ' ' ? 12 : 18)
        return
      }

      if (lineIndex >= lines.length - 1) {
        setTypingState({
          visibleLines: [...nextVisibleLines],
          activeLineIndex: -1
        })
        return
      }

      lineIndex += 1
      charIndex = 0
      schedule(TYPE_LINE_PAUSE)
    }

    schedule(TYPE_START_DELAY)

    return () => {
      cancelled = true
      window.clearTimeout(timeoutId)
    }
  }, [lines])

  return typingState
}

function ProjectTypedLine({
  as = 'div',
  className = '',
  active,
  children
}) {
  const typedClassName = `shell-project-typed ${className} ${active ? 'is-active' : ''}`.trim()
  const content = (
    <>
      {children}
      {active && (
        <span className="shell-project-type-cursor" aria-hidden="true" />
      )}
    </>
  )

  if (as === 'h2') return <h2 className={typedClassName}>{content}</h2>
  if (as === 'p') return <p className={typedClassName}>{content}</p>
  if (as === 'li') return <li className={typedClassName}>{content}</li>

  return <div className={typedClassName}>{content}</div>
}

function ShellProjectWindow({ project, collectionKey }) {
  const collectionLabel = collectionKey === 'projects'
    ? 'CYBER PROJECT'
    : 'NETWORK PROJECT'
  const typedLines = useMemo(() => ([
    {
      key: 'kicker',
      as: 'div',
      className: 'shell-project-kicker',
      text: collectionLabel
    },
    {
      key: 'title',
      as: 'h2',
      className: 'shell-project-title',
      text: project.title
    },
    {
      key: 'stack',
      as: 'div',
      className: 'shell-project-stack',
      text: `STACK: ${project.stack}`
    },
    {
      key: 'intro',
      as: 'p',
      text: project.intro
    },
    {
      key: 'details',
      as: 'p',
      text: project.details
    },
    {
      key: 'subtitle',
      as: 'div',
      className: 'shell-project-subtitle',
      text: 'KEY OPERATIONS'
    },
    ...project.highlights.map((line, index) => ({
      key: `highlight-${index}`,
      as: 'li',
      text: `> ${line}`
    }))
  ]), [
    collectionLabel,
    project.details,
    project.highlights,
    project.stack,
    project.title,
    project.intro
  ])
  const typingState = useProjectTyping(typedLines)
  const getTypedLine = (lineKey) => {
    const index = typedLines.findIndex((line) => line.key === lineKey)

    return {
      index,
      text: typingState.visibleLines[index] ?? '',
      active: typingState.activeLineIndex === index
    }
  }

  const kickerLine = getTypedLine('kicker')
  const titleLine = getTypedLine('title')
  const stackLine = getTypedLine('stack')
  const introLine = getTypedLine('intro')
  const detailsLine = getTypedLine('details')
  const subtitleLine = getTypedLine('subtitle')

  return (
    <div className="shell-project-shell">
      <div className="shell-window-status">
        <span>{collectionLabel}</span>
        <span>ID {project.id}</span>
      </div>

      <div className="shell-project-header">
        <ProjectTypedLine
          className="shell-project-kicker"
          active={kickerLine.active}
        >
          {kickerLine.text}
        </ProjectTypedLine>
        <ProjectTypedLine
          as="h2"
          className="shell-project-title"
          active={titleLine.active}
        >
          {titleLine.text}
        </ProjectTypedLine>
        <ProjectTypedLine
          className="shell-project-stack"
          active={stackLine.active}
        >
          {stackLine.text}
        </ProjectTypedLine>
      </div>

      <div className="shell-project-grid">
        <div className="shell-project-copy">
          <ProjectTypedLine as="p" active={introLine.active}>
            {introLine.text}
          </ProjectTypedLine>
          <ProjectTypedLine as="p" active={detailsLine.active}>
            {detailsLine.text}
          </ProjectTypedLine>

          <ProjectTypedLine
            className="shell-project-subtitle"
            active={subtitleLine.active}
          >
            {subtitleLine.text}
          </ProjectTypedLine>
          <ul className="shell-project-list">
            {project.highlights.map((line, highlightIndex) => {
              const typedLine = getTypedLine(`highlight-${highlightIndex}`)

              return (
                <ProjectTypedLine
                  key={line}
                  as="li"
                  active={typedLine.active}
                >
                  {typedLine.text}
                </ProjectTypedLine>
              )
            })}
          </ul>
          <ProjectLinks project={project} />
        </div>

        <div className="shell-project-visual">
          <ProjectVisual
            title={project.title}
            imagePath={project.imagePath}
          />
        </div>
      </div>
    </div>
  )
}

export default ShellProjectWindow
