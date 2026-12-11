import { useState } from 'react'
import RepositoryImport from './RepositoryImport'
import PreferencesEditor from './PreferencesEditor'
import ContentFieldsEditor from './ContentFieldsEditor'
import ProjectVisual from '../../components/ProjectVisual'
import { PROJECT_VISUAL_ACCEPT } from '../../shared/projectVisual'
import {
  appendArrayItemAtPath,
  cloneJsonValue,
  ensureUniqueStringId,
  getNextNumericId,
  PUBLIC_ASSET_HINT,
  removeArrayItemAtPath,
  setValueAtPath
} from './editorUtils'
import {
  TextInput,
  AssetInput,
  TextAreaInput,
  SelectInput,
  ListEditor,
  KeyValueListEditor,
  SocialLinksEditor,
  ScreenshotListEditor,
  ItemNavigator
} from './EditorFields'

function DesktopEditor({
  content,
  onChange
}) {
  const desktop = content.desktop
  const [selectedIconId, setSelectedIconId] = useState(desktop.icons[0]?.id ?? '')
  const resolvedIconId = desktop.icons.some((icon) => icon.id === selectedIconId)
    ? selectedIconId
    : (desktop.icons[0]?.id ?? '')
  const selectedIconIndex = desktop.icons.findIndex((icon) => icon.id === resolvedIconId)
  const selectedIcon = desktop.icons[selectedIconIndex] ?? null

  const updateDesktopField = (field, value) => {
    onChange(setValueAtPath(content, ['desktop', field], value))
  }

  const updateIconField = (field, value) => {
    if (!selectedIcon || selectedIconIndex < 0) return
    onChange(setValueAtPath(content, ['desktop', 'icons', selectedIconIndex, field], value))
  }

  const updateStringList = (field, nextItems) => {
    onChange(setValueAtPath(content, ['desktop', field], nextItems))
  }

  return (
    <div className="admin-structured-layout">
      <ItemNavigator
        title="Desktop"
        caption={`${desktop.icons.length} icons`}
        items={desktop.icons.map((icon) => ({
          id: icon.id,
          title: icon.label,
          meta: icon.value
        }))}
        selectedId={resolvedIconId}
        onSelect={setSelectedIconId}
      />

      <div className="admin-structured-form">
        <div className="admin-pane-titlebar">
          <span>{selectedIcon ? selectedIcon.label : 'Desktop'}</span>
          <span className="admin-pane-caption">Icons and shell copy</span>
        </div>

        <div className="admin-structured-surface">
          <div className="admin-form-stack">
            {selectedIcon ? (
              <fieldset className="admin-groupbox">
                <legend>Desktop Icon</legend>
                <div className="admin-field-grid">
                  <TextInput label="ID" value={selectedIcon.id} onChange={() => {}} readOnly />
                  <TextInput
                    label="Label"
                    value={selectedIcon.label}
                    onChange={(value) => updateIconField('label', value)}
                  />
                  <TextInput label="Kind" value={selectedIcon.kind} onChange={() => {}} readOnly />
                  <TextInput label="Open Target" value={selectedIcon.value} onChange={() => {}} readOnly />
                  <TextInput
                    label="Built-In Icon Key"
                    value={selectedIcon.iconKey}
                    onChange={(value) => updateIconField('iconKey', value)}
                    hint="Fallback key used when Custom Icon Path is blank."
                  />
                  <AssetInput
                    label="Custom Icon Path"
                    value={selectedIcon.iconPath ?? ''}
                    onChange={(value) => updateIconField('iconPath', value || undefined)}
                    folder="desktop"
                    hint={PUBLIC_ASSET_HINT}
                  />
                </div>
              </fieldset>
            ) : (
              <div className="admin-empty-panel">No desktop icons available.</div>
            )}

            <fieldset className="admin-groupbox">
              <legend>Desktop Copy</legend>
              <div className="admin-field-grid">
                <TextInput
                  label="Late Night Message"
                  value={desktop.lateNightMessage}
                  onChange={(value) => updateDesktopField('lateNightMessage', value)}
                />
                <TextInput
                  label="CV Download Message"
                  value={desktop.cvDownloadMessage}
                  onChange={(value) => updateDesktopField('cvDownloadMessage', value)}
                />
                <TextInput
                  label="System Status Title"
                  value={desktop.systemStatusTitle}
                  onChange={(value) => updateDesktopField('systemStatusTitle', value)}
                />
                <TextInput
                  label="Mode Label"
                  value={desktop.modeLabel}
                  onChange={(value) => updateDesktopField('modeLabel', value)}
                />
              </div>
            </fieldset>

            <fieldset className="admin-groupbox">
              <legend>System Status Rows</legend>
              <div className="admin-form-stack">
                {(desktop.systemStatusRows ?? []).map((row, index) => {
                  const updateRow = (key, value) => updateDesktopField('systemStatusRows', desktop.systemStatusRows.map((item, i) => i === index ? { ...item, [key]: value } : item))
                  return <div key={index} className="admin-list-item">
                    <div className="admin-field-grid">
                      <TextInput label="Status label" value={row.label} onChange={value => updateRow('label', value)} />
                      <SelectInput label="Status source" value={row.kind ?? 'text'} options={[{value:'text',label:'Custom text'},{value:'cpu',label:'Simulated CPU'},{value:'mem',label:'Simulated memory'}]} onChange={value => updateRow('kind', value)} />
                      {['cpu', 'mem'].includes(row.kind)
                        ? <TextInput label="Value suffix" value={row.suffix ?? ''} onChange={value => updateRow('suffix', value)} />
                        : <TextInput label="Status value" value={row.value ?? ''} onChange={value => updateRow('value', value)} />}
                    </div>
                    <button className="admin-mini-button" type="button" onClick={() => updateDesktopField('systemStatusRows', desktop.systemStatusRows.filter((_, i) => i !== index))}>Remove row</button>
                  </div>
                })}
                <button className="admin-mini-button" type="button" onClick={() => updateDesktopField('systemStatusRows', [...(desktop.systemStatusRows ?? []), {label:'Status',value:''}])}>Add status row</button>
              </div>
            </fieldset>

            <div className="admin-two-column-layout">
              <ListEditor
                label="Idle Lines"
                items={desktop.idleLines}
                onAdd={() => updateStringList('idleLines', [...desktop.idleLines, ''])}
                onRemove={(index) => updateStringList('idleLines', desktop.idleLines.filter((_, itemIndex) => itemIndex !== index))}
                onUpdate={(index, value) => updateStringList('idleLines', desktop.idleLines.map((item, itemIndex) => (
                  itemIndex === index ? value : item
                )))}
                addLabel="Add Idle Line"
              />

              <ListEditor
                label="Security Tray Lines"
                items={desktop.securityTrayLines}
                onAdd={() => updateStringList('securityTrayLines', [...desktop.securityTrayLines, ''])}
                onRemove={(index) => updateStringList('securityTrayLines', desktop.securityTrayLines.filter((_, itemIndex) => itemIndex !== index))}
                onUpdate={(index, value) => updateStringList('securityTrayLines', desktop.securityTrayLines.map((item, itemIndex) => (
                  itemIndex === index ? value : item
                )))}
                addLabel="Add Tray Line"
              />
            </div>

            <div className="admin-two-column-layout">
              <ListEditor
                label="Bill Probe Lines"
                items={desktop.billProbeMessages}
                onAdd={() => updateStringList('billProbeMessages', [...desktop.billProbeMessages, ''])}
                onRemove={(index) => updateStringList('billProbeMessages', desktop.billProbeMessages.filter((_, itemIndex) => itemIndex !== index))}
                onUpdate={(index, value) => updateStringList('billProbeMessages', desktop.billProbeMessages.map((item, itemIndex) => (
                  itemIndex === index ? value : item
                )))}
                addLabel="Add Probe Line"
              />

              <ListEditor
                label="CHAoS Reveal Lines"
                items={desktop.chaosRevealLines}
                onAdd={() => updateStringList('chaosRevealLines', [...desktop.chaosRevealLines, ''])}
                onRemove={(index) => updateStringList('chaosRevealLines', desktop.chaosRevealLines.filter((_, itemIndex) => itemIndex !== index))}
                onUpdate={(index, value) => updateStringList('chaosRevealLines', desktop.chaosRevealLines.map((item, itemIndex) => (
                  itemIndex === index ? value : item
                )))}
                addLabel="Add Reveal Line"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function AboutEditor({
  content,
  onChange
}) {
  const about = content.about

  const updateAbout = (field, value) => {
    onChange(setValueAtPath(content, ['about', field], value))
  }

  const updateStringList = (field, nextItems) => {
    onChange(setValueAtPath(content, ['about', field], nextItems))
  }

  const updateCurrentStateItem = (index, nextItem) => {
    const nextItems = about.currentState.map((item, itemIndex) => (
      itemIndex === index ? nextItem : item
    ))
    onChange(setValueAtPath(content, ['about', 'currentState'], nextItems))
  }

  return (
    <div className="admin-form-stack">
      <fieldset className="admin-groupbox">
        <legend>Identity</legend>
        <div className="admin-field-grid">
          <TextInput label="Name" value={about.name} onChange={(value) => updateAbout('name', value)} />
          <TextInput label="Role" value={about.role} onChange={(value) => updateAbout('role', value)} />
          <TextInput label="Location" value={about.location} onChange={(value) => updateAbout('location', value)} />
          <TextInput label="Status" value={about.status} onChange={(value) => updateAbout('status', value)} />
          <AssetInput
            label="CV File"
            value={about.cvPath}
            onChange={(value) => updateAbout('cvPath', value)}
            folder="about"
            accept=".pdf,.doc,.docx"
            allowDocuments
            hint="Upload a PDF or document (12 MB max), or paste its public URL."
          />
          <AssetInput
            label="Profile Image (PNG, JPG, WebP, or GIF)"
            value={about.profileImage ?? ''}
            onChange={(value) => updateAbout('profileImage', value || undefined)}
            folder="about"
            accept="image/png,image/apng,image/jpeg,image/webp,image/gif,.png,.apng,.jpg,.jpeg,.webp,.gif"
            hint="Upload an image or animated GIF (12 MB max), or paste its public URL."
          />
        </div>
      </fieldset>

      <TextAreaInput
        label="Who I Am"
        value={about.whoIAm}
        onChange={(value) => updateAbout('whoIAm', value)}
        rows={8}
      />

      <div className="admin-two-column-layout">
        <ListEditor
          label="What I Do"
          items={about.whatIDo}
          onAdd={() => updateStringList('whatIDo', [...about.whatIDo, ''])}
          onRemove={(index) => updateStringList('whatIDo', about.whatIDo.filter((_, itemIndex) => itemIndex !== index))}
          onUpdate={(index, value) => updateStringList('whatIDo', about.whatIDo.map((item, itemIndex) => (
            itemIndex === index ? value : item
          )))}
          addLabel="Add Line"
          multiline
        />

        <ListEditor
          label="Focus Areas"
          items={about.focusAreas}
          onAdd={() => updateStringList('focusAreas', [...about.focusAreas, ''])}
          onRemove={(index) => updateStringList('focusAreas', about.focusAreas.filter((_, itemIndex) => itemIndex !== index))}
          onUpdate={(index, value) => updateStringList('focusAreas', about.focusAreas.map((item, itemIndex) => (
            itemIndex === index ? value : item
          )))}
          addLabel="Add Focus"
          multiline
        />
      </div>

      <KeyValueListEditor
        label="Current System State"
        items={about.currentState}
        onAdd={() => updateStringList('currentState', [...about.currentState, { label: '', value: '' }])}
        onRemove={(index) => updateStringList('currentState', about.currentState.filter((_, itemIndex) => itemIndex !== index))}
        onChange={updateCurrentStateItem}
      />
    </div>
  )
}

function SocialsEditor({
  content,
  onChange
}) {
  const socials = content.socials

  const updateSocials = (field, value) => {
    onChange(setValueAtPath(content, ['socials', field], value))
  }

  const updateLinks = (nextLinks) => {
    onChange(setValueAtPath(content, ['socials', 'links'], nextLinks))
  }

  return (
    <div className="admin-form-stack">
      <fieldset className="admin-groupbox">
        <legend>Header</legend>
        <div className="admin-field-grid">
          <TextInput label="Title" value={socials.title} onChange={(value) => updateSocials('title', value)} />
          <TextInput label="Status" value={socials.status} onChange={(value) => updateSocials('status', value)} />
        </div>
      </fieldset>

      <SocialLinksEditor
        links={socials.links}
        onAdd={() => {
          const existingIds = socials.links.map((link) => link.id)
          const nextId = ensureUniqueStringId(existingIds, 'new-link', 'link')
          updateLinks([
            ...socials.links,
            {
              id: nextId,
              label: 'New Link',
              href: '',
              iconKey: 'github'
            }
          ])
        }}
        onRemove={(index) => updateLinks(socials.links.filter((_, itemIndex) => itemIndex !== index))}
        onChange={(index, nextLink) => updateLinks(socials.links.map((link, itemIndex) => (
          itemIndex === index ? nextLink : link
        )))}
      />
    </div>
  )
}

function ApplicationsRootEditor({
  content,
  onChange
}) {
  const applications = content.applications

  const updateApplicationsField = (field, value) => {
    onChange(setValueAtPath(content, ['applications', field], value))
  }

  return (
    <div className="admin-form-stack">
      <fieldset className="admin-groupbox">
        <legend>Explorer Root</legend>
        <div className="admin-field-grid">
          <TextInput
            label="Root Label"
            value={applications.explorerRoot}
            onChange={(value) => updateApplicationsField('explorerRoot', value)}
          />
          <AssetInput
            label="Shared Folder Icon"
            value={applications.folderIcon}
            onChange={(value) => updateApplicationsField('folderIcon', value)}
            folder="applications"
            hint="One icon used by every folder tile in Applications Explorer."
          />
        </div>
      </fieldset>

      <fieldset className="admin-groupbox">
        <legend>Categories</legend>
        <div className="admin-list-editor">
          {applications.categories.map((category) => (
            <div key={category.id} className="admin-list-item">
              <div className="admin-field-grid">
                <TextInput label="Category" value={category.label} onChange={() => {}} readOnly />
                <TextInput label="Projects" value={String(category.projects.length)} onChange={() => {}} readOnly />
              </div>
            </div>
          ))}
        </div>
      </fieldset>

      <div className="admin-empty-panel">
        Use Application Projects for adding/editing categories and project entries. This root panel controls explorer-level asset paths.
      </div>
    </div>
  )
}

function ApplicationsProjectsEditor({
  content,
  onChange,
  onStatusChange
}) {
  const categories = content.applications.categories
  const [selectedCategoryId, setSelectedCategoryId] = useState(categories[0]?.id ?? '')
  const resolvedCategoryId = categories.some((category) => category.id === selectedCategoryId)
    ? selectedCategoryId
    : (categories[0]?.id ?? '')
  const selectedCategory = categories.find((category) => category.id === resolvedCategoryId) ?? null
  const [selectedProjectId, setSelectedProjectId] = useState(selectedCategory?.projects[0]?.id ?? '')
  const selectedCategoryIndex = categories.findIndex((category) => category.id === resolvedCategoryId)
  const resolvedProjectId = selectedCategory?.projects.some((project) => project.id === selectedProjectId)
    ? selectedProjectId
    : (selectedCategory?.projects[0]?.id ?? '')
  const selectedProject = selectedCategory?.projects.find((project) => project.id === resolvedProjectId) ?? null
  const selectedProjectIndex = selectedCategory?.projects.findIndex((project) => project.id === resolvedProjectId) ?? -1

  const updateCategoryField = (field, value) => {
    if (selectedCategoryIndex < 0) return
    onChange(setValueAtPath(content, ['applications', 'categories', selectedCategoryIndex, field], value))
  }

  const updateProjectField = (field, value) => {
    if (!selectedProject || selectedProjectIndex < 0) return
    onChange(setValueAtPath(content, [
      'applications',
      'categories',
      selectedCategoryIndex,
      'projects',
      selectedProjectIndex,
      field
    ], value))
  }

  const updateProjectArray = (field, nextItems) => {
    if (!selectedProject || selectedProjectIndex < 0) return
    onChange(setValueAtPath(content, [
      'applications',
      'categories',
      selectedCategoryIndex,
      'projects',
      selectedProjectIndex,
      field
    ], nextItems))
  }

  const addProject = () => {
    if (!selectedCategory || selectedCategoryIndex < 0) return

    const existingIds = categories.flatMap((category) => category.projects.map((project) => project.id))
    const baseName = `New ${selectedCategory.label} Project`
    const nextId = ensureUniqueStringId(existingIds, baseName, 'project')
    const nextProject = {
      id: nextId,
      name: baseName,
      windowTitle: baseName,
      description: '',
      technologies: [],
      githubUrl: 'https://github.com/SuCH-CHAoS',
      githubLabel: 'Open repository',
      repositoryNote: '',
      screenshots: [],
      hotlineOpen: `Opened ${selectedCategory.label} project: ${baseName}.`
    }

    onChange(appendArrayItemAtPath(content, [
      'applications',
      'categories',
      selectedCategoryIndex,
      'projects'
    ], nextProject))
    setSelectedProjectId(nextProject.id)
    onStatusChange?.(`${nextProject.name} added to ${selectedCategory.label}.`)
  }

  const addCategory = () => {
    const nextId = ensureUniqueStringId(categories.map((category) => category.id), 'new-category', 'category')
    const nextCategory = {
      id: nextId,
      label: 'New Category',
      summary: '',
      projects: []
    }

    onChange(appendArrayItemAtPath(content, ['applications', 'categories'], nextCategory))
    setSelectedCategoryId(nextCategory.id)
    setSelectedProjectId('')
    onStatusChange?.(`${nextCategory.label} added.`)
  }

  const deleteCategory = () => {
    if (!selectedCategory || selectedCategoryIndex < 0) return

    if (
      selectedCategory.projects.length > 0
      && !window.confirm(`Delete ${selectedCategory.label} and its ${selectedCategory.projects.length} project(s)?`)
    ) {
      return
    }

    const remainingCategories = categories.filter((_, index) => index !== selectedCategoryIndex)
    onChange(removeArrayItemAtPath(content, ['applications', 'categories'], selectedCategoryIndex))
    setSelectedCategoryId(remainingCategories[0]?.id ?? '')
    setSelectedProjectId('')
    onStatusChange?.(`${selectedCategory.label} removed.`)
  }

  const duplicateProject = () => {
    if (!selectedProject) return

    const existingIds = categories.flatMap((category) => category.projects.map((project) => project.id))
    const copyName = `${selectedProject.name} Copy`
    const nextProject = {
      ...cloneJsonValue(selectedProject),
      id: ensureUniqueStringId(existingIds, copyName, 'project-copy'),
      name: copyName,
      windowTitle: `${selectedProject.windowTitle} Copy`
    }

    onChange(appendArrayItemAtPath(content, [
      'applications',
      'categories',
      selectedCategoryIndex,
      'projects'
    ], nextProject))
    setSelectedProjectId(nextProject.id)
    onStatusChange?.(`${nextProject.name} duplicated.`)
  }

  const deleteProject = () => {
    if (!selectedProject || selectedProjectIndex < 0) return
    if (!window.confirm(`Delete ${selectedProject.name} from this category? Save All to publish the removal.`)) return

    const remainingProjects = selectedCategory.projects.filter((_, index) => index !== selectedProjectIndex)
    onChange(removeArrayItemAtPath(content, [
      'applications',
      'categories',
      selectedCategoryIndex,
      'projects'
    ], selectedProjectIndex))
    setSelectedProjectId(remainingProjects[0]?.id ?? '')
    onStatusChange?.(`${selectedProject.name} removed.`)
  }

  return (
    <div className="admin-structured-layout">
      <ItemNavigator
        title="Applications"
        caption={`${categories.length} categories`}
        items={categories.map((category) => ({
          id: category.id,
          title: category.label,
          meta: `${category.projects.length} project(s)`
        }))}
        selectedId={resolvedCategoryId}
        onSelect={setSelectedCategoryId}
        actions={(
          <>
            <button type="button" className="admin-mini-button" onClick={addCategory}>Add Category</button>
            <button type="button" className="admin-mini-button" onClick={deleteCategory} disabled={!selectedCategory}>Delete Category</button>
          </>
        )}
        secondaryTitle="Projects"
        secondaryItems={(selectedCategory?.projects ?? []).map((project) => ({
          id: project.id,
          title: project.name,
          meta: project.windowTitle
        }))}
        secondarySelectedId={resolvedProjectId}
        onSecondarySelect={setSelectedProjectId}
        secondaryActions={selectedCategory ? (
          <>
            <button type="button" className="admin-mini-button" onClick={addProject}>Add</button>
            <button type="button" className="admin-mini-button" onClick={duplicateProject} disabled={!selectedProject}>Duplicate</button>
            <button type="button" className="admin-mini-button" onClick={deleteProject} disabled={!selectedProject}>Delete</button>
          </>
        ) : null}
      />

      <div className="admin-structured-form">
        <div className="admin-pane-titlebar">
          <span>{selectedProject ? selectedProject.name : (selectedCategory?.label ?? 'Applications')}</span>
          <span className="admin-pane-caption">Applications editor</span>
        </div>

        <div className="admin-structured-surface">
          {selectedCategory ? (
          <div className="admin-form-stack">
            <fieldset className="admin-groupbox">
              <legend>Category</legend>
              <div className="admin-field-grid">
                <TextInput
                  label="Category Label"
                  value={selectedCategory.label}
                  onChange={(value) => updateCategoryField('label', value)}
                />
                <TextInput
                  label="Category ID"
                  value={selectedCategory.id}
                  onChange={() => {}}
                  readOnly
                  hint="Created automatically for each category."
                />
              </div>
              <TextAreaInput
                label="Summary"
                value={selectedCategory.summary}
                onChange={(value) => updateCategoryField('summary', value)}
                rows={3}
              />
            </fieldset>

            {selectedProject ? (
              <>
                <RepositoryImport
                  key={`${selectedCategory.id}:${selectedProject.id}`}
                  project={selectedProject}
                  kind="applications"
                  onApply={project => onChange(setValueAtPath(content, ['applications', 'categories', selectedCategoryIndex, 'projects', selectedProjectIndex], project))}
                  onStatusChange={onStatusChange}
                />
                <fieldset className="admin-groupbox">
                  <legend>Project Identity</legend>
                  <div className="admin-field-grid">
                    <TextInput
                      label="Project ID"
                      value={selectedProject.id}
                      onChange={() => {}}
                      readOnly
                    />
                    <TextInput
                      label="Window Title"
                      value={selectedProject.windowTitle}
                      onChange={(value) => updateProjectField('windowTitle', value)}
                    />
                    <TextInput
                      label="Project Name"
                      value={selectedProject.name}
                      onChange={(value) => updateProjectField('name', value)}
                    />
                    <AssetInput
                      label="Project Icon"
                      value={selectedProject.icon ?? ''}
                      onChange={(value) => updateProjectField('icon', value || undefined)}
                      folder={`applications/${selectedCategory.id}`}
                      hint="Optional public path. Leave blank to use the shared folder icon."
                    />
                  </div>
                </fieldset>

                <TextAreaInput
                  label="Description"
                  value={selectedProject.description}
                  onChange={(value) => updateProjectField('description', value)}
                  rows={6}
                />

                <fieldset className="admin-groupbox">
                  <legend>Repository</legend>
                  <div className="admin-field-grid">
                    <TextInput
                      label="GitHub URL"
                      value={selectedProject.githubUrl}
                      onChange={(value) => updateProjectField('githubUrl', value)}
                    />
                    <TextInput
                      label="GitHub Label"
                      value={selectedProject.githubLabel}
                      onChange={(value) => updateProjectField('githubLabel', value)}
                    />
                    <TextInput label="Live / Demo URL" value={selectedProject.homepageUrl} onChange={value => updateProjectField('homepageUrl', value)} />
                    <TextInput
                      label="Hotline Open Line"
                      value={selectedProject.hotlineOpen}
                      onChange={(value) => updateProjectField('hotlineOpen', value)}
                    />
                  </div>
                  <TextAreaInput
                    label="Repository Note"
                    value={selectedProject.repositoryNote}
                    onChange={(value) => updateProjectField('repositoryNote', value)}
                    rows={4}
                  />
                </fieldset>

                <ListEditor
                  label="Technologies"
                  items={selectedProject.technologies}
                  onAdd={() => updateProjectArray('technologies', [...selectedProject.technologies, ''])}
                  onRemove={(index) => updateProjectArray(
                    'technologies',
                    selectedProject.technologies.filter((_, itemIndex) => itemIndex !== index)
                  )}
                  onUpdate={(index, value) => updateProjectArray(
                    'technologies',
                    selectedProject.technologies.map((item, itemIndex) => (
                      itemIndex === index ? value : item
                    ))
                  )}
                  addLabel="Add Technology"
                />

                <ScreenshotListEditor
                  screenshots={selectedProject.screenshots ?? []}
                  onAdd={() => {
                    const existingIds = (selectedProject.screenshots ?? []).map((item) => item.id)
                    const nextId = ensureUniqueStringId(existingIds, `${selectedProject.id}-preview`, 'preview')
                    updateProjectArray('screenshots', [
                      ...(selectedProject.screenshots ?? []),
                      {
                        id: nextId,
                        title: 'New Preview',
                        caption: '',
                        tone: 'blue',
                        layout: 'dashboard'
                      }
                    ])
                  }}
                  onRemove={(index) => updateProjectArray(
                    'screenshots',
                    (selectedProject.screenshots ?? []).filter((_, itemIndex) => itemIndex !== index)
                  )}
                  onChange={(index, nextScreenshot) => updateProjectArray(
                    'screenshots',
                    (selectedProject.screenshots ?? []).map((item, itemIndex) => (
                      itemIndex === index ? nextScreenshot : item
                    ))
                  )}
                />
              </>
            ) : (
              <div className="admin-empty-panel">This category has no projects yet. Use Add to create one.</div>
            )}
          </div>
          ) : (
            <div className="admin-empty-panel">No application categories available. Use Add Category to create one.</div>
          )}
        </div>
      </div>
    </div>
  )
}

function ShellCollectionEditor({
  content,
  collectionKey,
  onChange,
  onStatusChange
}) {
  const projects = content.shell[collectionKey]
  const [selectedProjectId, setSelectedProjectId] = useState(projects[0]?.id ?? '')
  const resolvedProjectId = projects.some((project) => project.id === selectedProjectId)
    ? selectedProjectId
    : (projects[0]?.id ?? '')
  const selectedProjectIndex = projects.findIndex((project) => project.id === resolvedProjectId)
  const selectedProject = projects[selectedProjectIndex] ?? null
  const collectionLabel = collectionKey === 'projects' ? 'Shell' : 'Networking'
  const projectKind = collectionKey === 'projects' ? 'projects' : 'networking'

  const updateProjectField = (field, value) => {
    if (selectedProjectIndex < 0) return
    onChange(setValueAtPath(content, ['shell', collectionKey, selectedProjectIndex, field], value))
  }

  const updateHighlights = (nextHighlights) => {
    if (selectedProjectIndex < 0) return
    onChange(setValueAtPath(content, ['shell', collectionKey, selectedProjectIndex, 'highlights'], nextHighlights))
  }

  const addProject = () => {
    const nextId = getNextNumericId(projects)
    const baseName = collectionKey === 'projects'
      ? `New Shell Project ${nextId}`
      : `New Networking Project ${nextId}`
    const nextProject = {
      id: nextId,
      kind: projectKind,
      title: baseName,
      windowTitle: baseName,
      stack: '',
      intro: '',
      details: '',
      highlights: [],
      hotlineOpen: `Opened ${collectionLabel.toLowerCase()} project ${nextId}: ${baseName}.`
    }

    onChange(appendArrayItemAtPath(content, ['shell', collectionKey], nextProject))
    setSelectedProjectId(nextProject.id)
    onStatusChange?.(`${baseName} added.`)
  }

  const duplicateProject = () => {
    if (!selectedProject) return

    const nextId = getNextNumericId(projects)
    const nextProject = {
      ...cloneJsonValue(selectedProject),
      id: nextId,
      title: `${selectedProject.title} Copy`,
      windowTitle: `${selectedProject.windowTitle} Copy`
    }

    onChange(appendArrayItemAtPath(content, ['shell', collectionKey], nextProject))
    setSelectedProjectId(nextProject.id)
    onStatusChange?.(`${nextProject.title} duplicated.`)
  }

  const deleteProject = () => {
    if (!selectedProject || selectedProjectIndex < 0) return
    if (!window.confirm(`Delete ${selectedProject.title}? Save All to publish the removal.`)) return

    const remainingProjects = projects.filter((_, index) => index !== selectedProjectIndex)
    onChange(removeArrayItemAtPath(content, ['shell', collectionKey], selectedProjectIndex))
    setSelectedProjectId(remainingProjects[0]?.id ?? '')
    onStatusChange?.(`${selectedProject.title} removed.`)
  }

  return (
    <div className="admin-structured-layout">
      <ItemNavigator
        title={collectionLabel}
        caption={`${projects.length} project(s)`}
        items={projects.map((project) => ({
          id: project.id,
          title: project.title,
          meta: `ID ${project.id}`
        }))}
        selectedId={resolvedProjectId}
        onSelect={setSelectedProjectId}
        actions={(
          <>
            <button type="button" className="admin-mini-button" onClick={addProject}>Add</button>
            <button type="button" className="admin-mini-button" onClick={duplicateProject} disabled={!selectedProject}>Duplicate</button>
            <button type="button" className="admin-mini-button" onClick={deleteProject} disabled={!selectedProject}>Delete</button>
          </>
        )}
      />

      <div className="admin-structured-form">
        <div className="admin-pane-titlebar">
          <span>{selectedProject ? selectedProject.title : collectionLabel}</span>
          <span className="admin-pane-caption">Terminal project editor</span>
        </div>

        <div className="admin-structured-surface">
          {selectedProject ? (
            <div className="admin-form-stack">
              <RepositoryImport
                key={selectedProject.id}
                project={selectedProject}
                kind="shell"
                onApply={project => onChange(setValueAtPath(content, ['shell', collectionKey, selectedProjectIndex], project))}
                onStatusChange={onStatusChange}
              />
              <fieldset className="admin-groupbox">
                <legend>Project Identity</legend>
                <div className="admin-field-grid">
                  <TextInput label="Terminal ID" value={String(selectedProject.id)} onChange={() => {}} readOnly />
                  <TextInput label="Kind" value={selectedProject.kind} onChange={() => {}} readOnly />
                  <TextInput
                    label="Title"
                    value={selectedProject.title}
                    onChange={(value) => updateProjectField('title', value)}
                  />
                  <TextInput
                    label="Window Title"
                    value={selectedProject.windowTitle}
                    onChange={(value) => updateProjectField('windowTitle', value)}
                  />
                  <TextInput
                    label="Stack"
                    value={selectedProject.stack}
                    onChange={(value) => updateProjectField('stack', value)}
                  />
                  <TextInput label="GitHub URL" value={selectedProject.githubUrl} onChange={value => updateProjectField('githubUrl', value)} />
                  <TextInput label="Live / Demo URL" value={selectedProject.homepageUrl} onChange={value => updateProjectField('homepageUrl', value)} />
                  <AssetInput
                    label="Project Visual"
                    value={selectedProject.imagePath ?? ''}
                    onChange={(value) => updateProjectField('imagePath', value || undefined)}
                    folder="shell/projects"
                    accept={PROJECT_VISUAL_ACCEPT}
                    hint="GIF, animated WebP/APNG, PNG, JPEG, AVIF, or a script-free animated SVG. Without artwork, the terminal shows a plain information panel."
                  />
                </div>
                <TextInput
                  label="Hotline Open Line"
                  value={selectedProject.hotlineOpen}
                  onChange={(value) => updateProjectField('hotlineOpen', value)}
                />
              </fieldset>

              <div className="admin-repository-visual"><div className="admin-pane-titlebar">PROJECT://VISUAL_PREVIEW</div><ProjectVisual imagePath={selectedProject.imagePath} title={selectedProject.title} /></div>

              <TextAreaInput
                label="Intro"
                value={selectedProject.intro}
                onChange={(value) => updateProjectField('intro', value)}
                rows={5}
              />

              <TextAreaInput
                label="Details"
                value={selectedProject.details}
                onChange={(value) => updateProjectField('details', value)}
                rows={5}
              />

              <ListEditor
                label="Highlights"
                items={selectedProject.highlights}
                onAdd={() => updateHighlights([...selectedProject.highlights, ''])}
                onRemove={(index) => updateHighlights(
                  selectedProject.highlights.filter((_, itemIndex) => itemIndex !== index)
                )}
                onUpdate={(index, value) => updateHighlights(
                  selectedProject.highlights.map((item, itemIndex) => (
                    itemIndex === index ? value : item
                  ))
                )}
                addLabel="Add Highlight"
                multiline
              />
            </div>
          ) : (
            <div className="admin-empty-panel">No terminal projects yet. Use Add to create one.</div>
          )}
        </div>
      </div>
    </div>
  )
}

function ArcadeProjectsEditor({
  content,
  onChange,
  onStatusChange
}) {
  const arcade = content.arcade
  const projects = arcade.projects
  const zones = Object.entries(arcade.zoneLabels).map(([id, label]) => ({ id, label }))
  const [selectedZoneId, setSelectedZoneId] = useState(zones[0]?.id ?? '')
  const resolvedZoneId = zones.some((zone) => zone.id === selectedZoneId)
    ? selectedZoneId
    : (zones[0]?.id ?? '')
  const selectedZone = zones.find((zone) => zone.id === resolvedZoneId) ?? null
  const zoneProjects = projects.filter((project) => project.zone === resolvedZoneId)
  const [selectedProjectId, setSelectedProjectId] = useState(zoneProjects[0]?.id ?? '')
  const resolvedProjectId = zoneProjects.some((project) => project.id === selectedProjectId)
    ? selectedProjectId
    : (zoneProjects[0]?.id ?? '')
  const selectedProjectIndex = projects.findIndex((project) => project.id === resolvedProjectId)
  const selectedProject = projects[selectedProjectIndex] ?? null

  if (!selectedZone) {
    return <div className="admin-empty-panel">No arcade zones available.</div>
  }

  const updateProjectField = (field, value) => {
    if (!selectedProject || selectedProjectIndex < 0) return
    onChange(setValueAtPath(content, ['arcade', 'projects', selectedProjectIndex, field], value))
  }

  const updateProjectArray = (field, nextItems) => {
    if (!selectedProject || selectedProjectIndex < 0) return
    onChange(setValueAtPath(content, ['arcade', 'projects', selectedProjectIndex, field], nextItems))
  }

  const addProject = () => {
    const baseName = `New ${selectedZone.label} Project`
    const nextId = ensureUniqueStringId(projects.map((project) => project.id), baseName, 'arcade-project')
    const nextProject = {
      id: nextId,
      zone: resolvedZoneId,
      thumb: 'runner',
      anim: 'anim-runner',
      title: baseName,
      type: '',
      engine: '',
      platforms: [],
      objective: '',
      narrative: '',
      technical: [],
      hotline: [`${baseName} loaded.`],
      hotlineHover: `${baseName} highlighted.`
    }

    onChange(appendArrayItemAtPath(content, ['arcade', 'projects'], nextProject))
    setSelectedProjectId(nextProject.id)
    onStatusChange?.(`${nextProject.title} added to ${selectedZone.label}.`)
  }

  const duplicateProject = () => {
    if (!selectedProject) return

    const copyName = `${selectedProject.title} Copy`
    const nextProject = {
      ...cloneJsonValue(selectedProject),
      id: ensureUniqueStringId(projects.map((project) => project.id), copyName, 'arcade-project-copy'),
      title: copyName
    }

    onChange(appendArrayItemAtPath(content, ['arcade', 'projects'], nextProject))
    setSelectedProjectId(nextProject.id)
    onStatusChange?.(`${nextProject.title} duplicated.`)
  }

  const deleteProject = () => {
    if (!selectedProject || selectedProjectIndex < 0) return
    if (!window.confirm(`Delete ${selectedProject.title}? Save All to publish the removal.`)) return

    const remainingZoneProjects = zoneProjects.filter((project) => project.id !== selectedProject.id)
    onChange(removeArrayItemAtPath(content, ['arcade', 'projects'], selectedProjectIndex))
    setSelectedProjectId(remainingZoneProjects[0]?.id ?? '')
    onStatusChange?.(`${selectedProject.title} removed.`)
  }

  return (
    <div className="admin-structured-layout">
      <ItemNavigator
        title="Arcade"
        caption={`${zones.length} zones`}
        items={zones.map((zone) => ({
          id: zone.id,
          title: zone.label,
          meta: `${projects.filter((project) => project.zone === zone.id).length} project(s)`
        }))}
        selectedId={resolvedZoneId}
        onSelect={setSelectedZoneId}
        secondaryTitle="Projects"
        secondaryItems={zoneProjects.map((project) => ({
          id: project.id,
          title: project.title,
          meta: project.type
        }))}
        secondarySelectedId={resolvedProjectId}
        onSecondarySelect={setSelectedProjectId}
        secondaryActions={(
          <>
            <button type="button" className="admin-mini-button" onClick={addProject}>Add</button>
            <button type="button" className="admin-mini-button" onClick={duplicateProject} disabled={!selectedProject}>Duplicate</button>
            <button type="button" className="admin-mini-button" onClick={deleteProject} disabled={!selectedProject}>Delete</button>
          </>
        )}
      />

      <div className="admin-structured-form">
        <div className="admin-pane-titlebar">
          <span>{selectedProject ? selectedProject.title : selectedZone.label}</span>
          <span className="admin-pane-caption">Arcade project editor</span>
        </div>

        <div className="admin-structured-surface">
          {selectedProject ? (
            <div className="admin-form-stack">
              <RepositoryImport
                key={selectedProject.id}
                project={selectedProject}
                kind="arcade"
                onApply={project => onChange(setValueAtPath(content, ['arcade', 'projects', selectedProjectIndex], project))}
                onStatusChange={onStatusChange}
              />
              <fieldset className="admin-groupbox">
                <legend>Project Identity</legend>
                <div className="admin-field-grid">
                  <TextInput label="Project ID" value={selectedProject.id} onChange={() => {}} readOnly />
                  <SelectInput
                    label="Zone"
                    value={selectedProject.zone}
                    onChange={(value) => updateProjectField('zone', value)}
                    options={zones.map((zone) => ({ value: zone.id, label: zone.label }))}
                  />
                  <TextInput
                    label="Title"
                    value={selectedProject.title}
                    onChange={(value) => updateProjectField('title', value)}
                  />
                  <TextInput
                    label="Type"
                    value={selectedProject.type}
                    onChange={(value) => updateProjectField('type', value)}
                  />
                  <TextInput
                    label="Engine"
                    value={selectedProject.engine}
                    onChange={(value) => updateProjectField('engine', value)}
                  />
                  <TextInput label="GitHub URL" value={selectedProject.githubUrl} onChange={value => updateProjectField('githubUrl', value)} />
                  <TextInput label="Live / Demo URL" value={selectedProject.homepageUrl} onChange={value => updateProjectField('homepageUrl', value)} />
                  <TextInput
                    label="Pixel Thumb Key"
                    value={selectedProject.thumb}
                    onChange={(value) => updateProjectField('thumb', value)}
                    hint="Fallback key used when Custom Thumb Image is blank."
                  />
                  <TextInput
                    label="Thumb Animation"
                    value={selectedProject.anim}
                    onChange={(value) => updateProjectField('anim', value)}
                  />
                  <AssetInput
                    label="Custom Thumb Image"
                    value={selectedProject.imagePath ?? ''}
                    onChange={(value) => updateProjectField('imagePath', value || undefined)}
                    folder="arcade/projects"
                    accept={PROJECT_VISUAL_ACCEPT}
                    hint={PUBLIC_ASSET_HINT}
                  />
                </div>
                <TextInput
                  label="Hover Hotline"
                  value={selectedProject.hotlineHover}
                  onChange={(value) => updateProjectField('hotlineHover', value)}
                />
              </fieldset>

              <TextAreaInput
                label="Objective"
                value={selectedProject.objective}
                onChange={(value) => updateProjectField('objective', value)}
                rows={5}
              />

              <TextAreaInput
                label="Narrative"
                value={selectedProject.narrative}
                onChange={(value) => updateProjectField('narrative', value)}
                rows={5}
              />

              <div className="admin-two-column-layout">
                <ListEditor
                  label="Platforms"
                  items={selectedProject.platforms}
                  onAdd={() => updateProjectArray('platforms', [...selectedProject.platforms, ''])}
                  onRemove={(index) => updateProjectArray(
                    'platforms',
                    selectedProject.platforms.filter((_, itemIndex) => itemIndex !== index)
                  )}
                  onUpdate={(index, value) => updateProjectArray(
                    'platforms',
                    selectedProject.platforms.map((item, itemIndex) => (
                      itemIndex === index ? value : item
                    ))
                  )}
                  addLabel="Add Platform"
                />

                <ListEditor
                  label="Technical Focus"
                  items={selectedProject.technical}
                  onAdd={() => updateProjectArray('technical', [...selectedProject.technical, ''])}
                  onRemove={(index) => updateProjectArray(
                    'technical',
                    selectedProject.technical.filter((_, itemIndex) => itemIndex !== index)
                  )}
                  onUpdate={(index, value) => updateProjectArray(
                    'technical',
                    selectedProject.technical.map((item, itemIndex) => (
                      itemIndex === index ? value : item
                    ))
                  )}
                  addLabel="Add Technical Line"
                  multiline
                />
              </div>

              <ListEditor
                label="Hotline Lines"
                items={selectedProject.hotline}
                onAdd={() => updateProjectArray('hotline', [...selectedProject.hotline, ''])}
                onRemove={(index) => updateProjectArray(
                  'hotline',
                  selectedProject.hotline.filter((_, itemIndex) => itemIndex !== index)
                )}
                onUpdate={(index, value) => updateProjectArray(
                  'hotline',
                  selectedProject.hotline.map((item, itemIndex) => (
                    itemIndex === index ? value : item
                  ))
                )}
                addLabel="Add Hotline Line"
                multiline
              />
            </div>
          ) : (
            <div className="admin-empty-panel">This zone has no projects yet. Use Add to create one.</div>
          )}
        </div>
      </div>
    </div>
  )
}

function StructuredSectionEditor({
  sectionId,
  content,
  onChange,
  onStatusChange
}) {
  if (sectionId === 'preferences') return <PreferencesEditor content={content} onChange={onChange} />
  const contentPaths = {
    'shell-root': ['shell'], 'arcade-root': ['arcade'],
    'shell-eggs': ['shell', 'terminalEasterEggs'], 'shell-aliases': ['shell', 'easterEggAliases']
  }
  if (contentPaths[sectionId]) return <ContentFieldsEditor content={content} path={contentPaths[sectionId]} onChange={onChange} />
  if (sectionId === 'desktop') {
    return <DesktopEditor content={content} onChange={onChange} />
  }

  if (sectionId === 'about') {
    return <AboutEditor content={content} onChange={onChange} />
  }

  if (sectionId === 'socials') {
    return <SocialsEditor content={content} onChange={onChange} />
  }

  if (sectionId === 'applications-root') {
    return <ApplicationsRootEditor content={content} onChange={onChange} />
  }

  if (sectionId === 'applications-projects') {
    return (
      <ApplicationsProjectsEditor
        content={content}
        onChange={onChange}
        onStatusChange={onStatusChange}
      />
    )
  }

  if (sectionId === 'shell-projects') {
    return (
      <ShellCollectionEditor
        content={content}
        collectionKey="projects"
        onChange={onChange}
        onStatusChange={onStatusChange}
      />
    )
  }

  if (sectionId === 'shell-networking') {
    return (
      <ShellCollectionEditor
        content={content}
        collectionKey="networkingProjects"
        onChange={onChange}
        onStatusChange={onStatusChange}
      />
    )
  }

  if (sectionId === 'arcade-projects') {
    return (
      <ArcadeProjectsEditor
        content={content}
        onChange={onChange}
        onStatusChange={onStatusChange}
      />
    )
  }

  return null
}

export default StructuredSectionEditor
