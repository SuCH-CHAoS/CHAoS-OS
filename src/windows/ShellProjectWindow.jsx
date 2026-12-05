import { memo, useMemo, useState } from 'react'
import '../styles/shell-window.css'
import ProjectVisual from '../components/ProjectVisual'
import ProjectLinks from '../components/ProjectLinks'
import useTypedLines from '../shared/useTypedLines'

const ProjectTypedLine = memo(function ProjectTypedLine({
  as = 'div',
  className = '',
  active,
  fullText,
  children
}) {
  const typedClassName =
    `shell-project-typed ${className} ${active ? 'is-active' : ''}`.trim()
  const content = (
    <>
      <span className="shell-project-text-size">{fullText}</span>
      <span className="shell-project-text-reveal" aria-hidden="true">
        {children}
        {active && <span className="shell-project-type-cursor" />}
      </span>
    </>
  )

  if (as === 'h2') return <h2 className={typedClassName}>{content}</h2>
  if (as === 'p') return <p className={typedClassName}>{content}</p>
  if (as === 'li') return <li className={typedClassName}>{content}</li>

  return <div className={typedClassName}>{content}</div>
})

function ShellProjectWindow({ project, collectionKey }) {
  const collectionLabel =
    collectionKey === 'projects' ? 'CYBER PROJECT' : 'NETWORK PROJECT'
  const [booted, setBooted] = useState(false)
  const textLines = useMemo(
    () => [
      collectionLabel,
      project.title,
      `STACK: ${project.stack}`,
      project.intro,
      project.details,
      'KEY OPERATIONS',
      ...project.highlights.map((line) => `> ${line}`)
    ],
    [
      collectionLabel,
      project.details,
      project.highlights,
      project.stack,
      project.title,
      project.intro
    ]
  )
  const typingState = useTypedLines(textLines, {
    startDelay: 240,
    charactersPerTick: 4
  })
  const getTypedLine = (index) => ({
    fullText: textLines[index],
    text: typingState.visibleLines[index] ?? '',
    active: typingState.activeLineIndex === index
  })

  const [kickerLine, titleLine, stackLine, introLine, detailsLine, subtitleLine] =
    [0, 1, 2, 3, 4, 5].map(getTypedLine)

  return (
    <div
      className={`shell-project-shell ${booted ? 'has-booted' : ''}`.trim()}
      onAnimationEnd={(event) => {
        if (event.animationName === 'shellProjectRasterNoise') setBooted(true)
      }}
    >
      <div className="shell-window-status">
        <span>{collectionLabel}</span>
        <span>ID {project.id}</span>
      </div>

      <div
        className="shell-project-document"
        tabIndex={0}
        role="region"
        aria-label={`${project.title} details`}
      >
        <div className="shell-project-header">
          <ProjectTypedLine
            className="shell-project-kicker"
            active={kickerLine.active}
            fullText={kickerLine.fullText}
          >
            {kickerLine.text}
          </ProjectTypedLine>
          <ProjectTypedLine
            as="h2"
            className="shell-project-title"
            active={titleLine.active}
            fullText={titleLine.fullText}
          >
            {titleLine.text}
          </ProjectTypedLine>
          <ProjectTypedLine
            className="shell-project-stack"
            active={stackLine.active}
            fullText={stackLine.fullText}
          >
            {stackLine.text}
          </ProjectTypedLine>
        </div>

        <div className="shell-project-visual">
          <ProjectVisual title={project.title} imagePath={project.imagePath} />
        </div>
        <div className="shell-project-copy">
          <ProjectTypedLine
            as="p"
            active={introLine.active}
            fullText={introLine.fullText}
          >
            {introLine.text}
          </ProjectTypedLine>
          <ProjectTypedLine
            as="p"
            active={detailsLine.active}
            fullText={detailsLine.fullText}
          >
            {detailsLine.text}
          </ProjectTypedLine>

          <ProjectTypedLine
            className="shell-project-subtitle"
            active={subtitleLine.active}
            fullText={subtitleLine.fullText}
          >
            {subtitleLine.text}
          </ProjectTypedLine>
          <ul className="shell-project-list">
            {project.highlights.map((line, highlightIndex) => {
              const typedLine = getTypedLine(6 + highlightIndex)

              return (
                <ProjectTypedLine
                  key={`${highlightIndex}-${line}`}
                  as="li"
                  active={typedLine.active}
                  fullText={typedLine.fullText}
                >
                  {typedLine.text}
                </ProjectTypedLine>
              )
            })}
          </ul>
          <ProjectLinks project={project} />
        </div>
      </div>
    </div>
  )
}

export default ShellProjectWindow
