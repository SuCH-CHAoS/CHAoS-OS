import DuckSprite from './DuckSprite'
import './discovery.css'

export default function DuckroDiscovery({ onActivate }) {
  return (
    <button
      type="button"
      className="tray-button duckro-discovery"
      onClick={onActivate}
      aria-label="Open DuckRO"
      title="DuckRO // Unauthorized waterfowl. Click to open."
    >
      <span className="tray-icon" aria-hidden="true"><DuckSprite tiny /></span>
    </button>
  )
}
