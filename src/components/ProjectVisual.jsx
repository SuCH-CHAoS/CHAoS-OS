import { memo, useState } from 'react'
import { safeProjectUrl } from '../shared/projectVisual'
import './project-visual.css'

const ProjectVisual = memo(function ProjectVisual({ imagePath, title, allowObjectUrl = false }) {
  const [failedPath, setFailedPath] = useState('')
  const src = allowObjectUrl && imagePath?.startsWith('blob:') ? imagePath : safeProjectUrl(imagePath, true)
  if (!src || failedPath === src) {
    return <div className="project-visual-fallback" role="status"><b>{title}</b><span>{src ? 'VISUAL UNAVAILABLE' : 'NO PROJECT VISUAL ATTACHED'}</span><small>Project information remains available.</small></div>
  }
  return <img className="project-visual-image" src={src} alt={`${title} visual preview`} decoding="async" loading="lazy" draggable="false" onError={() => setFailedPath(src)} />
})

export default ProjectVisual
