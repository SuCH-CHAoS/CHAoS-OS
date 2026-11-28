import {
  createAssetPublicUrl,
  getAssetBucket,
  hasValidAdminSession,
  jsonResponse,
  safeAssetFolder,
  safeAssetName
} from '../../cloudflare/admin.js'
import { MAX_ASSET_FILE_SIZE } from '../../src/shared/websiteContentContract.js'
import { getUploadContentType, isSafeAnimatedSvg } from '../../src/shared/projectVisual.js'

export async function onRequestPost(context) {
  if (!(await hasValidAdminSession(context.request, context.env))) {
    return jsonResponse({ error: 'Admin authentication is required.' }, 401)
  }

  const bucket = getAssetBucket(context.env)
  if (!bucket) {
    return jsonResponse({ error: 'Asset service is not configured.' }, 503)
  }

  let formData

  try {
    formData = await context.request.formData()
  } catch {
    return jsonResponse({ error: 'Upload request is invalid.' }, 400)
  }

  const file = formData.get('file')
  const folder = safeAssetFolder(formData.get('folder'))

  if (!(file instanceof File)) {
    return jsonResponse({ error: 'Choose a file to upload.' }, 400)
  }

  if (file.size > MAX_ASSET_FILE_SIZE) {
    return jsonResponse({ error: 'Files must be 12 MB or smaller.' }, 400)
  }

  const contentType = await getUploadContentType(file)
  if (!contentType) {
    return jsonResponse({ error: 'This file type is not supported.' }, 400)
  }

  if (contentType === 'image/svg+xml' && !isSafeAnimatedSvg(await file.text())) {
    return jsonResponse({ error: 'SVG must be self-contained shapes, text, and SMIL animation, without scripts, styles, links, or external resources.' }, 400)
  }

  const objectPath = `${folder}/${crypto.randomUUID()}-${safeAssetName(file.name)}`

  try {
    await bucket.put(objectPath, file.stream(), {
      httpMetadata: {
        contentType
      }
    })

    return jsonResponse({
      publicUrl: createAssetPublicUrl(context.request, objectPath)
    })
  } catch {
    return jsonResponse({ error: 'Asset upload failed.' }, 503)
  }
}
