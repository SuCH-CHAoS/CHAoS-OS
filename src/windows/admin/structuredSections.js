const STRUCTURED_SECTION_IDS = new Set([
  'desktop',
  'about',
  'socials',
  'applications-root',
  'applications-projects',
  'shell-projects',
  'shell-networking',
  'arcade-projects'
])

export function supportsStructuredSection(sectionId) {
  return STRUCTURED_SECTION_IDS.has(sectionId)
}

export function hasStructuredSectionShape(sectionId, content) {
  const objects = value => Array.isArray(value) && value.every(item => item && typeof item === 'object' && !Array.isArray(item))
  const strings = value => Array.isArray(value) && value.every(item => typeof item === 'string')
  const categories = content.applications?.categories
  switch (sectionId) {
    case 'desktop':
      return objects(content.desktop?.icons) && ['idleLines', 'securityTrayLines', 'billProbeMessages', 'chaosRevealLines'].every(key => strings(content.desktop[key]))
    case 'about':
      return strings(content.about?.whatIDo) && strings(content.about?.focusAreas) && objects(content.about?.currentState)
    case 'socials':
      return objects(content.socials?.links)
    case 'applications-root':
    case 'applications-projects':
      return objects(categories) && categories.every(category => objects(category.projects) && category.projects.every(project => strings(project.technologies) && (project.screenshots == null || objects(project.screenshots))))
    case 'shell-projects':
    case 'shell-networking': {
      const projects = content.shell?.[sectionId === 'shell-projects' ? 'projects' : 'networkingProjects']
      return Boolean(content.shell?.pixelArtMaps) && objects(projects) && projects.every(project => strings(project.highlights))
    }
    case 'arcade-projects':
      return Boolean(content.arcade?.zoneLabels) && objects(content.arcade?.projects) && content.arcade.projects.every(project => ['platforms', 'technical', 'hotline'].every(key => strings(project[key])))
    default:
      return false
  }
}
