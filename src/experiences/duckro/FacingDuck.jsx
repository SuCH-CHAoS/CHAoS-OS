import DuckSprite from './DuckSprite'

export default function FacingDuck({ crowned = false, tiny = false }) {
  return (
    <>
      <span className="duckro-facing-right"><DuckSprite crowned={crowned} tiny={tiny} /></span>
      <span className="duckro-facing-left"><DuckSprite crowned={crowned} tiny={tiny} /></span>
    </>
  )
}
