import { useState } from 'react'
import { TextInput, TextAreaInput } from './EditorFields'
import { getValueAtPath, setValueAtPath } from './editorUtils'

const labelFor = key => String(key).replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[-_]/g, ' ')

// Render only expanded branches. Large collections do not mount hundreds of inputs.
function ContentField({ value, label, onChange }) {
  const [open, setOpen] = useState(false)
  if (typeof value === 'string') return value.includes('\n') || value.length > 100
    ? <TextAreaInput label={label} value={value} onChange={onChange} />
    : <TextInput label={label} value={value} onChange={onChange} />
  if (typeof value === 'number') return <TextInput label={label} type="number" value={value} onChange={next => { if (next !== '' && Number.isFinite(Number(next))) onChange(Number(next)) }} />
  if (typeof value === 'boolean') return <label className="admin-check-field"><input type="checkbox" checked={value} onChange={event => onChange(event.target.checked)} />{label}</label>
  if (!value || typeof value !== 'object') return <p>{label}: empty. Use Raw JSON to change this value's type.</p>
  const list = Array.isArray(value)
  const strings = list && value.every(item => typeof item === 'string')
  return (
    <details className="admin-content-branch" open={open} onToggle={event => setOpen(event.currentTarget.open)}>
      <summary>{label} <small>({Object.keys(value).length} {list ? 'items' : 'fields'})</small></summary>
      {open && <div className="admin-form-stack">
        {Object.entries(value).map(([key, item]) => <div key={key} className="admin-content-entry">
          <ContentField label={list ? `${label} ${Number(key) + 1}` : labelFor(key)} value={item} onChange={next => onChange(list ? value.map((entry, index) => index === Number(key) ? next : entry) : { ...value, [key]: next })} />
          {strings && <button className="admin-mini-button" type="button" aria-label={`Remove ${label} ${Number(key) + 1}`} onClick={() => {
            if (!item || window.confirm('Remove this line from the draft?')) onChange(value.filter((_, index) => index !== Number(key)))
          }}>Remove</button>}
        </div>)}
        {strings && <button className="admin-mini-button" type="button" onClick={() => onChange([...value, ''])}>Add line</button>}
      </div>}
    </details>
  )
}

const EXCLUDED_KEYS = {
  shell: ['projects', 'networkingProjects', 'pixelArtMaps', 'terminalEasterEggs', 'easterEggAliases'],
  arcade: ['projects']
}

export default function ContentFieldsEditor({ content, path, onChange }) {
  const source = getValueAtPath(content, path) ?? {}
  const excluded = path.length === 1 ? EXCLUDED_KEYS[path[0]] ?? [] : []
  return <div className="admin-form-stack">
    <p className="admin-field-hint">Open a group to edit its existing text and settings. IDs and command keys are preserved. Projects have their own guided sections; Raw JSON remains available for structural changes.</p>
    {Object.entries(source).filter(([key]) => !excluded.includes(key)).map(([key, value]) => (
      <ContentField key={key} value={value} label={labelFor(key)} onChange={next => onChange(setValueAtPath(content, [...path, key], next))} />
    ))}
  </div>
}
