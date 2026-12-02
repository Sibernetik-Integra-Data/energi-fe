// Panggilan REST chat (energi-be /api/chat, rancangan docs/05-backend-engineering/chat.md).
// Isi pesan selalu dari sini; sinyal Centrifugo hanya memberi tahu kapan perlu memuat ulang.
import { signedApiFetch, signedApiFetchBlob } from '../../api/fetch'

const get = async (path) => (await signedApiFetch(path, { method: 'GET' }))?.data
const send = async (method, path, body) =>
  (await signedApiFetch(path, { method, body: body === undefined ? undefined : JSON.stringify(body) }))?.data

export async function listConversations({ limit = 50, before = null } = {}) {
  const q = new URLSearchParams({ limit: String(limit) })
  if (before) q.set('before', String(before))
  const d = await get(`/chat/conversations?${q}`)
  return Array.isArray(d?.items) ? d.items : []
}

export const getConversation = (id) => get(`/chat/conversations/${id}`)
export const openTaskConversation = (planId) => get(`/chat/conversations/task/${planId}`)
export const openDirect = (userId) => send('POST', '/chat/conversations/direct', { user_id: userId })

/** Pesan urut lama → baru. `before` = riwayat lama, `after` = mengejar pesan baru. */
export async function listMessages(id, { before = null, after = null, limit = 50 } = {}) {
  const q = new URLSearchParams({ limit: String(limit) })
  if (before) q.set('before', String(before))
  if (after) q.set('after', String(after))
  const d = await get(`/chat/conversations/${id}/messages?${q}`)
  return { items: Array.isArray(d?.items) ? d.items : [], hasMore: d?.has_more === true }
}

/** payload berisi kind dan field-nya; client_id (UUID) membuat kirim ulang aman. */
export const sendMessage = (id, payload) => send('POST', `/chat/conversations/${id}/messages`, payload)
export const deleteMessage = (messageId) => send('DELETE', `/chat/messages/${messageId}`)
export const markRead = (id, lastMessageId) =>
  send('POST', `/chat/conversations/${id}/read`, { last_read_message_id: lastMessageId })
export const setPinned = (id, on) => send(on ? 'POST' : 'DELETE', `/chat/conversations/${id}/pin`)
export const realtimeToken = () => get('/chat/realtime-token')

/** Unggah lampiran chat (purpose=chat); mengembalikan { path, bytes, mime } untuk media_path. */
export async function uploadMedia(file) {
  const form = new FormData()
  form.append('purpose', 'chat')
  form.append('date', new Date().toLocaleDateString('sv-SE'))
  form.append('file', file, file.name)
  const resp = await signedApiFetch('/storage', { method: 'POST', body: form })
  const rows = Array.isArray(resp?.data) ? resp.data : []
  const ok = rows.find((r) => r?.status === 'success' && typeof r.path === 'string' && r.path)
  if (!ok) throw new Error(rows[0]?.message || 'upload')
  return { path: ok.path, bytes: file.size, mime: file.type }
}

/** Berkas lampiran (foto/suara); server memeriksa keanggotaan percakapan. */
export const mediaBlob = (path) => signedApiFetchBlob(`/storage?path=${encodeURIComponent(path)}`)

export function newClientId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID()
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16)
  })
}

// ---------------------------------------------------------------- tahap 3: chat baru, pengaturan, moderasi

export async function contacts(search = '') {
  const q = new URLSearchParams({ limit: '200' })
  if (search) q.set('search', search)
  const d = await get(`/chat/contacts?${q}`)
  return Array.isArray(d) ? d : []
}
export const createGroup = (title, memberIds) => send('POST', '/chat/conversations/group', { title, member_ids: memberIds })
/** audience: { all: true } | { roles: [...] } | { user_ids: [...] } */
export const createAnnouncement = (title, body, audience) =>
  send('POST', '/chat/conversations/announcement', { title, body, audience })
/** until: ISO tanggal, 'forever', atau null (aktifkan lagi). */
export const mute = (id, until) => send('POST', `/chat/conversations/${id}/mute`, { until })
export const reportMessage = (messageId, reason) => send('POST', `/chat/messages/${messageId}/report`, { reason })
export async function listReports(status = 'open') {
  const d = await get(`/chat/reports?status=${encodeURIComponent(status)}&limit=50`)
  return Array.isArray(d) ? d : []
}
export const handleReport = (id, status, deleteMessage = false) =>
  send('PATCH', `/chat/reports/${id}`, { status, delete_message: deleteMessage })

// Konteks utas penugasan (API bisnis yang sama dengan Detail Penugasan).
export const getPlanning = (planId) => get(`/planning/${planId}`)
export async function listLabor(planId) {
  const d = await get(`/labor?plan_id=${planId}&limit=200`)
  return Array.isArray(d) ? d : []
}
/** Verifikasi laporan pekerja (Mandor): approve, atau reject dengan alasan wajib. */
export const reviewReport = (laborId, decision, notes = '') =>
  send('POST', `/labor/${laborId}/review`, { decision, ...(notes ? { notes } : {}) })
