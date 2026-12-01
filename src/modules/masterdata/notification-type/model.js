import { signedApiFetch } from '../../../api/fetch'

// Jenis notifikasi (energi-be /api/notification-types). Daftar kode tetap; hanya bisa diubah.
const BASE = '/notification-types'

export async function listNotificationTypes() {
  const resp = await signedApiFetch(BASE, { method: 'GET' })
  return Array.isArray(resp.data) ? resp.data : []
}

export async function updateNotificationType(code, payload) {
  const resp = await signedApiFetch(`${BASE}/${encodeURIComponent(code)}`, {
    method: 'PUT',
    body: JSON.stringify(payload)
  })
  return resp.data || null
}
