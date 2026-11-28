import {
  CONTENT_ID,
  getContentDatabase,
  hasValidAdminSession,
  hasWebsiteContentShape,
  jsonResponse,
  readWebsiteContentRecord
} from '../../cloudflare/admin.js'

export async function onRequestGet(context) {
  if (!(await hasValidAdminSession(context.request, context.env))) {
    return jsonResponse({ error: 'Admin authentication is required.' }, 401)
  }

  const database = getContentDatabase(context.env)
  if (!database) {
    return jsonResponse({ error: 'Content service is not configured.' }, 503)
  }

  try {
    const record = await readWebsiteContentRecord(database)

    return jsonResponse({
      content: record ? JSON.parse(record.content) : null,
      updatedAt: record?.updated_at ?? null
    })
  } catch {
    return jsonResponse({ error: 'Content service is unavailable.' }, 503)
  }
}

export async function onRequestPut(context) {
  if (!(await hasValidAdminSession(context.request, context.env))) {
    return jsonResponse({ error: 'Admin authentication is required.' }, 401)
  }

  const database = getContentDatabase(context.env)
  if (!database) {
    return jsonResponse({ error: 'Content service is not configured.' }, 503)
  }

  let content

  try {
    content = await context.request.json()
  } catch {
    return jsonResponse({ error: 'Content must be valid JSON.' }, 400)
  }

  if (!hasWebsiteContentShape(content)) {
    return jsonResponse({ error: 'Website content is incomplete.' }, 400)
  }

  const updatedAt = new Date().toISOString()
  const condition = context.request.headers.get('If-Match')
  let expectedVersion
  if (condition !== null) {
    try {
      expectedVersion = JSON.parse(condition)
      if (typeof expectedVersion !== 'string' || expectedVersion.length > 100) throw new Error()
    } catch { return jsonResponse({ error: 'Invalid content version.' }, 400) }
  }

  try {
    if (condition !== null) {
      // One SQL statement guards against edits made after a sync comparison.
      const result = await database.prepare(
        `INSERT INTO website_content (id, content, updated_at)
         SELECT ?, ?, ? WHERE (SELECT updated_at FROM website_content WHERE id = ?) IS ?
         ON CONFLICT(id) DO UPDATE SET content = excluded.content, updated_at = excluded.updated_at`
      ).bind(CONTENT_ID, JSON.stringify(content), updatedAt, CONTENT_ID, expectedVersion === 'empty' ? null : expectedVersion).run()
      if (result.meta?.changes !== 1) return jsonResponse({ error: 'Live content changed after comparison. Compare again before syncing.' }, 409)
      return jsonResponse({ content, updatedAt })
    }
    await database
      .prepare(
        `INSERT INTO website_content (id, content, updated_at)
         VALUES (?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET content = excluded.content, updated_at = excluded.updated_at`
      )
      .bind(CONTENT_ID, JSON.stringify(content), updatedAt)
      .run()

    return jsonResponse({ content, updatedAt })
  } catch {
    return jsonResponse({ error: 'Content could not be saved.' }, 503)
  }
}
