export default function DuckSprite({ crowned = false, tiny = false }) {
  return (
    <svg className={`duckro-sprite ${tiny ? 'is-tiny' : ''}`} viewBox="0 0 32 32" shapeRendering="crispEdges" aria-hidden="true" focusable="false">
      <path className="duckro-shadow" d="M4 29h24v2H4z" fill="#093f42" opacity=".3" />
      <g className="duckro-feet" fill="#d96919">
        <path d="M10 26h3v3H8v-2h2z" />
        <path d="M21 26h3v3h-5v-2h2z" />
      </g>
      <g className="duckro-body">
        <path d="M17 5h8v2h3v10h-3v3h-2v5h-3v2H8v-2H5v-3H3v-7h3v3h5v-4h4V8h2z" fill="#8d5713" />
        <path d="M17 7h8v2h1v8h-3v2h-2v5h-3v1H9v-2H7v-3h6v-5h4z" fill="#ffd34f" />
        <path d="M18 8h5v2h-5zM9 19h5v2H9z" fill="#fff3a4" />
        <path d="M25 13h6v3h-6zM28 16h3v1h-5v-1z" fill="#f38b24" />
        <path className="duckro-eye" d="M22 10h2v3h-2z" fill="#22251c" />
        <path className="duckro-wing" d="M10 18h8v2h2v3h-8v-2h-2z" fill="#e9ac2c" />
        {crowned && <path className="duckro-crown" d="M16 5V1h2v2h3V0h2v3h3V1h2v6H16z" fill="#ffed8b" stroke="#9a631c" strokeWidth="1" />}
      </g>
    </svg>
  )
}
