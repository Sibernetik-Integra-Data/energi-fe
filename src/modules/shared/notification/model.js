// Notifikasi milik pengguna yang login (energi-be /api/notification). Status dibaca tersimpan
// di server, jadi sama dengan aplikasi mobile. Lencana diperbarui berkala oleh NotificationBell.
import { ref } from 'vue'
import { signedApiFetch } from '../../../api/fetch'

export const unreadCount = ref(0)

const GROUP_PATH = { 1: '/pembersihan', 2: '/panen', 3: '/pemupukan' }

/** Halaman yang paling relevan untuk satu notifikasi. */
export function targetPath(n) {
  if (n.kind === 'extension_requested' || n.kind === 'extension_decided') return '/planning'
  return GROUP_PATH[Number(n.group_of_work)] || '/planning'
}

export async function refreshUnread() {
  try {
    const resp = await signedApiFetch('/notification/unread-count', { method: 'GET' })
    unreadCount.value = Number(resp?.data?.unread) || 0
  } catch {
    // Diam: lencana tetap angka terakhir; panel menampilkan galatnya sendiri.
  }
  return unreadCount.value
}

/** { items, next } — next = kursor halaman berikutnya (null = habis). */
export async function loadNotifications({ before = null, limit = 20 } = {}) {
  const q = new URLSearchParams({ limit: String(limit) })
  if (before) q.set('before', String(before))
  const resp = await signedApiFetch(`/notification?${q}`, { method: 'GET' })
  const data = resp?.data || {}
  return { items: Array.isArray(data.items) ? data.items : [], next: data.next ?? null }
}

/** Tandai dibaca; ids kosong = semua. */
export async function markRead(ids = null) {
  const body = ids && ids.length ? { ids } : {}
  await signedApiFetch('/notification/read', { method: 'POST', body: JSON.stringify(body) })
  await refreshUnread()
}
