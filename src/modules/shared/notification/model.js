// Notifikasi milik pengguna yang login (energi-be /api/notification). Status dibaca tersimpan
// di server, jadi sama dengan aplikasi mobile. Lencana diperbarui berkala oleh NotificationBell.
import { ref } from 'vue'
import { signedApiFetch } from '../../../api/fetch'

export const unreadCount = ref(0)

const GROUP_PATH = { 1: '/pembersihan', 2: '/panen', 3: '/pemupukan' }

/** Halaman yang paling relevan untuk satu notifikasi. */
export function targetPath(n) {
  if (n.kind === 'extension_requested' || n.kind === 'extension_decided') return '/planning'
  const path = GROUP_PATH[Number(n.group_of_work)]
  if (!path) return '/planning'
  // planId → halaman membuka detail laporan rencana itu (lihat openPlanFromQuery).
  return n.plan_id ? { path, query: { planId: String(n.plan_id) } } : path
}

/**
 * Dipakai halaman Pembersihan/Panen/Pemupukan: bila URL membawa ?planId=, cari sensus
 * rencana itu lewat fetchList (id_sensus kode teks; /sensus/:id butuh id angka dari daftar),
 * lalu panggil open(item) dan bersihkan query-nya.
 */
export async function openPlanFromQuery(route, router, open, fetchList) {
  const planId = Number(route.query.planId)
  if (!Number.isInteger(planId) || planId <= 0) return
  const query = { ...route.query }
  delete query.planId
  router.replace({ path: route.path, query }).catch(() => {})
  try {
    const resp = await signedApiFetch(`/planning/${planId}`, { method: 'GET' })
    const p = resp?.data
    if (!p?.id_sensus) return
    const { items = [] } = await fetchList({ search: p.id_sensus, page: 1, limit: 50 })
    const detailId = Number(p.sensus_detail_id) || null
    const item = items.find((i) => i.sensusId === p.id_sensus && (!detailId || Number(i.detailId) === detailId))
      || items.find((i) => i.sensusId === p.id_sensus)
    if (item) await open(item)
  } catch {
    // Rencana sudah tidak ada / tidak boleh dibaca: biarkan daftar biasa tampil.
  }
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
