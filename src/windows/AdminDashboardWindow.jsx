import { useCallback, useEffect, useMemo, useState } from 'react'
import '../styles/admin-window.css'
import StructuredSectionEditor from './admin/StructuredSectionEditor'
import {
  createWebsiteContentSnapshot,
  updateWebsiteContent
} from '../data/websiteContent'
import {
  ADMIN_CONTENT_API_PATH,
  createAdminRequestHeaders,
  getLocalAdminSession,
  signInLocalAdmin,
  signOutLocalAdmin
} from './admin/adminSession'
import { requestAdminApi } from '../services/adminApi'
import {
  getCloudflareSession,
  getRemoteContentStatus,
  isAllowedAdminSession,
  loadAdminWebsiteContent,
  hasWebsiteContentShape,
  saveRemoteWebsiteContent,
  signInAdmin,
  signOutAdmin
} from '../services/websiteContentRemote'
import {
  applyRawDrafts,
  cloneJsonValue,
  deepJsonEqual,
  formatJson,
  getValueAtPath,
  setValueAtPath
} from './admin/editorUtils'
import { hasStructuredSectionShape, supportsStructuredSection } from './admin/structuredSections'
import { AdminEditorContext } from './admin/AdminEditorContext'

const ADMIN_FILE_LABEL = 'src\\data\\websiteContent.json'
const REMOTE_CONTENT_LABEL = 'Cloudflare D1 website_content.main'

const ADMIN_SECTION_GROUPS = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    items: [
      {
        id: 'dashboard-home',
        label: 'Home',
        path: [],
        pathLabel: 'control',
        description: 'Pick what you want to edit from one guided control screen.',
        home: true
      }
    ]
  },
  {
    id: 'workspace',
    label: 'Core',
    items: [
      {
        id: 'desktop',
        label: 'Desktop',
        path: ['desktop'],
        pathLabel: 'desktop',
        description: 'Desktop icons, hotline chatter, system status, and shell copy.',
        structured: true
      },
      {
        id: 'about',
        label: 'About',
        path: ['about'],
        pathLabel: 'about',
        description: 'Identity copy, focus areas, and current-state information.',
        structured: true
      },
      {
        id: 'socials',
        label: 'Socials',
        path: ['socials'],
        pathLabel: 'socials',
        description: 'External links and social labels.',
        structured: true
      }
    ]
  },
  {
    id: 'applications',
    label: 'Applications',
    items: [
      {
        id: 'applications-root',
        label: 'Applications Root',
        path: ['applications'],
        pathLabel: 'applications',
        description: 'Explorer-level application data, including shared folder icon settings.',
        structured: true
      },
      {
        id: 'applications-projects',
        label: 'Application Projects',
        path: ['applications', 'categories'],
        pathLabel: 'applications.categories',
        description: 'Category folders and all application project entries.',
        structured: true
      }
    ]
  },
  {
    id: 'shell',
    label: 'Shell',
    items: [
      {
        id: 'shell-root',
        label: 'Shell Root',
        path: ['shell'],
        pathLabel: 'shell',
        description: 'Terminal boot text, project collections, and hidden protocols.'
      },
      {
        id: 'shell-projects',
        label: 'Shell Projects',
        path: ['shell', 'projects'],
        pathLabel: 'shell.projects',
        description: 'Shell project windows, stack data, and hotline copy.',
        structured: true
      },
      {
        id: 'shell-networking',
        label: 'Networking Projects',
        path: ['shell', 'networkingProjects'],
        pathLabel: 'shell.networkingProjects',
        description: 'Networking lab projects and their project-window content.',
        structured: true
      },
      {
        id: 'shell-eggs',
        label: 'Terminal Easter Eggs',
        path: ['shell', 'terminalEasterEggs'],
        pathLabel: 'shell.terminalEasterEggs',
        description: 'Hidden terminal reaction blocks and phone responses.'
      },
      {
        id: 'shell-aliases',
        label: 'Egg Aliases',
        path: ['shell', 'easterEggAliases'],
        pathLabel: 'shell.easterEggAliases',
        description: 'Command aliases that map typed phrases to terminal easter eggs.'
      }
    ]
  },
  {
    id: 'arcade',
    label: 'Arcade',
    items: [
      {
        id: 'arcade-root',
        label: 'Arcade Root',
        path: ['arcade'],
        pathLabel: 'arcade',
        description: 'Arcade-mode zone labels, marquee text, hotline chatter, and controls.'
      },
      {
        id: 'arcade-projects',
        label: 'Arcade Projects',
        path: ['arcade', 'projects'],
        pathLabel: 'arcade.projects',
        description: 'Arcade and XR project cards, detail copy, and hotline sequences.',
        structured: true
      }
    ]
  },
  {
    id: 'advanced',
    label: 'Advanced',
    items: [
      {
        id: 'all-content',
        label: 'All Content JSON',
        path: [],
        pathLabel: 'root',
        description: 'Edit the full website content file in one pass.'
      }
    ]
  }
]

const ADMIN_SECTIONS = ADMIN_SECTION_GROUPS.flatMap((group) => group.items)

function AdminSectionTree({
  activeSectionId,
  onSelectSection
}) {
  return (
    <div className="admin-section-tree" role="tree" aria-label="Dashboard sections">
      {ADMIN_SECTION_GROUPS.map((group) => (
        <section key={group.id} className="admin-section-group">
          <div className="admin-section-group-label">{group.label}</div>
          <div className="admin-section-group-items">
            {group.items.map((section) => (
              <button
                key={section.id}
                type="button"
                className={`admin-section-row ${activeSectionId === section.id ? 'is-selected' : ''}`.trim()}
                onClick={() => onSelectSection(section.id)}
                role="treeitem"
                aria-selected={activeSectionId === section.id}
              >
                <span className="admin-section-row-label">{section.label}</span>
                <span className="admin-section-row-path">{section.pathLabel}</span>
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}

function createBackupFilename() {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').replace('T', '_').replace('Z', '')
  return `chaos-os-content-backup_${timestamp}.json`
}

function AdminHomePanel({
  isDirty,
  status,
  busy,
  saveBlocked,
  storageLabel,
  onSelectSection,
  onReload,
  onSave,
  onDownloadBackup
}) {
  const quickActions = [
    {
      id: 'applications-projects',
      title: 'Application Projects',
      label: 'Add/edit apps',
      description: 'Manage application categories, project folders, tech stacks, links, icons, and previews.'
    },
    {
      id: 'shell-projects',
      title: 'Shell Projects',
      label: 'Terminal entries',
      description: 'Edit Shell projects, stack text, highlights, terminal visuals, and phone lines.'
    },
    {
      id: 'shell-networking',
      title: 'Networking Projects',
      label: 'Network labs',
      description: 'Update networking project windows, lab descriptions, operations, and visuals.'
    },
    {
      id: 'arcade-projects',
      title: 'Arcade Projects',
      label: 'Arcade cards',
      description: 'Control Arcade project cards, thumbnails, platform lists, and detail copy.'
    },
    {
      id: 'desktop',
      title: 'Desktop',
      label: 'Shell + icons',
      description: 'Change desktop icon labels/images, idle chatter, tray lines, and system copy.'
    },
    {
      id: 'about',
      title: 'About',
      label: 'Profile',
      description: 'Edit identity text, profile image, CV path, focus areas, and current system state.'
    },
    {
      id: 'socials',
      title: 'Socials',
      label: 'Links',
      description: 'Update social labels, URLs, mail links, and custom icon paths.'
    },
    {
      id: 'all-content',
      title: 'Advanced JSON',
      label: 'Full file',
      description: 'Use this only when a field is not exposed in the structured editors yet.'
    }
  ]

  return (
    <div className="admin-home-surface">
      <section className="admin-home-hero">
        <div>
          <div className="admin-home-kicker">CLOUDFLARE CONTROL PANEL</div>
          <h2>Choose what you want to edit.</h2>
          <p>
            Start with a card below, change fields in the structured editor, then press Save All.
            Raw JSON is still available for advanced edits.
          </p>
        </div>

        <div className="admin-home-state">
          <span className={isDirty ? 'is-dirty' : 'is-synced'}>
            {isDirty ? 'Pending edits' : 'Synced'}
          </span>
          <span>{status}</span>
        </div>
      </section>

      <section className="admin-home-steps" aria-label="Dashboard steps">
        <div className="admin-home-step">
          <span>1</span>
          <strong>Pick Section</strong>
          <p>Use a quick card or the left section list.</p>
        </div>
        <div className="admin-home-step">
          <span>2</span>
          <strong>Edit Fields</strong>
          <p>Structured controls are preferred. JSON is the fallback.</p>
        </div>
        <div className="admin-home-step">
          <span>3</span>
          <strong>Save All</strong>
          <p>Writes changes to the active content source.</p>
        </div>
      </section>

      <section className="admin-home-actions" aria-label="Quick actions">
        {quickActions.map((action) => (
          <button
            key={action.id}
            type="button"
            className="admin-home-card"
            onClick={() => onSelectSection(action.id)}
          >
            <span>{action.label}</span>
            <strong>{action.title}</strong>
            <em>{action.description}</em>
          </button>
        ))}
      </section>

      <section className="admin-home-footer">
        <div className="admin-home-note">
          Save writes to <strong>{storageLabel}</strong>.
        </div>
        <div className="admin-inline-actions">
          <button
            type="button"
            className="admin-toolbar-button"
            onClick={onDownloadBackup}
            disabled={busy}
          >
            Download Backup
          </button>
          <button
            type="button"
            className="admin-toolbar-button"
            onClick={onReload}
            disabled={busy}
          >
            Reload Content
          </button>
          <button
            type="button"
            className="admin-toolbar-button is-primary"
            onClick={onSave}
            disabled={saveBlocked}
          >
            Save All
          </button>
        </div>
      </section>
    </div>
  )
}

function AdminLoginPanel({
  local,
  email,
  password,
  status,
  busy,
  error,
  onEmailChange,
  onPasswordChange,
  onSubmit,
  hasPendingEdits,
  onDownloadBackup
}) {
  return (
    <div className="admin-login-surface">
      <form className="admin-login-card" onSubmit={onSubmit} autoComplete="off">
        <div className="admin-home-kicker">PRIVATE CONTENT ACCESS</div>
        <h2>Sign in to Control Desk.</h2>
        {local ? <p>
          This is the local file editor, not the live website. Set <code>CHAOS_ADMIN_PASSPHRASE</code> in
          your private <code>.env.local</code>, restart <code>npm run dev</code>, then enter that
          passphrase below. Do not use your hosted administrator password.
        </p> : <p>
          The terminal phrase only opens this door. Your server-side credentials and signed
          session decide whether content can actually be edited.
        </p>}

        {!local ? <label className="admin-field">
          <span className="admin-field-label">Email</span>
          <input
            className="admin-field-input"
            type="email"
            value={email}
            onChange={(event) => onEmailChange(event.target.value)}
            autoComplete="off"
            disabled={busy}
          />
        </label> : null}

        <label className="admin-field">
          <span className="admin-field-label">{local ? 'Local passphrase' : 'Password'}</span>
          <input
            className="admin-field-input"
            type="password"
            value={password}
            onChange={(event) => onPasswordChange(event.target.value)}
            autoComplete="off"
            disabled={busy}
          />
        </label>

        {error ? <div className="admin-login-error">{error}</div> : null}
        <div className="admin-login-status">{status}</div>
        {hasPendingEdits ? (
          <div className="admin-empty-panel">
            Your pending edits are still here. Signing in again will not replace them.
            <button type="button" className="admin-toolbar-button" onClick={onDownloadBackup} disabled={busy}>
              Download Backup
            </button>
          </div>
        ) : null}

        <button
          type="submit"
          className="admin-toolbar-button is-primary"
          disabled={busy || (!local && !email) || !password}
        >
          {busy ? 'Checking...' : 'Sign In'}
        </button>
      </form>
    </div>
  )
}

function AdminDashboardWindow({ adminToken, setHotlineMsg, onClose }) {
  const remoteStatus = getRemoteContentStatus()
  const [savedContent, setSavedContent] = useState(() => createWebsiteContentSnapshot())
  const [draftContent, setDraftContent] = useState(() => createWebsiteContentSnapshot())
  const [activeSectionId, setActiveSectionId] = useState('dashboard-home')
  const [rawDrafts, setRawDrafts] = useState({})
  const [editorModes, setEditorModes] = useState({})
  const [status, setStatus] = useState(remoteStatus.configured
    ? 'Sign in to edit live Cloudflare content.'
    : 'Sign in with your local passphrase to import repositories and edit files on this computer.'
  )
  const [busy, setBusy] = useState(true)
  const [uploadCount, setUploadCount] = useState(0)
  const [remoteContentReady, setRemoteContentReady] = useState(false)
  const [adminSession, setAdminSession] = useState(null)
  const [localToken, setLocalToken] = useState('')
  const [authEmail, setAuthEmail] = useState('')
  const [authPassword, setAuthPassword] = useState('')
  const [authError, setAuthError] = useState('')

  const activeSection = useMemo(
    () => ADMIN_SECTIONS.find((section) => section.id === activeSectionId) ?? ADMIN_SECTIONS[0],
    [activeSectionId]
  )

  const isHomeSection = activeSection.home === true
  const supportsStructuredEditor = !isHomeSection && activeSection.structured && supportsStructuredSection(activeSection.id)
    && hasStructuredSectionShape(activeSection.id, draftContent)
  const activeEditorMode = isHomeSection
    ? 'home'
    : supportsStructuredEditor
    ? (editorModes[activeSection.id] ?? 'structured')
    : 'json'
  const activeSectionValue = getValueAtPath(draftContent, activeSection.path)
  const savedSectionValue = getValueAtPath(savedContent, activeSection.path)
  const serializedSectionValue = useMemo(
    () => formatJson(activeSectionValue),
    [activeSectionValue]
  )

  const editorValue = rawDrafts[activeSection.id] ?? serializedSectionValue
  const sectionContentDirty = useMemo(
    () => !deepJsonEqual(activeSectionValue, savedSectionValue),
    [activeSectionValue, savedSectionValue]
  )
  const contentDirty = useMemo(
    () => !deepJsonEqual(draftContent, savedContent),
    [draftContent, savedContent]
  )
  const activeSectionDirty = rawDrafts[activeSection.id] !== undefined
    || sectionContentDirty
  const isDirty = contentDirty || Object.keys(rawDrafts).length > 0
  const canUseRemoteContent = remoteStatus.configured && isAllowedAdminSession(adminSession)
  const storageLabel = remoteStatus.configured ? REMOTE_CONTENT_LABEL : ADMIN_FILE_LABEL
  const needsLogin = remoteStatus.configured ? !canUseRemoteContent : !localToken
  const working = busy || uploadCount > 0
  const saveBlocked = working || needsLogin || !isDirty || (remoteStatus.configured && !remoteContentReady)

  const handleSessionExpired = useCallback((error) => {
    setAdminSession(null)
    setLocalToken('')
    setAuthEmail('')
    setAuthPassword('')
    setStatus(error.message)
  }, [])

  const handleUploadChange = useCallback((delta) => {
    setUploadCount(count => Math.max(0, count + delta))
  }, [])

  const applyRemoteContent = useCallback((content, nextStatus) => {
    setSavedContent(content)
    setDraftContent(content)
    setRawDrafts({})
    updateWebsiteContent(content)
    setStatus(nextStatus)
  }, [])

  const loadRemoteDraft = useCallback(async (successStatus = 'Cloudflare content loaded.', signal) => {
    const result = await loadAdminWebsiteContent({ signal })
    if (signal?.aborted) return
    setRemoteContentReady(true)
    if (result.content === null) {
      setStatus('Cloudflare content is empty. No content is published until you intentionally save an edit.')
    } else {
      applyRemoteContent(result.content, successStatus)
    }
  }, [applyRemoteContent])

  useEffect(() => {
    if (!isDirty) return
    const warnBeforeLeaving = event => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warnBeforeLeaving)
    return () => window.removeEventListener('beforeunload', warnBeforeLeaving)
  }, [isDirty])

  useEffect(() => {
    setHotlineMsg?.('CHAoS Control Desk online.')
  }, [setHotlineMsg])

  useEffect(() => {
    let cancelled = false
    const controller = new AbortController()

    async function initializeDashboard() {
      try {
        if (!remoteStatus.configured) {
          const session = await getLocalAdminSession(adminToken, { signal: controller.signal })
          if (!cancelled && session) {
            setLocalToken(adminToken)
            setStatus('Local session ready. Save All writes only to this computer.')
          }
          return
        }

        const session = await getCloudflareSession({ signal: controller.signal })

        if (cancelled) return

        if (isAllowedAdminSession(session)) {
          setAdminSession(session)
          await loadRemoteDraft('Cloudflare session restored.', controller.signal)
          return
        }

        if (session) {
          await signOutAdmin()
          setAdminSession(null)
          setAuthEmail('')
          setAuthPassword('')
          setStatus('Sign in to edit live Cloudflare content.')
          return
        }

        setStatus('Sign in to edit live Cloudflare content.')
      } catch (error) {
        if (!cancelled) {
          if (error.status === 401) handleSessionExpired(error)
          else setStatus(error.message || 'Unable to verify the Cloudflare session.')
        }
      } finally {
        if (!cancelled) setBusy(false)
      }
    }

    initializeDashboard()

    return () => {
      cancelled = true
      controller.abort()
    }
  }, [adminToken, handleSessionExpired, loadRemoteDraft, remoteStatus.configured])

  const handleAdminSignIn = async (event) => {
    event.preventDefault()
    if (working) return
    setBusy(true)
    setAuthError('')
    setStatus('Checking credentials...')

    try {
      if (!remoteStatus.configured) {
        const token = await signInLocalAdmin(authPassword)
        setLocalToken(token)
        setAuthPassword('')
        setStatus(isDirty
          ? 'Signed in again locally. Your pending edits are kept; press Save All to retry.'
          : 'Local session ready. Repository imports and uploads are available. Save All writes only to this computer.')
        return
      }

      const nextSession = await signInAdmin(authEmail, authPassword)

      if (!isAllowedAdminSession(nextSession)) {
        await signOutAdmin()
        throw new Error('This account is not authorized to edit this website.')
      }

      setAdminSession(nextSession)
      setAuthPassword('')
      if (isDirty) {
        setStatus('Signed in again. Your pending edits are kept; press Save All to retry.')
      } else {
        await loadRemoteDraft('Cloudflare signed in. Live content ready.')
      }
      setHotlineMsg?.('Control desk authenticated.')
    } catch (error) {
      const message = error.status === 401
        ? remoteStatus.configured ? 'Sign-in failed. Check your credentials and try again.' : 'Sign-in failed. Check your local passphrase and try again.'
        : error.message || 'Sign-in failed. Try again.'
      setAuthEmail('')
      setAuthPassword('')
      setAuthError(message)
      setStatus(message)
      setHotlineMsg?.('Control desk authentication failed.')
    } finally {
      setBusy(false)
    }
  }

  const handleAdminSignOut = async () => {
    if (working) return
    setBusy(true)
    let signOutFailed = false

    try {
      if (remoteStatus.configured) await signOutAdmin()
      else await signOutLocalAdmin(localToken)
    } catch {
      signOutFailed = true
    } finally {
      setAdminSession(null)
      setLocalToken('')
      setAuthEmail('')
      setAuthPassword('')
      setAuthError('')
      setStatus(signOutFailed
        ? 'Dashboard session cleared. Reload the page if you need to verify sign-out.'
        : 'Signed out. Your pending draft is kept until you close Control Desk.'
      )
      setHotlineMsg?.('Control desk signed out.')
      setBusy(false)
    }
  }

  const handleDashboardClose = async () => {
    if (working || (isDirty && !window.confirm('Discard pending edits and return to Desktop? Download Backup first if you want to keep them.'))) return
    setBusy(true)
    let reloadToClearSession = false

    try {
      if (remoteStatus.configured) {
        await signOutAdmin()
      } else await signOutLocalAdmin(localToken)
    } catch {
      reloadToClearSession = true
    } finally {
      setAdminSession(null)
      setLocalToken('')
      setAuthEmail('')
      setAuthPassword('')
      setAuthError('')
      setBusy(false)
      onClose?.()

      if (reloadToClearSession) {
        window.location.reload()
      }
    }
  }

  const handleSelectSection = (sectionId) => {
    if (working || !commitRawDrafts()) return
    const nextSection = ADMIN_SECTIONS.find((section) => section.id === sectionId)
    if (!nextSection) return

    setActiveSectionId(sectionId)
    setStatus(`Editing ${nextSection.label}.`)
    setHotlineMsg?.(`Control desk focus: ${nextSection.label}.`)
  }

  const handleModeChange = (nextMode) => {
    if (working || !commitRawDrafts()) return
    setEditorModes((prev) => ({
      ...prev,
      [activeSection.id]: nextMode
    }))
    setStatus(`${activeSection.label}: ${nextMode === 'structured' ? 'structured' : 'raw JSON'} editor.`)
  }

  const commitRawDrafts = () => {
    try {
      const content = applyRawDrafts(draftContent, rawDrafts, ADMIN_SECTIONS)
      if (!hasWebsiteContentShape(content)) {
        throw new Error('Keep all six top-level website sections as JSON objects. Your raw draft is kept.')
      }
      setDraftContent(content)
      setRawDrafts({})
      return true
    } catch (error) {
      setStatus(error.message)
      return false
    }
  }

  const handleDraftChange = (event) => {
    const nextValue = event.target.value
    setRawDrafts((prev) => ({
      ...prev,
      [activeSection.id]: nextValue
    }))
  }

  const handleResetSection = () => {
    setRawDrafts((prev) => {
      const nextRawDrafts = { ...prev }
      delete nextRawDrafts[activeSection.id]
      return nextRawDrafts
    })

    if (!activeSection.path.length) {
      setDraftContent(savedContent)
      setRawDrafts({})
      setStatus('Reset full control-desk draft.')
      return
    }

    setDraftContent((prev) => setValueAtPath(prev, activeSection.path, savedSectionValue))
    setStatus(`Reset ${activeSection.label} draft.`)
  }

  const handleFormatSection = () => {
    try {
      const parsedValue = JSON.parse(editorValue)
      setRawDrafts((prev) => ({
        ...prev,
        [activeSection.id]: formatJson(parsedValue)
      }))
      setStatus(`Formatted ${activeSection.label}.`)
    } catch (error) {
      setStatus(`Format failed: ${error instanceof Error ? error.message : 'Unknown JSON error.'}`)
      setHotlineMsg?.('JSON format failed.')
    }
  }

  const reloadContent = async () => {
    if (working || (isDirty && !window.confirm('Discard pending edits and load the saved copy? Download Backup first if needed.'))) return
    if (remoteStatus.configured) {
      if (!canUseRemoteContent) {
        setStatus('Reload blocked: Control Desk sign-in required.')
        setHotlineMsg?.('Control desk needs sign-in.')
        return
      }

      setBusy(true)
      setStatus('Loading latest Cloudflare content...')

      try {
        await loadRemoteDraft('Cloudflare content refreshed.')
        setHotlineMsg?.('Control desk refreshed from Cloudflare.')
      } catch (error) {
        if (error.status === 401) handleSessionExpired(error)
        else setStatus(error.message || 'Cloudflare content could not be reloaded. Your draft is kept.')
        setHotlineMsg?.('Control desk reload failed.')
      } finally {
        setBusy(false)
      }

      return
    }

    if (!import.meta.env.DEV) {
      setStatus('Local disk reload is only available during development.')
      return
    }

    if (!localToken) {
      setStatus('Reload blocked: admin session missing.')
      setHotlineMsg?.('Control desk session missing.')
      return
    }

    setBusy(true)
    setStatus('Loading latest file from disk...')

    try {
      const nextContent = await requestAdminApi(ADMIN_CONTENT_API_PATH, {
        method: 'GET',
        headers: createAdminRequestHeaders(localToken, {
          Accept: 'application/json'
        })
      })

      if (!hasWebsiteContentShape(nextContent)) throw new Error('Disk content is incomplete. Your draft is kept.')
      setSavedContent(nextContent)
      setDraftContent(nextContent)
      setRawDrafts({})
      updateWebsiteContent(nextContent)
      setStatus('Disk copy loaded.')
      setHotlineMsg?.('Control desk refreshed from disk.')
    } catch (error) {
      if (error.status === 401) handleSessionExpired(error)
      else setStatus(error instanceof Error ? error.message : 'Control desk reload failed.')
      setHotlineMsg?.('Control desk reload failed.')
    } finally {
      setBusy(false)
    }
  }

  const downloadBackup = () => {
    try {
      const nextContent = applyRawDrafts(draftContent, rawDrafts, ADMIN_SECTIONS)
      const backupBlob = new Blob([`${JSON.stringify(nextContent, null, 2)}\n`], {
        type: 'application/json'
      })
      const backupUrl = URL.createObjectURL(backupBlob)
      const downloadLink = document.createElement('a')

      downloadLink.href = backupUrl
      downloadLink.download = createBackupFilename()
      document.body.append(downloadLink)
      downloadLink.click()
      downloadLink.remove()
      window.setTimeout(() => URL.revokeObjectURL(backupUrl), 0)

      setStatus('Backup downloaded. Keep the JSON file somewhere safe.')
      setHotlineMsg?.('Control desk backup downloaded.')
    } catch {
      setStatus('Backup failed: fix invalid raw JSON before downloading.')
      setHotlineMsg?.('Control desk backup failed.')
    }
  }

  const saveSection = async () => {
    if (working) return
    if (remoteStatus.configured && !remoteContentReady) {
      setStatus('Save blocked: load the current live content successfully before saving. Your draft is kept.')
      return
    }
    if (remoteStatus.configured && !canUseRemoteContent) {
      setStatus('Save blocked: Control Desk sign-in required.')
      setHotlineMsg?.('Control desk needs sign-in.')
      return
    }

    if (!remoteStatus.configured && (!import.meta.env.DEV || !localToken)) {
      setStatus('Save blocked: no Cloudflare connection or local admin session.')
      setHotlineMsg?.('Control desk save blocked.')
      return
    }

    setBusy(true)
    setStatus('Saving all pending changes...')

    try {
      const nextContent = cloneJsonValue(applyRawDrafts(draftContent, rawDrafts, ADMIN_SECTIONS))
      if (!hasWebsiteContentShape(nextContent)) throw new Error('Website content is incomplete. Keep all six top-level sections; your draft is kept.')

      if (remoteStatus.configured) {
        const savedRemoteContent = await saveRemoteWebsiteContent(nextContent)
        setSavedContent(savedRemoteContent)
        setDraftContent(savedRemoteContent)
        setRawDrafts({})
        updateWebsiteContent(savedRemoteContent)
        setStatus('All pending content saved to Cloudflare.')
        setHotlineMsg?.('Control desk saved to Cloudflare.')
        return
      }

      await requestAdminApi(ADMIN_CONTENT_API_PATH, {
        method: 'POST',
        headers: createAdminRequestHeaders(localToken, {
          'Content-Type': 'application/json'
        }),
        body: JSON.stringify(nextContent)
      })

      setSavedContent(nextContent)
      setDraftContent(nextContent)
      setRawDrafts({})
      updateWebsiteContent(nextContent)
      setStatus('All pending content saved to disk.')
      setHotlineMsg?.('Control desk saved.')
    } catch (error) {
      if (error.status === 401) handleSessionExpired(error)
      else setStatus(error.message || 'Content could not be saved. Your draft is kept.')
      setHotlineMsg?.('Control desk save failed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AdminEditorContext.Provider value={{ token: remoteStatus.configured ? undefined : localToken, onUploadChange: handleUploadChange, onSessionExpired: handleSessionExpired }}>
    <div className="admin-dashboard-shell">
      <div className="admin-toolbar">
        <div className="admin-toolbar-brand">
          <span>CHAoS OS</span>
          <strong>Control Desk</strong>
        </div>
        <div className="admin-toolbar-field">{storageLabel}</div>
        <span className="admin-toolbar-badge">
          {canUseRemoteContent ? 'CLOUDFLARE' : needsLogin ? 'SIGN IN' : 'LOCAL FILES'}
        </span>
        {!needsLogin ? (
          <button
            type="button"
            className="admin-toolbar-button"
            onClick={handleAdminSignOut}
            disabled={working}
          >
            Sign Out
          </button>
        ) : null}
        <button
          type="button"
          className="admin-toolbar-button"
          onClick={handleDashboardClose}
          disabled={working}
        >
          Return Desktop
        </button>
      </div>

      <label className="admin-section-picker">
        Section
        <select value={activeSection.id} onChange={event => handleSelectSection(event.target.value)} disabled={working}>
          {ADMIN_SECTIONS.map(section => <option key={section.id} value={section.id}>{section.label}</option>)}
        </select>
      </label>
      <div className="admin-dashboard-body">
        <aside className="admin-dashboard-sidebar" inert={working}>
          <div className="admin-pane-titlebar">
            <span>Sections</span>
            <span className="admin-pane-caption">{ADMIN_SECTIONS.length} targets</span>
          </div>
          <div className="admin-sidebar-surface">
            <AdminSectionTree
              activeSectionId={activeSection.id}
              onSelectSection={handleSelectSection}
            />
          </div>
        </aside>

        <section className="admin-dashboard-main">
          <div className="admin-pane-titlebar">
            <span>{activeSection.label}</span>
            <span className="admin-pane-caption">
              {isHomeSection
                ? 'Quick actions'
                : activeEditorMode === 'structured' ? 'Structured editor' : activeSection.pathLabel}
            </span>
          </div>

          <div className="admin-editor-surface" inert={working && !needsLogin} aria-busy={working}>
            {needsLogin ? (
              <AdminLoginPanel
                local={!remoteStatus.configured}
                email={authEmail}
                password={authPassword}
                status={status}
                busy={busy}
                error={authError}
                onEmailChange={setAuthEmail}
                onPasswordChange={setAuthPassword}
                onSubmit={handleAdminSignIn}
                hasPendingEdits={isDirty}
                onDownloadBackup={downloadBackup}
              />
            ) : !remoteContentReady && remoteStatus.configured ? (
              <div className="admin-empty-panel" role="status">
                <p>{status}</p>
                <p>The live copy must load before editing. Nothing from the fallback has been published.</p>
                <button type="button" className="admin-toolbar-button" onClick={reloadContent} disabled={working}>
                  Reload Content
                </button>
              </div>
            ) : isHomeSection ? (
              <AdminHomePanel
                isDirty={isDirty}
                status={status}
                busy={working}
                saveBlocked={saveBlocked}
                storageLabel={storageLabel}
                onSelectSection={handleSelectSection}
                onReload={reloadContent}
                onSave={saveSection}
                onDownloadBackup={downloadBackup}
              />
            ) : (
              <>
                <div className="admin-editor-notice" role="status" aria-live="polite">{uploadCount > 0 ? 'Uploading file. Wait for it to finish before saving or switching sections.' : status}</div>
                <div className="admin-editor-meta">
                  <div className="admin-editor-copy">{activeSection.description}</div>
                  <div className="admin-editor-hint">
                    Step 1: edit this section. Step 2: press Save All. Use Raw JSON only if the structured controls do not expose what you need.
                  </div>
                </div>

                <div className="admin-editor-actions">
                  {supportsStructuredEditor ? (
                    <div className="admin-mode-switch">
                      <button
                        type="button"
                        className={`admin-mode-button ${activeEditorMode === 'structured' ? 'is-active' : ''}`.trim()}
                        onClick={() => handleModeChange('structured')}
                        disabled={busy}
                      >
                        Easy Editor
                      </button>
                      <button
                        type="button"
                        className={`admin-mode-button ${activeEditorMode === 'json' ? 'is-active' : ''}`.trim()}
                        onClick={() => handleModeChange('json')}
                        disabled={busy}
                      >
                        Raw JSON
                      </button>
                    </div>
                  ) : null}
                  {activeEditorMode === 'json' ? (
                    <button
                      type="button"
                      className="admin-toolbar-button"
                      onClick={handleFormatSection}
                      disabled={busy}
                    >
                      Format
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="admin-toolbar-button"
                    onClick={() => handleSelectSection('dashboard-home')}
                    disabled={busy}
                  >
                    Home
                  </button>
                  <button
                    type="button"
                    className="admin-toolbar-button"
                    onClick={handleResetSection}
                    disabled={busy || !activeSectionDirty}
                  >
                    Reset Section
                  </button>
                  <button
                    type="button"
                    className="admin-toolbar-button"
                    onClick={downloadBackup}
                    disabled={busy}
                  >
                    Download Backup
                  </button>
                  <button
                    type="button"
                    className="admin-toolbar-button"
                    onClick={reloadContent}
                    disabled={busy}
                  >
                    Reload Content
                  </button>
                  <button
                    type="button"
                    className="admin-toolbar-button is-primary"
                    onClick={saveSection}
                    disabled={saveBlocked}
                  >
                    Save All
                  </button>
                </div>

                {activeEditorMode === 'structured' ? (
                  <StructuredSectionEditor
                    key={activeSection.id}
                    sectionId={activeSection.id}
                    content={draftContent}
                    onChange={(nextContent) => {
                      setDraftContent(nextContent)
                      setRawDrafts((prev) => {
                        const nextRawDrafts = { ...prev }
                        delete nextRawDrafts[activeSection.id]
                        return nextRawDrafts
                      })
                    }}
                    onStatusChange={setStatus}
                  />
                ) : (
                  <textarea
                    className="admin-editor-textarea"
                    value={editorValue}
                    onChange={handleDraftChange}
                    spellCheck="false"
                  />
                )}
              </>
            )}
          </div>
        </section>
      </div>

      <div className="admin-dashboard-status">
        <span>{activeSection.pathLabel}</span>
        <span>
          {isHomeSection
            ? (isDirty ? 'Website has pending edits' : 'Website synced')
            : (activeSectionDirty ? 'Section has pending edits' : 'Section synced')}
        </span>
        <span>{status}</span>
      </div>
    </div>
    </AdminEditorContext.Provider>
  )
}

export default AdminDashboardWindow
