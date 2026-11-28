import { createContext } from 'react'

// Share upload lifecycle with the desk so saves cannot race unfinished uploads.
export const AdminEditorContext = createContext(null)
