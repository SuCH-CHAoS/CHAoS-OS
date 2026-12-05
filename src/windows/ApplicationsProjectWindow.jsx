import githubIcon from '../assets/icons/github.png'
import '../styles/applications-window.css'
import {
  getApplicationsExplorerRoot,
  getApplicationsFolderIcon
} from './applicationsData'
import FolderIcon from './applications/FolderIcon'
import ApplicationsPreviewCard from './applications/ApplicationsPreviewCard'
import ProjectLinks from '../components/ProjectLinks'

function ApplicationsProjectWindow({ category, project }) {
  const applicationsExplorerRoot = getApplicationsExplorerRoot()
  const applicationsFolderIcon = getApplicationsFolderIcon()
  const locationPath = `C:\\CHAOS\\${applicationsExplorerRoot}\\${category.label}\\${project.name}`
  const hasPreview = Boolean(project.screenshots?.length)

  return (
    <div className="applications-project-shell">
      <div className="applications-explorer-addressbar is-project">
        <span className="applications-address-label">In</span>
        <div className="applications-address-field">{locationPath}</div>
      </div>

      <div className="applications-project-dialog">
        <div
          className="applications-project-sheet"
          tabIndex={0}
          role="region"
          aria-label={`${project.name} details`}
        >
          <div className="applications-project-page">
            <div className="applications-project-identity">
              <div className="applications-project-badge">
                <FolderIcon
                  size="xlarge"
                  src={project.icon ?? applicationsFolderIcon}
                />
                <div className="applications-project-badge-copy">
                  <div className="applications-project-kicker">
                    {category.label}
                  </div>
                  <div className="applications-project-type">
                    Project Folder
                  </div>
                </div>
              </div>

              <div className="applications-project-hero">
                <h2 className="applications-project-title">{project.name}</h2>
                <p className="applications-project-description">
                  {project.description}
                </p>
              </div>
            </div>

            <div className="applications-project-groups">
              <fieldset className="applications-project-group">
                <legend>Project Details</legend>
                <div className="applications-project-fields">
                  <div className="applications-project-field">
                    <span className="applications-project-field-label">
                      Category
                    </span>
                    <span className="applications-project-field-value">
                      {category.label}
                    </span>
                  </div>
                  <div className="applications-project-field">
                    <span className="applications-project-field-label">
                      Type
                    </span>
                    <span className="applications-project-field-value">
                      Project Folder
                    </span>
                  </div>
                  <div className="applications-project-field">
                    <span className="applications-project-field-label">
                      Tech Count
                    </span>
                    <span className="applications-project-field-value">
                      {project.technologies.length}
                    </span>
                  </div>
                  <div className="applications-project-field">
                    <span className="applications-project-field-label">
                      Repository
                    </span>
                    <span className="applications-project-field-value">
                      {project.githubLabel}
                    </span>
                  </div>
                </div>
              </fieldset>

              <fieldset className="applications-project-group">
                <legend>Built With</legend>
                <div className="applications-project-panel-body">
                  <ul className="applications-tech-list">
                    {project.technologies.map((technology, index) => (
                      <li key={`${index}-${technology}`}>{technology}</li>
                    ))}
                  </ul>
                  {!project.technologies.length && (
                    <p className="applications-pane-copy">
                      No technologies listed yet.
                    </p>
                  )}
                </div>
              </fieldset>
            </div>

            <fieldset className="applications-project-group">
              <legend>Links &amp; Notes</legend>
              <div className="applications-project-panel-body">
                <ProjectLinks
                  project={project}
                  className="applications-project-link"
                  repositoryIcon={githubIcon}
                />

                {project.repositoryNote && (
                  <p className="applications-pane-copy">
                    {project.repositoryNote}
                  </p>
                )}
              </div>
            </fieldset>
            {hasPreview ? (
              <fieldset className="applications-project-group">
                <legend>Preview Panels</legend>
                <div className="applications-project-panel-body">
                  <div className="applications-preview-gallery">
                    {project.screenshots.map((preview) => (
                      <ApplicationsPreviewCard
                        key={preview.id}
                        preview={preview}
                      />
                    ))}
                  </div>
                </div>
              </fieldset>
            ) : null}
          </div>
        </div>
      </div>

      <div className="applications-explorer-status is-project">
        <span>{project.name}</span>
        <span>{project.technologies.length} technologies</span>
        <span>
          {hasPreview
            ? `${project.screenshots.length} previews`
            : 'Project details'}
        </span>
      </div>
    </div>
  )
}

export default ApplicationsProjectWindow
