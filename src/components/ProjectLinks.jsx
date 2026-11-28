import { safeProjectUrl } from '../shared/projectVisual'
import './project-links.css'

export default function ProjectLinks({ project, className = '', repositoryIcon }) {
  const repository = safeProjectUrl(project.githubUrl)
  const homepage = safeProjectUrl(project.homepageUrl)
  if (!repository && !homepage) return null
  return <div className={`project-links ${className}`.trim()}>
    {repository && <a href={repository} target="_blank" rel="noopener noreferrer">{repositoryIcon && <img src={repositoryIcon} alt="" aria-hidden="true" />}<span>{project.githubLabel || 'Open repository'}</span></a>}
    {homepage && <a href={homepage} target="_blank" rel="noopener noreferrer"><span>Open live project</span></a>}
  </div>
}
