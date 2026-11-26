import {
  getContentDatabase,
  hasWebsiteContentShape,
  jsonResponse,
  readWebsiteContentRecord
} from '../../cloudflare/admin.js'

export async function onRequestGet(context) {
  const database = getContentDatabase(context.env)

  if (!database) {
    return jsonResponse({ error: 'Content service is not configured.' }, 503)
  }

  try {
    const record = await readWebsiteContentRecord(database)

    if (!record) {
      return jsonResponse({ content: null, updatedAt: null })
    }

    const content = JSON.parse(record.content)

    if (!hasWebsiteContentShape(content)) {
      return jsonResponse({ error: 'Saved content is incomplete.' }, 500)
    }

    return jsonResponse({
      content,
      updatedAt: record.updated_at
    })
  } catch {
    return jsonResponse({ error: 'Content service is unavailable.' }, 503)
  }
}
