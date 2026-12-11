import { useContext, useEffect, useRef, useState } from 'react'
import { uploadWebsiteAsset } from '../../services/websiteContentRemote'
import { PUBLIC_ASSET_HINT } from './editorUtils'
import { AdminEditorContext } from './AdminEditorContext'
import { PROJECT_VISUAL_ACCEPT } from '../../shared/projectVisual'

const APPLICATION_PREVIEW_TONES = [
  'teal',
  'amber',
  'blue',
  'green',
  'rose',
  'violet',
  'navy',
  'slate'
]

const APPLICATION_PREVIEW_LAYOUTS = [
  'dashboard',
  'control',
  'editor',
  'kanban',
  'mobile',
  'desktop',
  'utility'
]

function Field({
  label,
  children,
  hint,
  hintClassName = ''
}) {
  return (
    <label className="admin-field">
      <span className="admin-field-label">{label}</span>
      {children}
      {hint ? <span className={`admin-field-hint ${hintClassName}`.trim()}>{hint}</span> : null}
    </label>
  )
}

export function TextInput({
  label,
  value,
  onChange,
  placeholder = '',
  hint = '',
  readOnly = false,
  type = 'text'
}) {
  return (
    <Field label={label} hint={hint}>
      <input
        aria-label={label}
        type={type}
        className="admin-field-input"
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        readOnly={readOnly}
      />
    </Field>
  )
}

export function AssetInput({
  label,
  value,
  onChange,
  hint = PUBLIC_ASSET_HINT,
  folder = 'website',
  accept = 'image/png,image/apng,image/jpeg,image/gif,image/webp,image/avif,image/x-icon,.png,.apng,.jpg,.jpeg,.gif,.webp,.avif,.ico',
  allowDocuments = false
}) {
  const fileInputRef = useRef(null)
  const uploadRef = useRef(null)
  const editor = useContext(AdminEditorContext)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')

  useEffect(() => () => uploadRef.current?.abort(), [])

  const handleUpload = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || uploadRef.current) return

    const controller = new AbortController()
    uploadRef.current = controller
    editor?.onUploadChange(1)
    setUploading(true)
    setUploadError('')
    try {
      const publicUrl = await uploadWebsiteAsset(file, folder, { signal: controller.signal, token: editor?.token })
      if (!controller.signal.aborted) onChange(publicUrl)
    } catch (error) {
      if (!controller.signal.aborted) {
        setUploadError(error instanceof Error ? error.message : 'File upload failed.')
        if (error.status === 401) editor?.onSessionExpired(error)
      }
    } finally {
      uploadRef.current = null
      editor?.onUploadChange(-1)
      if (!controller.signal.aborted) setUploading(false)
    }
  }

  return (
    <Field
      label={label}
      hint={uploadError || hint}
      hintClassName={uploadError ? 'is-error' : ''}
    >
      <div className="admin-asset-field">
        <input
          aria-label={label}
          className="admin-field-input"
          value={value ?? ''}
          onChange={(event) => onChange(event.target.value)}
          placeholder="Paste a URL or upload a file"
          disabled={uploading}
        />
        <input
          ref={fileInputRef}
          className="admin-asset-file-input"
          type="file"
          accept={allowDocuments ? `${accept},application/pdf,.doc,.docx` : accept}
          onChange={handleUpload}
          tabIndex={-1}
          aria-hidden="true"
        />
        <button
          className="admin-mini-button"
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
        >
          {uploading ? 'Uploading...' : 'Upload'}
        </button>
      </div>
    </Field>
  )
}

export function TextAreaInput({
  label,
  value,
  onChange,
  placeholder = '',
  rows = 4
}) {
  return (
    <Field label={label}>
      <textarea
        aria-label={label}
        className="admin-field-textarea"
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        rows={rows}
      />
    </Field>
  )
}

export function SelectInput({
  label,
  value,
  onChange,
  options
}) {
  return (
    <Field label={label}>
      <select
        aria-label={label}
        className="admin-field-select"
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </Field>
  )
}

export function ListEditor({
  label,
  items,
  onAdd,
  onRemove,
  onUpdate,
  addLabel = 'Add Item',
  multiline = false,
  placeholder = ''
}) {
  return (
    <fieldset className="admin-groupbox">
      <legend>{label}</legend>

      <div className="admin-list-editor">
        {items.length === 0 ? (
          <div className="admin-list-empty">No items yet.</div>
        ) : null}

        {items.map((item, index) => (
          <div key={`${label}-${index}`} className="admin-list-item">
            <div className="admin-list-item-row">
              {multiline ? (
                <textarea
                  className="admin-field-textarea is-compact"
                  value={item}
                  onChange={(event) => onUpdate(index, event.target.value)}
                  placeholder={placeholder}
                  rows={2}
                />
              ) : (
                <input
                  className="admin-field-input"
                  value={item}
                  onChange={(event) => onUpdate(index, event.target.value)}
                  placeholder={placeholder}
                />
              )}

              <button
                type="button"
                className="admin-mini-button"
                onClick={() => onRemove(index)}
              >
                Remove
              </button>
            </div>
          </div>
        ))}

        <button
          type="button"
          className="admin-toolbar-button"
          onClick={onAdd}
        >
          {addLabel}
        </button>
      </div>
    </fieldset>
  )
}

export function KeyValueListEditor({
  label,
  items,
  onAdd,
  onRemove,
  onChange
}) {
  return (
    <fieldset className="admin-groupbox">
      <legend>{label}</legend>

      <div className="admin-list-editor">
        {items.length === 0 ? (
          <div className="admin-list-empty">No entries yet.</div>
        ) : null}

        {items.map((item, index) => (
          <div key={`${label}-${index}`} className="admin-list-item">
            <div className="admin-field-grid is-single-column">
              <TextInput
                label="Label"
                value={item.label}
                onChange={(value) => onChange(index, { ...item, label: value })}
              />
              <TextInput
                label="Value"
                value={item.value}
                onChange={(value) => onChange(index, { ...item, value })}
              />
            </div>

            <div className="admin-inline-actions">
              <button
                type="button"
                className="admin-mini-button"
                onClick={() => onRemove(index)}
              >
                Remove
              </button>
            </div>
          </div>
        ))}

        <button
          type="button"
          className="admin-toolbar-button"
          onClick={onAdd}
        >
          Add Row
        </button>
      </div>
    </fieldset>
  )
}

export function SocialLinksEditor({
  links,
  onAdd,
  onRemove,
  onChange
}) {
  return (
    <fieldset className="admin-groupbox">
      <legend>Links</legend>

      <div className="admin-list-editor">
        {links.length === 0 ? (
          <div className="admin-list-empty">No links yet.</div>
        ) : null}

        {links.map((link, index) => (
          <div key={`social-${index}`} className="admin-list-item">
            <div className="admin-field-grid">
              <TextInput
                label="ID"
                value={link.id}
                onChange={(value) => onChange(index, { ...link, id: value })}
              />
              <TextInput
                label="Label"
                value={link.label}
                onChange={(value) => onChange(index, { ...link, label: value })}
              />
              <TextInput
                label="URL / Href"
                value={link.href}
                onChange={(value) => onChange(index, { ...link, href: value })}
              />
              <TextInput
                label="Icon Key"
                value={link.iconKey}
                onChange={(value) => onChange(index, { ...link, iconKey: value })}
              />
              <AssetInput
                label="Custom Icon Path"
                value={link.iconPath ?? ''}
                onChange={(value) => onChange(index, { ...link, iconPath: value || undefined })}
                folder="socials"
                hint={PUBLIC_ASSET_HINT}
              />
            </div>

            <div className="admin-inline-actions">
              <button
                type="button"
                className="admin-mini-button"
                onClick={() => onRemove(index)}
              >
                Remove
              </button>
            </div>
          </div>
        ))}

        <button
          type="button"
          className="admin-toolbar-button"
          onClick={onAdd}
        >
          Add Link
        </button>
      </div>
    </fieldset>
  )
}

export function ScreenshotListEditor({
  screenshots,
  onAdd,
  onRemove,
  onChange
}) {
  return (
    <fieldset className="admin-groupbox">
      <legend>Preview Panels</legend>

      <div className="admin-list-editor">
        {screenshots.length === 0 ? (
          <div className="admin-list-empty">No preview panels yet.</div>
        ) : null}

        {screenshots.map((screenshot, index) => (
          <div key={`preview-${index}`} className="admin-list-item">
            <div className="admin-field-grid">
              <TextInput
                label="Preview ID"
                value={screenshot.id}
                onChange={(value) => onChange(index, { ...screenshot, id: value })}
              />
              <TextInput
                label="Title"
                value={screenshot.title}
                onChange={(value) => onChange(index, { ...screenshot, title: value })}
              />
              <SelectInput
                label="Tone"
                value={screenshot.tone}
                onChange={(value) => onChange(index, { ...screenshot, tone: value })}
                options={APPLICATION_PREVIEW_TONES.map((tone) => ({
                  value: tone,
                  label: tone
                }))}
              />
              <SelectInput
                label="Layout"
                value={screenshot.layout}
                onChange={(value) => onChange(index, { ...screenshot, layout: value })}
                options={APPLICATION_PREVIEW_LAYOUTS.map((layout) => ({
                  value: layout,
                  label: layout
                }))}
              />
              <AssetInput
                label="Image Path"
                value={screenshot.imagePath ?? screenshot.image ?? ''}
                onChange={(value) => onChange(index, { ...screenshot, imagePath: value || undefined })}
                folder="applications/previews"
                accept={PROJECT_VISUAL_ACCEPT}
                hint={PUBLIC_ASSET_HINT}
              />
            </div>

            <TextAreaInput
              label="Caption"
              value={screenshot.caption}
              onChange={(value) => onChange(index, { ...screenshot, caption: value })}
              rows={2}
            />

            <div className="admin-inline-actions">
              <button
                type="button"
                className="admin-mini-button"
                onClick={() => onRemove(index)}
              >
                Remove
              </button>
            </div>
          </div>
        ))}

        <button
          type="button"
          className="admin-toolbar-button"
          onClick={onAdd}
        >
          Add Preview
        </button>
      </div>
    </fieldset>
  )
}

export function ItemNavigator({
  title,
  caption,
  items,
  selectedId,
  onSelect,
  secondaryTitle,
  secondaryItems,
  secondarySelectedId,
  onSecondarySelect,
  actions,
  secondaryActions
}) {
  return (
    <div className="admin-structured-sidebar">
      <div className="admin-pane-titlebar">
        <span>{title}</span>
        <span className="admin-pane-caption">{caption}</span>
      </div>

      <div className="admin-structured-surface">
        {actions ? <div className="admin-inline-actions">{actions}</div> : null}

        <div className="admin-list-nav">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`admin-item-row ${selectedId === item.id ? 'is-selected' : ''}`.trim()}
              onClick={() => onSelect(item.id)}
            >
              <span className="admin-item-title">{item.title}</span>
              {item.meta ? <span className="admin-item-meta">{item.meta}</span> : null}
            </button>
          ))}
        </div>

        {secondaryItems ? (
          <>
            <div className="admin-subheading">{secondaryTitle}</div>
            {secondaryActions ? <div className="admin-inline-actions">{secondaryActions}</div> : null}
            <div className="admin-list-nav">
              {secondaryItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`admin-item-row ${secondarySelectedId === item.id ? 'is-selected' : ''}`.trim()}
                  onClick={() => onSecondarySelect(item.id)}
                >
                  <span className="admin-item-title">{item.title}</span>
                  {item.meta ? <span className="admin-item-meta">{item.meta}</span> : null}
                </button>
              ))}
            </div>
          </>
        ) : null}
      </div>
    </div>
  )
}
