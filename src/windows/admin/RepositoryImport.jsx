import { useContext, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { AdminEditorContext } from './AdminEditorContext'
import { applyRepositoryFields, buildRepositoryFields, shouldSelectImportedField } from '../../shared/repositoryImport'
import { loadRepository, loadRepositoryVisual } from '../../services/repositoryImport'
import { uploadWebsiteAsset } from '../../services/websiteContentRemote'
import ProjectVisual from '../../components/ProjectVisual'

const FIELD_LABELS = {
  name: 'Project name', title: 'Title', windowTitle: 'Window title', description: 'Description', technologies: 'Technologies',
  stack: 'Stack', intro: 'Intro', details: 'Details', highlights: 'Highlights', githubUrl: 'Repository link', homepageUrl: 'Live / demo link',
  engine: 'Engine', platforms: 'Platforms', objective: 'Objective', narrative: 'Narrative', technical: 'Technical focus',
  hotlineOpen: 'Phone opening line', hotline: 'Phone project lines', hotlineHover: 'Phone hover line'
}

export default function RepositoryImport({ project, kind, onApply, onStatusChange }) {
  const editor = useContext(AdminEditorContext)
  const fieldId = useId()
  const [url, setUrl] = useState(project.githubUrl ?? project.repositoryImport?.url ?? '')
  const [data, setData] = useState(null)
  const [selected, setSelected] = useState([])
  const [visualPath, setVisualPath] = useState('')
  const [visual, setVisual] = useState(null)
  const [busy, setBusy] = useState('')
  const [previewBusy, setPreviewBusy] = useState(false)
  const [error, setError] = useState('')
  const [visualError, setVisualError] = useState('')
  const [notice, setNotice] = useState('')
  const operationRef = useRef(null)
  const previewRef = useRef(null)
  const objectUrlRef = useRef('')
  const latestRef = useRef({ project, onApply, onStatusChange })
  useLayoutEffect(() => { latestRef.current = { project, onApply, onStatusChange } }, [project, onApply, onStatusChange])
  useEffect(() => () => {
    operationRef.current?.abort()
    previewRef.current?.abort()
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current)
  }, [])

  const reportError = (error, setter = setError) => {
    setter(error.message || 'Repository import failed. Your draft has not changed.')
    if (error.status === 401) editor?.onSessionExpired(error)
  }

  const clearPreview = () => {
    previewRef.current?.abort()
    previewRef.current = null
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current)
    objectUrlRef.current = ''
    setVisual(null)
    setVisualError('')
    setPreviewBusy(false)
  }

  const chooseVisual = async (repository, path) => {
    clearPreview()
    setVisualPath(path)
    const candidate = repository.visuals.find(item => item.path === path)
    if (!candidate) return
    const controller = new AbortController()
    previewRef.current = controller
    setPreviewBusy(true)
    try {
      const file = await loadRepositoryVisual(repository, candidate, { signal: controller.signal, token: editor?.token })
      if (controller.signal.aborted) return
      const objectUrl = URL.createObjectURL(file)
      objectUrlRef.current = objectUrl
      setVisual({ file, objectUrl, path })
    } catch (error) {
      if (!controller.signal.aborted) reportError(error, setVisualError)
    } finally {
      if (!controller.signal.aborted) setPreviewBusy(false)
    }
  }

  const importProject = async () => {
    operationRef.current?.abort()
    clearPreview()
    setData(null)
    setVisualPath('')
    setError('')
    setNotice('')
    const controller = new AbortController()
    operationRef.current = controller
    setBusy('reading')
    try {
      const result = await loadRepository(url, { signal: controller.signal, token: editor?.token })
      if (controller.signal.aborted) return
      const fields = buildRepositoryFields(result, kind)
      setData(result)
      setSelected(Object.keys(fields).filter(key => shouldSelectImportedField(latestRef.current.project, key)))
      const marked = result.visuals.find(item => item.marked)
      if (marked && shouldSelectImportedField(latestRef.current.project, kind === 'applications' ? 'screenshots' : 'imagePath')) void chooseVisual(result, marked.path)
    } catch (error) {
      if (!controller.signal.aborted) reportError(error)
    } finally {
      if (!controller.signal.aborted) setBusy('')
    }
  }

  const applyImport = async () => {
    if (!data || (visualPath && (!visual || previewBusy))) return
    const controller = new AbortController()
    operationRef.current = controller
    setBusy('applying')
    setError('')
    editor?.onUploadChange(1)
    try {
      let imagePath
      if (visualPath) imagePath = await uploadWebsiteAsset(visual.file, `${kind}/repository`, { signal: controller.signal, token: editor?.token })
      if (controller.signal.aborted) return
      const nextProject = applyRepositoryFields(latestRef.current.project, buildRepositoryFields(data, kind), selected, data, imagePath, kind)
      latestRef.current.onApply(nextProject)
      latestRef.current.onStatusChange?.('Repository fields applied to the draft. Review them, then use Save All to publish.')
      setNotice('Imported fields applied. You can edit them below.')
      setData(null)
      clearPreview()
      setVisualPath('')
    } catch (error) {
      if (!controller.signal.aborted) reportError(error)
    } finally {
      editor?.onUploadChange(-1)
      if (!controller.signal.aborted) setBusy('')
    }
  }

  const fields = data ? buildRepositoryFields(data, kind) : {}
  return (
    <fieldset className="admin-groupbox admin-repository-import" disabled={busy === 'applying'}>
      <legend>Import From GitHub</legend>
      <div className="admin-field"><label className="admin-field-label" htmlFor={fieldId}>Public repository URL</label>
        <div className="admin-asset-field">
          <input id={fieldId} className="admin-field-input" type="url" value={url} placeholder="https://github.com/owner/project" onChange={event => {
            operationRef.current?.abort(); clearPreview(); setBusy(''); setUrl(event.target.value); setData(null); setVisualPath(''); setError(''); setNotice('')
          }} />
          <button className="admin-mini-button" type="button" disabled={Boolean(busy) || !url.trim()} onClick={importProject}>{busy === 'reading' ? 'Reading...' : project.repositoryImport ? 'Refresh From Repository' : 'Import'}</button>
        </div>
      </div>
      <p className="admin-field-hint">Import into a draft, review, then Save All. Nothing is published automatically. IDs and categories stay unchanged.</p>
      {error && <p className="admin-repository-error" role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {data && <div className="admin-repository-review">
        <p className="admin-field-hint">Commit {data.commit.slice(0, 8)}. Select fields to replace. On refresh, manually changed fields start unchecked. Missing fields are never cleared.</p>
        {data.warnings.map(warning => <p className="admin-field-hint" key={warning}>{warning}</p>)}
        <fieldset className="admin-groupbox"><legend>Fields To Apply</legend>
          <div className="admin-repository-fields">{Object.entries(fields).map(([key, value]) => <label className="admin-repository-field" key={key}>
            <span><input type="checkbox" aria-label={FIELD_LABELS[key] ?? key} checked={selected.includes(key)} onChange={event => setSelected(previous => event.target.checked ? [...previous, key] : previous.filter(item => item !== key))} /> {FIELD_LABELS[key] ?? key}</span>
            <span className="admin-repository-value">{Array.isArray(value) ? value.join('\n') : value}</span>
          </label>)}</div>
        </fieldset>
        <div className="admin-field"><label className="admin-field-label" htmlFor={`${fieldId}-visual`}>README visual</label>
          <select id={`${fieldId}-visual`} className="admin-field-select" value={visualPath} onChange={event => void chooseVisual(data, event.target.value)}>
            <option value="">Keep the current visual</option>
            {data.visuals.map(item => <option key={item.path} value={item.path}>{item.marked ? 'CHAoS preview: ' : ''}{item.path}</option>)}
          </select>
        </div>
        {previewBusy && <p role="status">Loading visual preview...</p>}
        {visualError && <p className="admin-repository-error" role="alert">{visualError} Choose another visual, or keep the current one.</p>}
        {visual && <div className="admin-repository-visual"><div className="admin-pane-titlebar">PROJECT://VISUAL_PREVIEW</div><ProjectVisual imagePath={visual.objectUrl} title={data.title} allowObjectUrl /></div>}
        <div className="admin-inline-actions">
          <button className="admin-toolbar-button" type="button" disabled={Boolean(busy) || previewBusy || (!selected.length && !visualPath) || Boolean(visualPath && !visual)} onClick={applyImport}>{busy === 'applying' ? 'Applying...' : 'Apply Selected To Draft'}</button>
          <button className="admin-mini-button" type="button" onClick={() => { clearPreview(); setData(null); setVisualPath('') }}>Cancel Import</button>
        </div>
      </div>}
    </fieldset>
  )
}
