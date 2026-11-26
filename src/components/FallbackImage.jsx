import { useState } from 'react'

export default function FallbackImage({ src, fallbackSrc, alt }) {
  const [failedPaths, setFailedPaths] = useState([])
  const resolvedSrc = src && !failedPaths.includes(src)
    ? src
    : (fallbackSrc && !failedPaths.includes(fallbackSrc) ? fallbackSrc : '')

  if (!resolvedSrc) {
    return null
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      onError={() => setFailedPaths((prev) => (
        prev.includes(resolvedSrc) ? prev : [...prev, resolvedSrc]
      ))}
    />
  )
}
