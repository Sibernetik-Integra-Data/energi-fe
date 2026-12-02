// Membuka utas penugasan dari baris tabel Pembersihan/Pemupukan/Panen.
// Baris tabel = rincian sensus; utas chat milik rencana (t_plan), jadi cari rencananya dulu.
import { signedApiFetch } from '../../api/fetch'
import { openTaskChat } from './store'

/** Rencana yang paling relevan untuk satu rincian sensus: yang tidak batal, mulai paling akhir. */
export async function planIdForItem(item) {
  if (!item?.sensusId) return null
  const q = new URLSearchParams({ idSensus: item.sensusId, limit: '200' })
  if (item.detailId) q.set('sensusDetailId', String(item.detailId))
  const resp = await signedApiFetch(`/planning?${q}`, { method: 'GET' })
  const rows = (Array.isArray(resp?.data) ? resp.data : []).filter((p) =>
    String(p?.id_sensus || '') === String(item.sensusId) &&
    (!item.detailId || Number(p?.sensus_detail_id) === Number(item.detailId)))
  const live = rows.filter((p) => p?.status !== 'cancelled')
  const pick = (live.length ? live : rows).sort((a, b) => String(b?.start_date || '').localeCompare(String(a?.start_date || '')))[0]
  return pick ? Number(pick.id) : null
}

/** 'no-plan' bila rincian belum direncanakan; galat server (mis. bukan anggota) dilempar. */
export async function openTaskChatForItem(item) {
  const planId = await planIdForItem(item)
  if (!planId) return 'no-plan'
  await openTaskChat(planId)
  return 'opened'
}
