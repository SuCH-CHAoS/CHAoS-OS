import { useSyncExternalStore } from 'react'
import { getWebsiteContentRevision, WEBSITE_CONTENT_UPDATED_EVENT } from '../data/websiteContent'

function subscribe(listener) {
  window.addEventListener(WEBSITE_CONTENT_UPDATED_EVENT, listener)
  return () => window.removeEventListener(WEBSITE_CONTENT_UPDATED_EVENT, listener)
}

// Memoized views still receive edits to the identity-preserving content object.
export default function useWebsiteContentRevision() {
  return useSyncExternalStore(subscribe, getWebsiteContentRevision, getWebsiteContentRevision)
}
