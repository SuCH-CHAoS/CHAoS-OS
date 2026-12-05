import FolderIcon from './FolderIcon'
import { shouldOpenWithSingleClick } from '../../shared/desktopInput'

function FolderGrid({
  category,
  categories,
  folderIconSrc = '',
  isRootView = false,
  selectedCategoryId,
  selectedProjectId,
  onSelectCategory,
  onOpenCategory,
  onSelectProject,
  onOpenProject
}) {
  if (isRootView) {
    if (!categories.length) return <div className="applications-empty-state">No categories available yet.</div>
    return (
      <div className="applications-folder-grid" role="group" aria-label="Categories">
        {categories.map((folder) => (
          <button
            key={folder.id}
            type="button"
            className={`applications-folder-tile ${selectedCategoryId === folder.id ? 'is-selected' : ''}`.trim()}
            onClick={(event) => {
              if (event.detail === 0 || shouldOpenWithSingleClick()) {
                onOpenCategory(folder)
                return
              }

              onSelectCategory(folder.id)
            }}
            onDoubleClick={() => { if (!shouldOpenWithSingleClick()) onOpenCategory(folder) }}
          >
            <FolderIcon size="large" src={folderIconSrc} />
            <span className="applications-folder-name">{folder.label}</span>
            <span className="applications-folder-meta">{folder.projects.length} item(s)</span>
          </button>
        ))}
      </div>
    )
  }

  if (!category || !category.projects.length) {
    return (
      <div className="applications-empty-state">
        No folders available.
      </div>
    )
  }

  return (
    <div className="applications-folder-grid" role="group" aria-label={`${category.label} projects`}>
      {category.projects.map((project) => (
        <button
          key={project.id}
          type="button"
          className={`applications-folder-tile ${selectedProjectId === project.id ? 'is-selected' : ''}`.trim()}
          onClick={(event) => {
            if (event.detail === 0 || shouldOpenWithSingleClick()) {
              onOpenProject(project, category)
              return
            }

            onSelectProject(project.id)
          }}
          onDoubleClick={() => { if (!shouldOpenWithSingleClick()) onOpenProject(project, category) }}
        >
          <FolderIcon size="large" src={folderIconSrc} />
          <span className="applications-folder-name">{project.name}</span>
          <span className="applications-folder-meta">Project Folder</span>
        </button>
      ))}
    </div>
  )
}

export default FolderGrid
