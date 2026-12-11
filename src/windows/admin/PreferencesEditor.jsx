import { getSitePreferences, SITE_PREFERENCE_DEFAULTS } from '../../shared/sitePreferences'
import { setValueAtPath } from './editorUtils'
import { AssetInput, SelectInput, TextInput } from './EditorFields'

export default function PreferencesEditor({ content, onChange }) {
  const preferences = getSitePreferences(content)
  const update = (key, value) => onChange(setValueAtPath(content, ['desktop', 'preferences'], {
    ...preferences, ...content.desktop.preferences, [key]: value
  }))
  const toggle = (label, key, hint) => (
    <label className="admin-check-field">
      <input type="checkbox" checked={preferences[key]} onChange={event => update(key, event.target.checked)} />
      <span>{label}{hint && <small>{hint}</small>}</span>
    </label>
  )
  return (
    <div className="admin-form-stack">
      <p className="admin-editor-notice">Settings apply only after Save All. Startup changes appear on the next visit. Encounter themes keep their own artwork and colors.</p>
      <fieldset className="admin-groupbox">
        <legend>Display Properties</legend>
        <div className="admin-field-grid">
          <TextInput label="Desktop top color" type="color" value={preferences.desktopTop} onChange={value => update('desktopTop', value)} />
          <TextInput label="Desktop bottom color" type="color" value={preferences.desktopBottom} onChange={value => update('desktopBottom', value)} />
          <TextInput label="Title bar start color" type="color" value={preferences.titlebarStart} onChange={value => update('titlebarStart', value)} />
          <TextInput label="Title bar end color" type="color" value={preferences.titlebarEnd} onChange={value => update('titlebarEnd', value)} />
          <SelectInput label="Desktop and window font" value={preferences.font} onChange={value => update('font', value)} options={[{value:'tahoma',label:'Tahoma (original)'},{value:'ms',label:'MS Sans Serif'},{value:'courier',label:'Courier New'}]} />
          <SelectInput label="Wallpaper sizing" value={preferences.wallpaperFit} onChange={value => update('wallpaperFit', value)} options={[{value:'cover',label:'Fill screen'},{value:'contain',label:'Fit whole image'}]} />
          <AssetInput label="Desktop wallpaper" value={preferences.wallpaper} onChange={value => update('wallpaper', value)} folder="desktop" hint="Leave blank for the original blue gradient. A static image is lighter than an animated wallpaper." />
        </div>
        {toggle('Show the desktop system-status panel', 'showSystemStatus', 'Active encounter indicators remain available.')}
      </fieldset>
      <fieldset className="admin-groupbox">
        <legend>Startup</legend>
        <div className="admin-field-grid">
          <TextInput label="Boot heading" value={preferences.bootTitle} onChange={value => update('bootTitle', value)} />
          <TextInput label="Boot subtitle" value={preferences.bootSubtitle} onChange={value => update('bootSubtitle', value)} />
          <TextInput label="Ready message" value={preferences.bootMessage} onChange={value => update('bootMessage', value)} />
        </div>
      </fieldset>
      <fieldset className="admin-groupbox">
        <legend>Phone Messages</legend>
        {toggle('Enable idle phone chatter', 'phoneChatter', 'Action messages and phone interactions stay active.')}
        <div className="admin-field-grid">
          <TextInput label="Desktop idle interval (8-120 seconds)" type="number" value={content.desktop.preferences?.phoneIdleSeconds ?? preferences.phoneIdleSeconds} onChange={value => update('phoneIdleSeconds', value === '' ? 12 : Math.max(0, Math.min(120, Number(value))))} hint="Arcade keeps its own scene timing." />
        </div>
      </fieldset>
      <button className="admin-toolbar-button" type="button" onClick={() => {
        if (window.confirm('Replace these display, startup and phone settings with the original defaults? Other content is kept. Save All to publish.')) onChange(setValueAtPath(content, ['desktop', 'preferences'], SITE_PREFERENCE_DEFAULTS))
      }}>Restore original preferences</button>
    </div>
  )
}
